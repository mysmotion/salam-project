/*
  MODELE : brandModel.js
  ----------------------------------
  Meme principe que categoryModel.js, applique aux marques.
*/

const { pool } = require('../config/db');

async function findAll() {
  const [rows] = await pool.query(
    `SELECT b.*, COUNT(p.id) AS product_count
     FROM brands b
     LEFT JOIN products p ON p.brand_id = b.id
     GROUP BY b.id
     ORDER BY b.name ASC`
  );
  return rows;
}

async function findById(id) {
  const [rows] = await pool.query('SELECT * FROM brands WHERE id = ?', [id]);
  return rows[0] || null;
}

async function findBySlug(slug) {
  const [rows] = await pool.query('SELECT * FROM brands WHERE slug = ?', [slug]);
  return rows[0] || null;
}

async function create({ slug, name, description }) {
  const [result] = await pool.query(
    'INSERT INTO brands (slug, name, description) VALUES (?, ?, ?)',
    [slug, name, description]
  );
  return findById(result.insertId);
}

async function update(id, { slug, name, description }) {
  await pool.query(
    'UPDATE brands SET slug = ?, name = ?, description = ? WHERE id = ?',
    [slug, name, description, id]
  );
  return findById(id);
}

async function remove(id) {
  await pool.query('DELETE FROM brands WHERE id = ?', [id]);
}

async function countAll() {
  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM brands');
  return total;
}

module.exports = { findAll, findById, findBySlug, create, update, remove, countAll };
