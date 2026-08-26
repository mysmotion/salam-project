/*
  MODELE : userModel.js
  ----------------------------------
  Comptes de l'equipe Salam Vision (dashboard d'administration
  uniquement — a ne pas confondre avec "customers", les clients qui
  passent commande sans compte). Le mot de passe n'est JAMAIS lu en
  clair : authController.js compare le hash via bcrypt (Phase 9).
*/

const { pool } = require('../config/db');

async function findByEmail(email) {
  const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
  return rows[0] || null;
}

async function findById(id) {
  const [rows] = await pool.query('SELECT id, name, email, role, created_at FROM users WHERE id = ?', [id]);
  return rows[0] || null;
}

async function findAll() {
  const [rows] = await pool.query('SELECT id, name, email, role, created_at FROM users ORDER BY created_at DESC');
  return rows;
}

async function create({ name, email, passwordHash, role = 'admin' }) {
  const [result] = await pool.query(
    'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
    [name, email, passwordHash, role]
  );
  return findById(result.insertId);
}

async function updatePassword(id, passwordHash) {
  await pool.query('UPDATE users SET password = ? WHERE id = ?', [passwordHash, id]);
  return findById(id);
}

module.exports = { findByEmail, findById, findAll, create, updatePassword };
