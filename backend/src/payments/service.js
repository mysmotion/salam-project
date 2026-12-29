const crypto = require('node:crypto');
const ApiError = require('../utils/ApiError');
const { minor, finalPrice, decimal } = require('./money');
const { canonicalCity, deliveryFeeForCity } = require('../config/moroccanCities');
// Cash on delivery only. Historical payment records remain readable.

const hash = value => crypto.createHash('sha256').update(value).digest('hex');

function checkoutKey(value) {
  if (typeof value !== 'string' || !/^[a-f0-9]{64}$/.test(value)) throw new ApiError(422, 'Identifiant de commande invalide.');
  return value;
}
function normalize(body, ownerId) {
  const customer = Object.fromEntries(['nom','prenom','email','telephone','adresse','ville','codePostal'].map(k => [k, String(body.customer[k] || '').trim()]));
  customer.email = customer.email.toLowerCase();
  customer.ville = canonicalCity(customer.ville);
  if (!customer.ville) throw new ApiError(422, 'Choisissez une ville marocaine dans la liste.');
  const items = body.items.map(i => ({ id: i.id ? Number(i.id) : null, slug: i.id ? null : String(i.slug).trim(), quantity: Number(i.quantity) }))
    .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  return { customer, items, paymentMethod: body.paymentMethod, ownerId: ownerId || null };
}

