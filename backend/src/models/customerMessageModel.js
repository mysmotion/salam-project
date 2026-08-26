/*
  MODELE : customerMessageModel.js
  ----------------------------------
  Messages envoyes par un admin vers un client (sens inverse de
  contact_messages, qui sont les messages ENTRANTS du formulaire
  public). Utilise pour repondre a une demande, suivre une commande,
  ou relancer un client.

  NOTE PEDAGOGIQUE : ce projet n'a pas de service d'envoi d'email
  configure (SMTP). Le message est donc uniquement enregistre en
  base et visible dans le dashboard admin (fiche client) — en
  production, on brancherait ici un vrai envoi (nodemailer, SendGrid...).
*/

const { pool } = require('../config/db');

async function create({ customerId, orderId, adminId, subject, body, attachmentName }) {
  const [result] = await pool.query(
    `INSERT INTO customer_messages (customer_id, order_id, admin_id, subject, body, attachment_name)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [customerId, orderId || null, adminId, subject, body, attachmentName || null]
  );
  return findById(result.insertId);
}

async function findById(id) {
  const [rows] = await pool.query(
    `SELECT cm.*, u.name AS admin_name
     FROM customer_messages cm
     JOIN users u ON u.id = cm.admin_id
     WHERE cm.id = ?`,
    [id]
  );
  return rows[0] || null;
}

async function findByCustomer(customerId) {
  const [rows] = await pool.query(
    `SELECT cm.*, u.name AS admin_name
     FROM customer_messages cm
     JOIN users u ON u.id = cm.admin_id
     WHERE cm.customer_id = ?
     ORDER BY cm.created_at DESC`,
    [customerId]
  );
  return rows;
}

async function markRead(id) {
  await pool.query('UPDATE customer_messages SET is_read = TRUE WHERE id = ?', [id]);
  return findById(id);
}

async function countUnread() {
  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM customer_messages WHERE is_read = FALSE');
  return total;
}

module.exports = { create, findById, findByCustomer, markRead, countUnread };
