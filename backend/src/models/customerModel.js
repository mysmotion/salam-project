const { pool } = require('../config/db');

async function findAll() {
  const [rows] = await pool.query(
    `SELECT cu.id, cu.nom, cu.prenom, cu.email, cu.telephone, cu.adresse, cu.ville, cu.code_postal, cu.created_at, cu.account_created_at, COUNT(o.id) AS order_count, COALESCE(SUM(o.total), 0) AS total_spent
     FROM customers cu
     LEFT JOIN orders o ON o.customer_id = cu.id
     GROUP BY cu.id
     ORDER BY cu.created_at DESC`
  );
  return rows;
}

async function findById(id) {
  const [rows] = await pool.query('SELECT id, nom, prenom, email, telephone, adresse, ville, code_postal, created_at, account_created_at FROM customers WHERE id = ?', [id]);
  return rows[0] || null;
}

async function findByEmail(email) {
  const [rows] = await pool.query('SELECT id, nom, prenom, email, telephone, adresse, ville, code_postal, created_at, account_created_at FROM customers WHERE email = ?', [email]);
  return rows[0] || null;
}

async function findOrCreate(data) {
  const existing = await findByEmail(data.email);
  if (existing?.account_created_at) {
    const ApiError = require('../utils/ApiError');
    throw new ApiError(409, 'Cette adresse appartient à un compte. Connectez-vous pour commander.');
  }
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