function createPaymentService({ pool }) {
  async function result(payment) {
    const [[order]] = await pool.query('SELECT * FROM orders WHERE id = ?', [payment.order_id]);
    const [items] = await pool.query('SELECT * FROM order_items WHERE order_id = ?', [payment.order_id]);
    if (!order) throw new ApiError(404, 'Commande introuvable.');
    const shipping = typeof order.shipping_address === 'string' ? JSON.parse(order.shipping_address) : order.shipping_address;
    return { ...order, ...shipping, code_postal: shipping?.codePostal, items,
      payment: { status: payment.status, environment: payment.environment,
        checkoutUrl: null } };
  }

  async function findByKey(key, ownerId) {
    const [[payment]] = await pool.query('SELECT * FROM checkout_payments WHERE key_hash = ?', [hash(checkoutKey(key))]);
    if (!payment || (payment.owner_id && Number(payment.owner_id) !== Number(ownerId))) throw new ApiError(404, 'Commande introuvable.');
    return payment;
  }

  async function create(body, ownerId) {
    if (body.paymentMethod !== 'livraison') throw new ApiError(422, 'Mode de paiement invalide.');
    const key = checkoutKey(body.checkoutKey || crypto.randomBytes(32).toString('hex'));
    const keyHash = hash(key);
    const input = normalize(body, ownerId);
    const fingerprint = hash(JSON.stringify(input));
    const db = await pool.getConnection();
    let locked = false;
    let inTransaction = false;
    let released = false;
    async function release() {
      if (locked) { await db.query('SELECT RELEASE_LOCK(?)', [keyHash]); locked = false; }
      if (!released) { db.release(); released = true; }
    }
    try {
      // Serialize DB creation across processes; do not occupy pooled connections
      // after completing the local transaction.
      const [[lock]] = await db.query('SELECT GET_LOCK(?, 5) AS acquired', [keyHash]);
      locked = lock.acquired === 1;
      if (!locked) throw new ApiError(409, 'Commande en cours de traitement. Réessayez avec la même commande.');
      const [[existing]] = await db.query('SELECT * FROM checkout_payments WHERE key_hash = ?', [keyHash]);
      if (existing) {
        if (existing.request_hash !== fingerprint) throw new ApiError(409, 'Cette commande existe déjà avec un autre contenu. Vérifiez son état avant de recommencer.');
        await release();
        return status(key, ownerId);
      }
      await db.beginTransaction(); inTransaction = true;
      let customer;
      if (ownerId) {
        [[customer]] = await db.query('SELECT * FROM customers WHERE id = ? AND password_hash IS NOT NULL FOR UPDATE', [ownerId]);
        if (!customer) throw new ApiError(401, 'Connexion client requise.');
      } else {
        const c = input.customer;
        await db.query(`INSERT INTO customers (nom, prenom, email, telephone, adresse, ville, code_postal)
          VALUES (?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE id = id`, [c.nom,c.prenom,c.email,c.telephone,c.adresse,c.ville,c.codePostal]);
        [[customer]] = await db.query('SELECT * FROM customers WHERE email = ? FOR UPDATE', [c.email]);
        if (customer.password_hash || customer.account_created_at) throw new ApiError(409, 'Cette adresse appartient à un compte. Connectez-vous pour commander.');
        await db.query('UPDATE customers SET nom=?, prenom=?, telephone=?, adresse=?, ville=?, code_postal=? WHERE id=?',
          [c.nom,c.prenom,c.telephone,c.adresse,c.ville,c.codePostal,customer.id]);
      }
      // Resolve IDs first, then lock all rows in one globally stable order.
      const quantities = new Map();
      for (const item of input.items) {
        const [[row]] = await db.query(item.id ? 'SELECT id FROM products WHERE id=?' : 'SELECT id FROM products WHERE slug=?', [item.id || item.slug]);
        if (!row) throw new ApiError(422, 'Produit introuvable.');
        const quantity = (quantities.get(row.id) || 0) + item.quantity;
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) throw new ApiError(422, 'Quantité invalide (maximum 99 par produit).');
        quantities.set(row.id, quantity);
      }
      if (!quantities.size) throw new ApiError(422, 'Le panier est vide.');
      const lines = [];
      for (const [id, quantity] of [...quantities].sort((a,b) => a[0]-b[0])) {
        const [[product]] = await db.query('SELECT id, name, stock, price, discount_percent FROM products WHERE id=? FOR UPDATE', [id]);
        if (!product || product.stock < quantity) throw new ApiError(422, 'Stock insuffisant. Rechargez votre panier.');
        lines.push({ id, quantity, name: product.name, amount: finalPrice(product) });
      }
      const subtotal = lines.reduce((sum, line) => sum + line.amount * line.quantity, 0);
      const shipping = minor(deliveryFeeForCity(input.customer.ville));
      const total = subtotal + shipping;
      decimal(total);
      if (total <= 0) throw new ApiError(422, 'Montant de commande invalide.');
      const paymentStatus = 'unpaid';
      const environment = 'none';
      const snapshot = { ...input.customer, email: customer.email };
      const [order] = await db.query(`INSERT INTO orders (order_number, customer_id, payment_method, subtotal, shipping_cost, total, shipping_address, payment_status, payment_environment)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, ['SV-'+crypto.randomBytes(12).toString('hex'), customer.id, input.paymentMethod,
        decimal(subtotal), decimal(shipping), decimal(total), JSON.stringify(snapshot), paymentStatus, environment]);
      for (const line of lines) {
        await db.query('INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity) VALUES (?, ?, ?, ?, ?)',
          [order.insertId,line.id,line.name,decimal(line.amount),line.quantity]);
        await db.query('UPDATE products SET stock=stock-? WHERE id=?', [line.quantity,line.id]);
      }
      const id = crypto.randomUUID();
      await db.query(`INSERT INTO checkout_payments (id,key_hash,request_hash,owner_id,order_id,provider,environment,amount_minor,currency,status,stock_state,expires_at)
        VALUES (?,?,?,?,?,?,?,?, 'MAD',?,?,NULL)`,
      [id,keyHash,fingerprint,ownerId || null,order.insertId,'cod',environment,total,paymentStatus,'consumed']);
      await db.commit(); inTransaction = false;
      await release();
      return status(key, ownerId);
    } catch (error) {
      if (inTransaction) await db.rollback();
      throw error;
    } finally {
      await release();
    }
  }

  async function status(key, ownerId) { return result(await findByKey(key, ownerId)); }
  return { create, status, availability: () => ({ cardAvailable: false, mode: 'livraison' }) };
}
module.exports = { createPaymentService, checkoutKey };
