/*
  MODELE : contactMessageModel.js
  ----------------------------------
  Gestion des messages envoyes depuis le formulaire de contact public
  (frontend/pages/contact.html). Cote admin, ces messages pourront
  etre marques comme "lu" ou "traite" (voir Phase 11).
*/

const { pool } = require('../config/db');

async function create({ nom, email, sujet, message }) {
  const [result] = await pool.query(
    'INSERT INTO contact_messages (nom, email, sujet, message) VALUES (?, ?, ?, ?)',
    [nom, email, sujet, message]
  );
  return findById(result.insertId);
}

async function findAll({ status, search, dateFrom, dateTo, includeArchived = false } = {}) {
  const conditions = [];
  const params = [];

  if (status) {
    conditions.push('status = ?');
    params.push(status);
  }
  if (search) {
    conditions.push('(nom LIKE ? OR email LIKE ? OR sujet LIKE ?)');
    const term = `%${search}%`;
    params.push(term, term, term);
  }
  if (dateFrom) {
    conditions.push('created_at >= ?');
    params.push(`${dateFrom} 00:00:00`);
  }
  if (dateTo) {
    conditions.push('created_at <= ?');
    params.push(`${dateTo} 23:59:59`);
  }
  if (!includeArchived || includeArchived === 'false') {
    conditions.push('archived_at IS NULL');
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.query(`SELECT * FROM contact_messages ${where} ORDER BY created_at DESC`, params);
  return rows;
}

async function findById(id) {
  const [rows] = await pool.query('SELECT * FROM contact_messages WHERE id = ?', [id]);
  return rows[0] || null;
}

async function updateStatus(id, status) {
  await pool.query('UPDATE contact_messages SET status = ? WHERE id = ?', [status, id]);
  return findById(id);
}

async function archive(id, reason) {
  await pool.query('UPDATE contact_messages SET archived_at = NOW(), archive_reason = ? WHERE id = ?', [reason || null, id]);
  return findById(id);
}

async function restore(id) {
  await pool.query('UPDATE contact_messages SET archived_at = NULL, archive_reason = NULL WHERE id = ?', [id]);
  return findById(id);
}

async function remove(id) {
  await pool.query('DELETE FROM contact_messages WHERE id = ?', [id]);
}

async function countNew() {
  const [[{ total }]] = await pool.query("SELECT COUNT(*) AS total FROM contact_messages WHERE status = 'nouveau' AND archived_at IS NULL");
  return total;
}

module.exports = { create, findAll, findById, updateStatus, archive, restore, remove, countNew };
