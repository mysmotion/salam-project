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

async function create({ customerId, paymentMethod, subtotal, shippingCost, total, items }) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const orderNumber = generateOrderNumber();
    const [orderResult] = await connection.query(
      `INSERT INTO orders (order_number, customer_id, payment_method, subtotal, shipping_cost, total)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [orderNumber, customerId, paymentMethod, subtotal, shippingCost, total]
    );
    const orderId = orderResult.insertId;

    // Ordre stable des verrous pour limiter les interblocages lorsque
    // plusieurs paniers contiennent les mêmes produits.
    const sortedItems = [...items].sort((a, b) => a.productId - b.productId);
    for (const item of sortedItems) {
      // Verrouille la ligne produit jusqu'au COMMIT pour empêcher deux
      // commandes simultanées de consommer le même stock.
      const [stockRows] = await connection.query(
        'SELECT stock FROM products WHERE id = ? FOR UPDATE',
        [item.productId]
      );
      if (!stockRows[0] || Number(stockRows[0].stock) < item.quantity) {
        const error = new Error(`Stock insuffisant pour "${item.name}".`);
        error.statusCode = 422;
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
  return { ...order, items };
}

async function updateStatus(id, status) {
  await pool.query('UPDATE orders SET status = ? WHERE id = ?', [status, id]);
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
    "SELECT COALESCE(SUM(total), 0) AS revenue FROM orders WHERE status != 'annulee' AND archived_at IS NULL"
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
