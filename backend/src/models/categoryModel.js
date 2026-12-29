/*
  MODELE : categoryModel.js
  ----------------------------------
  Un "modele" ici est simplement un module qui centralise toutes les
  requetes SQL liees a une table. Les controllers ne parlent JAMAIS
  directement a la base de donnees : ils appellent des fonctions de
  modele. Ca permet de changer la structure de la table sans toucher
  au reste de l'application, et evite de repeter la meme requete SQL
  dans plusieurs controllers.
*/

const { pool } = require('../config/db');

async function findAll() {
  const [rows] = await pool.query(
    `SELECT c.*, COUNT(p.id) AS product_count
     FROM categories c
     LEFT JOIN products p ON p.category_id = c.id
     GROUP BY c.id
     ORDER BY c.label ASC`
  );
  return rows;
}

async function findById(id) {
  const [rows] = await pool.query('SELECT * FROM categories WHERE id = ?', [id]);
  return rows[0] || null;
}

async function findBySlug(slug) {
  const [rows] = await pool.query('SELECT * FROM categories WHERE slug = ?', [slug]);
  return rows[0] || null;
}

async function create({ slug, label, description, icon }) {
  const [result] = await pool.query(
    'INSERT INTO categories (slug, label, description, icon) VALUES (?, ?, ?, ?)',
    [slug, label, description, icon]
  );
  return findById(result.insertId);
}

async function update(id, { slug, label, description, icon }) {
  await pool.query(
    'UPDATE categories SET slug = ?, label = ?, description = ?, icon = ? WHERE id = ?',
    [slug, label, description, icon, id]
  );
  return findById(id);
}

async function remove(id) {
  await pool.query('DELETE FROM categories WHERE id = ?', [id]);
}

async function countAll() {
  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM categories');
  return total;
}

module.exports = { findAll, findById, findBySlug, create, update, remove, countAll };
