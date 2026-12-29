/*
  MODELE : passwordResetModel.js
  ----------------------------------
  Jetons de reinitialisation de mot de passe a usage unique, avec
  expiration. Le jeton est un identifiant aleatoire non devinable
  (voir authController.forgotPassword), jamais le mot de passe lui-meme.
*/

const { pool } = require('../config/db');
const crypto = require('crypto');

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

async function create({ userId, token, expiresAt }) {
  await pool.query(
    'INSERT INTO password_resets (user_id, token, expires_at) VALUES (?, ?, ?)',
    [userId, hashToken(token), expiresAt]
  );
}

async function findValidByToken(token) {
  const [rows] = await pool.query(
    'SELECT * FROM password_resets WHERE token = ? AND used = FALSE AND expires_at > NOW()',
    [hashToken(token)]
  );
  return rows[0] || null;
}

async function markUsed(id) {
  await pool.query('UPDATE password_resets SET used = TRUE WHERE id = ?', [id]);
}

module.exports = { create, findValidByToken, markUsed, hashToken };
