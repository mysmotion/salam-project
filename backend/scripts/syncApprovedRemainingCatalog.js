const path = require('path');
const { isDeepStrictEqual } = require('util');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { pool } = require('../src/config/db');
const { loadOfficialCatalog } = require('./lib/officialCatalog');
const { VERIFIED_PRODUCT_DETAILS } = require('./lib/verifiedProductDetails');
const {
  APPROVED_CATALOG_DEMO_VALUES,
  APPROVED_CATALOG_DEMO_IDS,
} = require('./lib/approvedCatalogDemoValues');

const TARGET_CATEGORIES = Object.freeze([
  'Petit électroménager',
  'Plaque de cuisson',
  'Réfrigérateur',
  'Télévision',
]);
const TARGET_CATEGORY_SET = new Set(TARGET_CATEGORIES);
const TARGET_IDS = Object.freeze(APPROVED_CATALOG_DEMO_IDS.filter((id) => {
  const details = VERIFIED_PRODUCT_DETAILS[id];
  return details && TARGET_CATEGORY_SET.has(details.expectedCategory);
}));

function normalizedJson(value) {
  if (!value) return {};
  return typeof value === 'string' ? JSON.parse(value) : value;
}

async function selectRows(connection, lock = false) {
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
    isNew: Boolean(row.is_new),
    isFeatured: Boolean(row.is_featured),
    brand: row.brand,
    category: row.category,
    imageUrl: row.image_url,
  };
}

async function run() {
  if (TARGET_IDS.length !== 38) {
    throw new Error(`Sécurité: 38 produits vérifiés attendus, ${TARGET_IDS.length} trouvés.`);
  }

  const catalog = loadOfficialCatalog();
  const catalogById = new Map(catalog.products.map((product) => [product.id, product]));
  const targetIdSet = new Set(TARGET_IDS);
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();
    const rowsBefore = await selectRows(connection, true);
    const targetRows = rowsBefore.filter((row) => targetIdSet.has(Number(row.id)));
    const protectedRows = rowsBefore.filter((row) => !targetIdSet.has(Number(row.id)));

    if (rowsBefore.length !== 55 || targetRows.length !== 38 || protectedRows.length !== 17) {
      throw new Error(
        `Sécurité: attendu 55 lignes (38 vérifiées, 17 protégées), reçu `
        + `${rowsBefore.length} (${targetRows.length}, ${protectedRows.length}).`,
      );
    }

    const immutableBefore = new Map(
      targetRows.map((row) => [Number(row.id), immutableSnapshot(row)]),
    );
    const protectedSnapshot = JSON.stringify(protectedRows);

    for (const row of targetRows) {
      const id = Number(row.id);
      const expected = catalogById.get(id);
      const details = VERIFIED_PRODUCT_DETAILS[id];
      const demoValues = APPROVED_CATALOG_DEMO_VALUES[id];

      if (!expected || !details || !demoValues
        || row.brand !== details.expectedBrand
        || row.category !== details.expectedCategory
        || Number(row.price).toFixed(2) !== expected.price) {
        throw new Error(`Sécurité: la ligne #${id} ne correspond plus au mapping approuvé.`);
      }

      const [result] = await connection.query(
        `UPDATE products
         SET name = ?, short_description = ?, description = ?, specifications = ?,
             rating = ?, review_count = ?, stock = ?
         WHERE id = ?`,
        [
          expected.name,
          expected.shortDescription,
          expected.description,
          JSON.stringify(expected.specifications),
          demoValues.rating,
          demoValues.reviewCount,
          demoValues.stock,
          id,
        ],
      );
      if (result.affectedRows !== 1) {
        throw new Error(`La mise à jour du produit #${id} n’a affecté aucune ligne.`);
      }
    }

    const rowsAfter = await selectRows(connection);
    const protectedAfter = rowsAfter.filter((row) => !targetIdSet.has(Number(row.id)));
    if (JSON.stringify(protectedAfter) !== protectedSnapshot) {
      throw new Error('Validation: au moins une ligne NEEDS VERIFICATION a été modifiée.');
    }

    for (const row of rowsAfter.filter((entry) => targetIdSet.has(Number(entry.id)))) {
      const id = Number(row.id);
      const expected = catalogById.get(id);
      const immutable = immutableBefore.get(id);
      if (!isDeepStrictEqual(immutableSnapshot(row), immutable)
        || row.name !== expected.name
        || row.short_description !== expected.shortDescription
        || row.description !== expected.description
        || !isDeepStrictEqual(normalizedJson(row.specifications), expected.specifications)
        || Number(row.rating).toFixed(1) !== Number(expected.rating).toFixed(1)
        || Number(row.review_count) !== expected.reviewCount
        || Number(row.stock) !== expected.stock) {
        throw new Error(`Validation: divergence après mise à jour du produit #${id}.`);
      }
    }

    await connection.commit();
    console.log(`Catalogue approuvé synchronisé pour ${targetRows.length} produits vérifiés.`);
    console.log(`IDs mis à jour: ${TARGET_IDS.join(', ')}`);
    console.log(`Lignes NEEDS VERIFICATION inchangées: ${protectedRows.length}`);
    console.log('SQL IDs, prix, marques, catégories, slugs et images: inchangés.');
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
    await pool.end();
  }
}

run().catch((error) => {
  console.error(`Synchronisation impossible: ${error.message}`);
  process.exit(1);
});
