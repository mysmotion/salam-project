/*
  MODELE : productModel.js
  ----------------------------------
  Le plus complexe des modeles car il gere le filtrage/tri/pagination
  du catalogue (equivalent cote serveur de la logique deja ecrite en
  JS pur dans le frontend, assets/js/pages/produits.js, Phase 3).

  On construit la requete SQL dynamiquement : on part d'une base, et on
  ajoute des conditions "WHERE" au fur et a mesure SEULEMENT si le
  filtre correspondant est fourni. Les valeurs ne sont JAMAIS
  concatenees directement dans la chaine SQL (ca ouvrirait la porte a
  des injections SQL) : on utilise des "?" (requetes preparees) et on
  passe les valeurs a part, dans le tableau "params".
*/

const { pool } = require('../config/db');

const BASE_SELECT = `
  SELECT p.*, c.slug AS category_slug, c.label AS category_label,
         b.slug AS brand_slug, b.name AS brand_name
  FROM products p
  JOIN categories c ON c.id = p.category_id
  JOIN brands b ON b.id = p.brand_id
`;

function parseRow(row) {
  if (!row) return row;
  return {
    ...row,
    specifications: typeof row.specifications === 'string' ? JSON.parse(row.specifications) : row.specifications,
    is_new: Boolean(row.is_new),
    is_featured: Boolean(row.is_featured),
  };
}

async function findAll({ category, brand, search, minPrice, maxPrice, inStock, sort, page = 1, pageSize = 12 } = {}) {
  const where = [];
  const params = [];

  // "category"/"brand" peuvent contenir plusieurs slugs separes par des
  // virgules (filtre multi-selection cote frontend, Phase 3) : on bascule
  // alors sur un "IN (...)" plutot qu'une egalite stricte.
  if (category) {
    const categorySlugs = category.split(',').filter(Boolean);
    where.push(`c.slug IN (${categorySlugs.map(() => '?').join(',')})`);
    params.push(...categorySlugs);
  }
  if (brand) {
    const brandSlugs = brand.split(',').filter(Boolean);
    where.push(`b.slug IN (${brandSlugs.map(() => '?').join(',')})`);
    params.push(...brandSlugs);
  }
  if (search) {
    where.push('p.name LIKE ?');
    params.push(`%${search}%`);
  }
  if (minPrice != null) {
    where.push('p.price >= ?');
    params.push(minPrice);
  }
  if (maxPrice != null) {
    where.push('p.price <= ?');
    params.push(maxPrice);
  }
  if (inStock) {
    where.push('p.stock > 0');
  }

  const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const sortMap = {
    'prix-asc': 'p.price ASC',
    'prix-desc': 'p.price DESC',
    note: 'p.rating DESC',
    nouveaute: 'p.is_new DESC, p.created_at DESC',
    popularite: 'p.review_count DESC',
  };
  const orderClause = `ORDER BY ${sortMap[sort] || sortMap.popularite}`;

  const [[{ total }]] = await pool.query(
    `SELECT COUNT(*) AS total FROM products p JOIN categories c ON c.id = p.category_id JOIN brands b ON b.id = p.brand_id ${whereClause}`,
    params
  );

  const offset = (Number(page) - 1) * Number(pageSize);
  const [rows] = await pool.query(
    `${BASE_SELECT} ${whereClause} ${orderClause} LIMIT ? OFFSET ?`,
    [...params, Number(pageSize), offset]
  );

  return {
    items: rows.map(parseRow),
    total,
    page: Number(page),
    pageSize: Number(pageSize),
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

async function findFeatured(limit = 8) {
  const [featuredRows] = await pool.query(
    `${BASE_SELECT} WHERE p.is_featured = TRUE ORDER BY p.review_count DESC LIMIT ?`,
    [limit],
  );
  if (featuredRows.length) return featuredRows.map(parseRow);

  // Les fichiers officiels ne définissent pas de drapeau "vedette".
  // La page d'accueil reste alimentée par la base en prenant simplement
  // une sélection stable de produits officiels disponibles.
  const [fallbackRows] = await pool.query(
    `${BASE_SELECT} ORDER BY (p.stock > 0) DESC, p.id ASC LIMIT ?`,
    [limit],
  );
  return fallbackRows.map(parseRow);
}

async function findDiscounted() {
  const [rows] = await pool.query(`${BASE_SELECT} WHERE p.discount_percent > 0 ORDER BY p.discount_percent DESC`);
  return rows.map(parseRow);
}

async function findById(id) {
  const [rows] = await pool.query(`${BASE_SELECT} WHERE p.id = ?`, [id]);
  return parseRow(rows[0]) || null;
}

async function findBySlug(slug) {
  const [rows] = await pool.query(`${BASE_SELECT} WHERE p.slug = ?`, [slug]);
  return parseRow(rows[0]) || null;
}

async function findRelated(categoryId, excludeId, limit = 4) {
  const [rows] = await pool.query(
    `${BASE_SELECT} WHERE p.category_id = ? AND p.id != ? LIMIT ?`,
    [categoryId, excludeId, limit]
  );
  return rows.map(parseRow);
}

async function create(data) {
  const [result] = await pool.query(
    `INSERT INTO products
      (slug, name, category_id, brand_id, price, discount_percent, rating, review_count,
       stock, is_new, is_featured, short_description, description, specifications, image_url)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.slug, data.name, data.categoryId, data.brandId, data.price, data.discountPercent ?? 0,
      data.rating ?? 0, data.reviewCount ?? 0, data.stock ?? 0, Boolean(data.isNew), Boolean(data.isFeatured),
      data.shortDescription, data.description, JSON.stringify(data.specifications || {}), data.imageUrl,
    ]
  );
  return findById(result.insertId);
}

async function update(id, data) {
  await pool.query(
    `UPDATE products SET
      slug = ?, name = ?, category_id = ?, brand_id = ?, price = ?, discount_percent = ?,
      rating = ?, review_count = ?, stock = ?, is_new = ?, is_featured = ?,
      short_description = ?, description = ?, specifications = ?, image_url = ?
     WHERE id = ?`,
    [
      data.slug, data.name, data.categoryId, data.brandId, data.price, data.discountPercent ?? 0,
      data.rating ?? 0, data.reviewCount ?? 0, data.stock ?? 0, Boolean(data.isNew), Boolean(data.isFeatured),
      data.shortDescription, data.description, JSON.stringify(data.specifications || {}), data.imageUrl,
      id,
    ]
  );
  return findById(id);
}

async function remove(id) {
  await pool.query('DELETE FROM products WHERE id = ?', [id]);
}

async function decrementStock(id, quantity) {
  await pool.query('UPDATE products SET stock = GREATEST(0, stock - ?) WHERE id = ?', [quantity, id]);
}

async function countAll() {
  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM products');
  return total;
}

async function countLowStock(threshold = 5) {
  const [[{ total }]] = await pool.query(
    'SELECT COUNT(*) AS total FROM products WHERE stock BETWEEN 1 AND ?',
    [Number(threshold)]
  );
  return total;
}

module.exports = {
  findAll, findFeatured, findDiscounted, findById, findBySlug, findRelated,
  create, update, remove, decrementStock, countAll, countLowStock,
};
