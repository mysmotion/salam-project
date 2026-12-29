const path = require('path');
const { isDeepStrictEqual } = require('util');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { pool } = require('../src/config/db');
const { loadOfficialCatalog } = require('./lib/officialCatalog');
const { VERIFIED_PRODUCT_DETAILS } = require('./lib/verifiedProductDetails');

const TARGET_CATEGORIES = Object.freeze([
  'Télévision',
  'Climatiseur',
  'Four',
  'Lave-linge',
  'Lave-vaisselle',
  'Micro-ondes',
]);
const TARGET_CATEGORY_SET = new Set(TARGET_CATEGORIES);
const VERIFIED_CATALOG_IDS = Object.freeze(
  Object.entries(VERIFIED_PRODUCT_DETAILS)
    .filter(([, details]) => TARGET_CATEGORY_SET.has(details.expectedCategory))
    .map(([id]) => Number(id))
    .sort((a, b) => a - b),
);

function normalizedJson(value) {
  if (!value) return {};
  return typeof value === 'string' ? JSON.parse(value) : value;
}

async function selectCatalogRows(connection, lock = false) {
  const placeholders = TARGET_CATEGORIES.map(() => '?').join(', ');
  const [rows] = await connection.query(
    `SELECT p.id, p.slug, p.name, p.price, p.discount_percent, p.rating,
            p.review_count, p.stock, p.is_new, p.is_featured,
            p.short_description, p.description, p.specifications, p.image_url,
            b.name AS brand, c.label AS category
     FROM products p
     JOIN brands b ON b.id = p.brand_id
     JOIN categories c ON c.id = p.category_id
     WHERE c.label IN (${placeholders})
     ORDER BY p.id${lock ? ' FOR UPDATE' : ''}`,
    TARGET_CATEGORIES,
  );
  return rows;
}

function immutableSnapshot(row) {
  return {
    id: Number(row.id),
    slug: row.slug,
    price: Number(row.price).toFixed(2),
    discountPercent: Number(row.discount_percent),
    rating: Number(row.rating).toFixed(1),
    reviewCount: Number(row.review_count),
    stock: Number(row.stock),
    isNew: Boolean(row.is_new),
    isFeatured: Boolean(row.is_featured),
    brand: row.brand,
    category: row.category,
    imageUrl: row.image_url,
  };
}

function assertTargetRow(row, expected) {
  const details = VERIFIED_PRODUCT_DETAILS[row.id];
  const acceptedNames = new Set([details?.expectedType, details?.name]);
  if (!details
    || row.brand !== details.expectedBrand
    || row.category !== details.expectedCategory
    || !acceptedNames.has(row.name)
    || Number(row.price).toFixed(2) !== expected.price
    || Number(row.stock) !== expected.stock) {
    throw new Error(`Sécurité: la ligne #${row.id} ne correspond plus à son modèle approuvé.`);
  }
}

async function run() {
  if (VERIFIED_CATALOG_IDS.length !== 72) {
    throw new Error(`Sécurité: 72 produits vérifiés attendus, ${VERIFIED_CATALOG_IDS.length} trouvés.`);
  }

  const catalog = loadOfficialCatalog();
  const catalogById = new Map(catalog.products.map((product) => [product.id, product]));
  const targetIdSet = new Set(VERIFIED_CATALOG_IDS);
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const rowsBefore = await selectCatalogRows(connection, true);
    const targetRows = rowsBefore.filter((row) => targetIdSet.has(Number(row.id)));
    const protectedRows = rowsBefore.filter((row) => !targetIdSet.has(Number(row.id)));
    if (targetRows.length !== VERIFIED_CATALOG_IDS.length) {
      throw new Error(`Sécurité: ${targetRows.length} lignes cibles trouvées au lieu de 72.`);
    }

    const immutableBefore = new Map(
      targetRows.map((row) => [Number(row.id), immutableSnapshot(row)]),
    );
    const protectedSnapshot = JSON.stringify(protectedRows);

    for (const row of targetRows) {
      const expected = catalogById.get(Number(row.id));
      assertTargetRow(row, expected);

      const [result] = await connection.query(
        `UPDATE products
         SET name = ?, short_description = ?, description = ?, specifications = ?
         WHERE id = ?`,
        [
          expected.name,
          expected.shortDescription,
          expected.description,
          JSON.stringify(expected.specifications),
          expected.id,
        ],
      );
      if (result.affectedRows !== 1) {
        throw new Error(`La mise à jour du produit #${expected.id} n’a affecté aucune ligne.`);
      }
    }

    const rowsAfter = await selectCatalogRows(connection);
    const protectedAfter = rowsAfter.filter((row) => !targetIdSet.has(Number(row.id)));
    if (JSON.stringify(protectedAfter) !== protectedSnapshot) {
      throw new Error('Validation: au moins une ligne NEEDS VERIFICATION a été modifiée.');
    }

    for (const row of rowsAfter.filter((entry) => targetIdSet.has(Number(entry.id)))) {
      const expected = catalogById.get(Number(row.id));
      const immutable = immutableBefore.get(Number(row.id));
      if (!isDeepStrictEqual(immutableSnapshot(row), immutable)
        || row.name !== expected.name
        || row.short_description !== expected.shortDescription
        || row.description !== expected.description
        || !isDeepStrictEqual(normalizedJson(row.specifications), expected.specifications)) {
        throw new Error(`Validation: divergence après mise à jour du produit #${row.id}.`);
      }
    }

    await connection.commit();

    const counts = TARGET_CATEGORIES.map((category) => ({
      category,
      count: targetRows.filter((row) => row.category === category).length,
    }));
    console.log(`Détails approuvés synchronisés pour ${targetRows.length} produits vérifiés.`);
    counts.forEach(({ category, count }) => console.log(`${category}: ${count}`));
    console.log(`IDs mis à jour: ${VERIFIED_CATALOG_IDS.join(', ')}`);
    console.log(`Lignes NEEDS VERIFICATION inchangées: ${protectedRows.length}`);
    console.log('Prix, stocks, SQL IDs, slugs, catégories, images et données commerciales: inchangés.');
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
    await pool.end();
  }
}

run().catch((error) => {
  console.error(`Synchronisation du catalogue approuvé impossible: ${error.message}`);
  process.exit(1);
});

