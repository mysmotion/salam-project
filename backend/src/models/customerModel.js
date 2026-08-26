/*
  MODELE : customerModel.js
  ----------------------------------
  Les clients ne creent pas de compte (pas d'inscription cote public,
  voir le cahier des charges : le checkout est en "invite"). Un client
  est donc cree automatiquement a sa premiere commande, identifie par
  son email : si l'email existe deja, on reutilise le client existant
  au lieu d'en dupliquer un nouveau a chaque commande.
*/

const { pool } = require('../config/db');

async function findAll() {
  const [rows] = await pool.query(
    `SELECT cu.*, COUNT(o.id) AS order_count, COALESCE(SUM(o.total), 0) AS total_spent
     FROM customers cu
     LEFT JOIN orders o ON o.customer_id = cu.id
     GROUP BY cu.id
     ORDER BY cu.created_at DESC`
  );
  return rows;
}

async function findById(id) {
  const [rows] = await pool.query('SELECT * FROM customers WHERE id = ?', [id]);
  return rows[0] || null;
}

async function findByEmail(email) {
  const [rows] = await pool.query('SELECT * FROM customers WHERE email = ?', [email]);
  return rows[0] || null;
}

async function findOrCreate(data) {
  const existing = await findByEmail(data.email);
  if (existing) {
    await pool.query(
      'UPDATE customers SET nom = ?, prenom = ?, telephone = ?, adresse = ?, ville = ?, code_postal = ? WHERE id = ?',
      [data.nom, data.prenom, data.telephone, data.adresse, data.ville, data.codePostal, existing.id]
    );
    return findById(existing.id);
  }

  const [result] = await pool.query(
    'INSERT INTO customers (nom, prenom, email, telephone, adresse, ville, code_postal) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [data.nom, data.prenom, data.email, data.telephone, data.adresse, data.ville, data.codePostal]
  );
  return findById(result.insertId);
}

async function countAll() {
  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM customers');
  return total;
}

async function update(id, { nom, prenom, telephone, adresse, ville, codePostal }) {
  await pool.query(
    'UPDATE customers SET nom = ?, prenom = ?, telephone = ?, adresse = ?, ville = ?, code_postal = ? WHERE id = ?',
    [nom, prenom, telephone, adresse, ville, codePostal, id]
  );
  return findById(id);
}

async function getOrderHistory(customerId) {
  const [rows] = await pool.query(
    'SELECT * FROM orders WHERE customer_id = ? ORDER BY created_at DESC',
    [customerId]
  );
  return rows;
}

module.exports = { findAll, findById, findByEmail, findOrCreate, update, countAll, getOrderHistory };
