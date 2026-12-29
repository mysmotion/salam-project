/*
  MODELE : orderModel.js
  ----------------------------------
  Une commande touche DEUX tables en meme temps : "orders" (les
  informations globales) et "order_items" (une ligne par produit
  commande). Pour garantir qu'on n'enregistre JAMAIS une commande sans
  ses lignes (ou l'inverse), on utilise une TRANSACTION SQL :

    BEGIN
    INSERT INTO orders ...
    INSERT INTO order_items ... (plusieurs fois)
    COMMIT   -- si tout s'est bien passe
    ROLLBACK -- si une erreur survient : on annule TOUT, la base
               revient exactement a l'etat d'avant la commande.

  C'est le principe d'atomicite (le "A" de ACID) : une transaction
  reussit entierement, ou echoue entierement, jamais a moitie.
*/

const { pool } = require('../config/db');

function generateOrderNumber() {
  const timestamp = Date.now().toString().slice(-6);
  const random = Math.floor(Math.random() * 900 + 100);
  return `SV-${timestamp}${random}`;
}

async function create({ customerId, shippingAddress, paymentMethod, subtotal, shippingCost, total, items }) {
  // Legacy internal helper retained for COD regression tools only. Card orders
  // must pass through the payment service; simulated card creation is forbidden.
  if (paymentMethod !== 'livraison') throw new (require('../utils/ApiError'))(422, 'Le paiement par carte nécessite une session sécurisée.');
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const orderNumber = generateOrderNumber();
    const [orderResult] = await connection.query(
      `INSERT INTO orders (order_number, customer_id, payment_method, subtotal, shipping_cost, total, shipping_address, payment_status, payment_environment)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'unpaid', 'none')`,
      [orderNumber, customerId, paymentMethod, subtotal, shippingCost, total, JSON.stringify(shippingAddress)]
    );
    const orderId = orderResult.insertId;

    // Ordre stable des verrous pour limiter les interblocages lorsque
    // plusieurs paniers contiennent les mêmes produits.
    const sortedItems = [...items].sort((a, b) => a.productId - b.productId);
    for (const item of sortedItems) {
      // Verrouille la ligne produit jusqu'au COMMIT pour empêcher deux
      // commandes simultanées de consommer le même stock.
      const [stockRows] = await connection.query(
        'SELECT stock, price, discount_percent FROM products WHERE id = ? FOR UPDATE',
        [item.productId]
      );
      if (!stockRows[0] || Number(stockRows[0].stock) < item.quantity) {
        const error = new Error(`Stock insuffisant pour "${item.name}".`);
        error.statusCode = 422;
        throw error;
      }
      const current = stockRows[0];
      const currentPrice = current.discount_percent
        ? Math.round(Number(current.price) * (1 - current.discount_percent / 100))
        : Number(current.price);
      if (currentPrice !== item.price) {
        const error = new Error('Le prix a changé. Rechargez votre panier puis réessayez.');
        error.statusCode = 409;
        throw error;
      }

      await connection.query(
        `INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity)
         VALUES (?, ?, ?, ?, ?)`,
        [orderId, item.productId, item.name, item.price, item.quantity]
      );
      await connection.query('UPDATE products SET stock = stock - ? WHERE id = ?', [item.quantity, item.productId]);
    }

    await connection.commit();
    return findById(orderId);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function findAll({ status, search, dateFrom, dateTo, includeArchived = false, page = 1, pageSize = 20 } = {}) {
  const conditions = [];
  const params = [];

  if (status) {
    conditions.push('o.status = ?');
    params.push(status);
  }
  if (search) {
    conditions.push('(o.order_number LIKE ? OR cu.nom LIKE ? OR cu.prenom LIKE ? OR CONCAT(cu.prenom, " ", cu.nom) LIKE ?)');
    const term = `%${search}%`;
    params.push(term, term, term, term);
  }
  if (dateFrom) {
    conditions.push('o.created_at >= ?');
    params.push(`${dateFrom} 00:00:00`);
  }
  if (dateTo) {
    conditions.push('o.created_at <= ?');
    params.push(`${dateTo} 23:59:59`);
  }
  if (!includeArchived || includeArchived === 'false') {
    conditions.push('o.archived_at IS NULL');
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const [[{ total }]] = await pool.query(
    `SELECT COUNT(*) AS total FROM orders o JOIN customers cu ON cu.id = o.customer_id ${where}`,
    params
  );

  const offset = (Number(page) - 1) * Number(pageSize);
  const [rows] = await pool.query(
    `SELECT o.*, cu.nom, cu.prenom, cu.email, cu.telephone, cu.ville
     FROM orders o
     JOIN customers cu ON cu.id = o.customer_id
     ${where}
     ORDER BY o.created_at DESC
     LIMIT ? OFFSET ?`,
    [...params, Number(pageSize), offset]
  );

  return { items: rows, total, page: Number(page), pageSize: Number(pageSize), totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

async function findById(id) {
  const [orders] = await pool.query(
    `SELECT o.*, cu.nom, cu.prenom, cu.email, cu.telephone, cu.adresse, cu.ville, cu.code_postal
     FROM orders o
     JOIN customers cu ON cu.id = o.customer_id
     WHERE o.id = ?`,
    [id]
  );
  const order = orders[0];
  if (!order) return null;

  const [items] = await pool.query('SELECT * FROM order_items WHERE order_id = ?', [id]);
  const shipping = typeof order.shipping_address === 'string' ? JSON.parse(order.shipping_address) : order.shipping_address;
  return { ...order, ...(shipping || {}), code_postal: shipping?.codePostal ?? order.code_postal, items };
}

async function updateStatus(id, status) {
  const db = await pool.getConnection();
  try {
    await db.beginTransaction();
    const [[order]] = await db.query('SELECT payment_method, payment_status, payment_environment FROM orders WHERE id=? FOR UPDATE', [id]);
    if (!order) throw new (require('../utils/ApiError'))(404, 'Commande introuvable.');
    if (order.payment_method === 'carte' && !(order.payment_status === 'simulated' && order.payment_environment === 'simulation')) {
      if (status === 'annulee') throw new (require('../utils/ApiError'))(409, 'Annulez le paiement auprès du prestataire avant toute annulation logistique. Aucun remboursement automatique.');
      if (status !== 'en_attente' && order.payment_status !== 'paid') throw new (require('../utils/ApiError'))(409, 'Paiement non confirmé : préparation ou expédition interdite.');
    }
    await db.query('UPDATE orders SET status = ? WHERE id = ?', [status, id]);
    await db.commit();
  } catch (error) { await db.rollback(); throw error; }
  finally { db.release(); }
  return findById(id);
}

async function archive(id, reason) {
  await pool.query('UPDATE orders SET archived_at = NOW(), archive_reason = ? WHERE id = ?', [reason || null, id]);
  return findById(id);
}

async function restore(id) {
  await pool.query('UPDATE orders SET archived_at = NULL, archive_reason = NULL WHERE id = ?', [id]);
  return findById(id);
}

async function countAll() {
  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM orders WHERE archived_at IS NULL');
  return total;
}

async function countThisMonth() {
  const [[{ total }]] = await pool.query(
    `SELECT COUNT(*) AS total FROM orders
     WHERE archived_at IS NULL AND MONTH(created_at) = MONTH(CURDATE()) AND YEAR(created_at) = YEAR(CURDATE())`
  );
  return total;
}

async function countPending() {
  const [[{ total }]] = await pool.query(
    "SELECT COUNT(*) AS total FROM orders WHERE archived_at IS NULL AND status = 'en_attente'"
  );
  return total;
}

async function sumRevenue() {
  const [[{ revenue }]] = await pool.query(
    "SELECT COALESCE(SUM(total), 0) AS revenue FROM orders WHERE status != 'annulee' AND archived_at IS NULL AND (payment_method='livraison' OR (payment_status='paid' AND payment_environment <> 'sandbox'))"
  );
  return revenue;
}

async function countByDayLastNDays(days = 7) {
  const [rows] = await pool.query(
    `SELECT DATE(created_at) AS day, COUNT(*) AS total
     FROM orders
     WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
     GROUP BY DATE(created_at)
     ORDER BY day ASC`,
    [days - 1]
  );
  return rows;
}

module.exports = {
  create,
  findAll,
  findById,
  updateStatus,
  archive,
  restore,
  countAll,
  countThisMonth,
  countPending,
  sumRevenue,
  countByDayLastNDays,
};
