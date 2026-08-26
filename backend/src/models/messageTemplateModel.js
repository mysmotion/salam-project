/*
  MODELE : messageTemplateModel.js
  ----------------------------------
  Reponses-types reutilisables (ex: "Commande confirmee", "Commande
  expediee") pour accelerer la redaction de messages clients depuis
  le dashboard admin.
*/

const { pool } = require('../config/db');

async function findAll() {
  const [rows] = await pool.query('SELECT * FROM message_templates ORDER BY name ASC');
  return rows;
}

async function findById(id) {
  const [rows] = await pool.query('SELECT * FROM message_templates WHERE id = ?', [id]);
  return rows[0] || null;
}

async function create({ name, subject, body }) {
  const [result] = await pool.query(
    'INSERT INTO message_templates (name, subject, body) VALUES (?, ?, ?)',
    [name, subject, body]
  );
  return findById(result.insertId);
}

async function update(id, { name, subject, body }) {
  await pool.query('UPDATE message_templates SET name = ?, subject = ?, body = ? WHERE id = ?', [name, subject, body, id]);
  return findById(id);
}

async function remove(id) {
  await pool.query('DELETE FROM message_templates WHERE id = ?', [id]);
}

module.exports = { findAll, findById, create, update, remove };
