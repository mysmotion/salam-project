const path = require('path');
const { isDeepStrictEqual } = require('util');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { pool } = require('../src/config/db');
const { loadOfficialCatalog } = require('./lib/officialCatalog');
const {
  VERIFIED_PRODUCT_DETAILS,
  resolveVerifiedProductImage,
} = require('./lib/verifiedProductDetails');

const VERIFIED_TV_IDS = Object.freeze(
  Object.entries(VERIFIED_PRODUCT_DETAILS)
    .filter(([, details]) => details.expectedCategory === 'Télévision')
    .map(([id]) => Number(id))
    .sort((a, b) => a - b),
);
const PENDING_TV_IDS = Object.freeze([7, 68, 104, 150]);

function normalizedJson(value) {
  if (!value) return {};
  return typeof value === 'string' ? JSON.parse(value) : value;
}

async function selectProducts(connection, ids, lock = false) {
  const placeholders = ids.map(() => '?').join(', ');
  const [rows] = await connection.query(
    `SELECT p.id, p.slug, p.name, p.price, p.stock, p.short_description,
            p.description, p.specifications, p.image_url,
            b.name AS brand, c.label AS category
     FROM products p
     JOIN brands b ON b.id = p.brand_id
     JOIN categories c ON c.id = p.category_id
     WHERE p.id IN (${placeholders})
     ORDER BY p.id${lock ? ' FOR UPDATE' : ''}`,
    ids,
  );
  return rows;
}

function assertTargetRow(row, product) {
  const details = VERIFIED_PRODUCT_DETAILS[row.id];
  const acceptedNames = new Set([details?.expectedType, details?.name]);
  if (!details
    || row.brand !== details.expectedBrand
    || row.category !== details.expectedCategory
    || !acceptedNames.has(row.name)
    || Number(row.price).toFixed(2) !== product.price
    || Number(row.stock) !== product.stock) {
    throw new Error(
      `Sécurité: la ligne MySQL #${row.id} ne correspond plus au téléviseur officiel attendu.`,
    );
  }
}

async function run() {
  const catalog = loadOfficialCatalog();
  const catalogById = new Map(catalog.products.map((product) => [product.id, product]));
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const targetRows = await selectProducts(connection, VERIFIED_TV_IDS, true);
    const pendingBefore = await selectProducts(connection, PENDING_TV_IDS, true);
    if (targetRows.length !== VERIFIED_TV_IDS.length) {
      throw new Error(
        `Sécurité: ${targetRows.length} téléviseurs cibles trouvés au lieu de ${VERIFIED_TV_IDS.length}.`,
      );
    }
    if (pendingBefore.length !== PENDING_TV_IDS.length) {
      throw new Error('Sécurité: un ou plusieurs téléviseurs en attente sont introuvables.');
    }

    const immutableBefore = new Map(targetRows.map((row) => [row.id, {
      id: row.id,
      slug: row.slug,
      price: Number(row.price).toFixed(2),
      stock: Number(row.stock),
      brand: row.brand,
      category: row.category,
    }]));
    const pendingSnapshot = JSON.stringify(pendingBefore);
    const missingImages = [];

    for (const row of targetRows) {
      const product = catalogById.get(row.id);
      assertTargetRow(row, product);

      const imagePath = product.imageRelativePath || product.imageFilename;
      const imageUrl = resolveVerifiedProductImage(imagePath);
      if (!imageUrl) missingImages.push(imagePath);

      const [result] = await connection.query(
        `UPDATE products
         SET name = ?, short_description = ?, description = ?, specifications = ?, image_url = ?
         WHERE id = ?`,
        [
          product.name,
          product.shortDescription,
          product.description,
          JSON.stringify(product.specifications),
          imageUrl,
          product.id,
        ],
      );
      if (result.affectedRows !== 1) {
        throw new Error(`La mise à jour du téléviseur #${product.id} n’a affecté aucune ligne.`);
      }
    }

    const targetAfter = await selectProducts(connection, VERIFIED_TV_IDS);
    const pendingAfter = await selectProducts(connection, PENDING_TV_IDS);
    for (const row of targetAfter) {
      const product = catalogById.get(row.id);
      const immutable = immutableBefore.get(row.id);
      const unchangedIdentity = row.id === immutable.id
        && row.slug === immutable.slug
        && Number(row.price).toFixed(2) === immutable.price
        && Number(row.stock) === immutable.stock
        && row.brand === immutable.brand
        && row.category === immutable.category;
      const updatedDetails = row.name === product.name
        && row.short_description === product.shortDescription
        && row.description === product.description
        && isDeepStrictEqual(normalizedJson(row.specifications), product.specifications)
        && row.image_url === resolveVerifiedProductImage(product.imageRelativePath || product.imageFilename);

      if (!unchangedIdentity || !updatedDetails) {
        throw new Error(`Validation: divergence après mise à jour du téléviseur #${row.id}.`);
      }
    }

    if (JSON.stringify(pendingAfter) !== pendingSnapshot) {
      throw new Error('Validation: un téléviseur en attente a été modifié.');
    }

    await connection.commit();

    console.log(`Détails vérifiés synchronisés pour ${targetAfter.length} téléviseurs.`);
    console.log(`IDs mis à jour : ${VERIFIED_TV_IDS.join(', ')}`);
    console.log(`IDs en attente inchangés : ${PENDING_TV_IDS.join(', ')}`);
    console.log('IDs, slugs, prix, stocks, marques et catégorie : inchangés.');
    if (missingImages.length) {
      console.log(`Images à fournir : ${missingImages.join(', ')}`);
      console.log('image_url reste NULL pour éviter des requêtes vers des fichiers inexistants.');
    }
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
    await pool.end();
  }
}

run().catch((error) => {
  console.error(`Synchronisation TV impossible : ${error.message}`);
  process.exit(1);
});
