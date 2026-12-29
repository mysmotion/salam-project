const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { pool } = require('../src/config/db');
const { loadOfficialCatalog } = require('./lib/officialCatalog');
const { FINAL_CATALOG_SIZE, FINAL_ADDITIONAL_REMOVAL_ID } = require('./lib/finalCatalogPolicy');
const { PRODUCT_IMAGE_ROOT } = require('./lib/productImagePaths');

function imagePathFromUrl(value) {
  const pathname = new URL(value, 'http://localhost').pathname;
  const prefix = '/images/products/';
  assert.ok(pathname.startsWith(prefix), `Chemin image non géré : ${value}`);
  return path.join(PRODUCT_IMAGE_ROOT, ...pathname.slice(prefix.length).split('/').map(decodeURIComponent));
}

async function main() {
  const expected = loadOfficialCatalog();
  const expectedIds = expected.products.map((product) => product.id).sort((a, b) => a - b);
  const [rows] = await pool.query(
    `SELECT p.*, c.label AS category, b.name AS brand
       FROM products p
       JOIN categories c ON c.id = p.category_id
       JOIN brands b ON b.id = p.brand_id
      ORDER BY p.id`,
  );

  assert.equal(rows.length, FINAL_CATALOG_SIZE, 'Le catalogue MySQL final ne contient pas 90 produits.');
  assert.deepEqual(rows.map((row) => Number(row.id)), expectedIds, 'Les IDs retenus ne correspondent pas à la politique finale.');
  assert.ok(!expectedIds.includes(FINAL_ADDITIONAL_REMOVAL_ID), 'Le produit qualitatif supplémentaire est encore présent.');

  const names = new Set();
  const descriptions = new Set();
  const imageUrls = new Set();
  let genericNames = 0;
  for (const row of rows) {
    assert.ok(row.name?.trim(), `Nom manquant : #${row.id}`);
    assert.ok(row.short_description?.trim(), `Description courte manquante : #${row.id}`);
    assert.ok(row.description?.trim(), `Description manquante : #${row.id}`);
    assert.ok(row.image_url?.trim() && !/placeholder/i.test(row.image_url), `Image principale manquante : #${row.id}`);
    assert.ok(fs.existsSync(imagePathFromUrl(row.image_url)), `Fichier image introuvable : #${row.id}`);
    const specifications = typeof row.specifications === 'string'
      ? JSON.parse(row.specifications)
      : row.specifications;
    assert.ok(specifications && Object.keys(specifications).length > 0, `Spécifications manquantes : #${row.id}`);
    assert.ok(Number(row.price) > 0, `Prix invalide : #${row.id}`);
    assert.ok(Number(row.stock) >= 0, `Stock invalide : #${row.id}`);
    assert.ok(Number(row.rating) >= 0 && Number(row.rating) <= 5, `Note invalide : #${row.id}`);
    assert.ok(Number(row.review_count) >= 0, `Nombre d'avis invalide : #${row.id}`);
    const identity = row.name.split(' — ')[0];
    const model = identity.startsWith(row.brand) ? identity.slice(row.brand.length).trim() : '';
    if (!model || !/[A-Z0-9]/.test(model)) genericNames += 1;
    assert.ok(!names.has(row.name), `Nom dupliqué : ${row.name}`);
    assert.ok(!descriptions.has(row.description), `Description dupliquée : #${row.id}`);
    assert.ok(!imageUrls.has(row.image_url), `Image dupliquée : #${row.id}`);
    names.add(row.name);
    descriptions.add(row.description);
    imageUrls.add(row.image_url);
  }

  const [categories] = await pool.query(
    `SELECT c.id, c.label, COUNT(p.id) AS product_count
       FROM categories c LEFT JOIN products p ON p.category_id = c.id
      GROUP BY c.id, c.label ORDER BY c.label`,
  );
  const [brands] = await pool.query(
    `SELECT b.id, b.name, COUNT(p.id) AS product_count
       FROM brands b LEFT JOIN products p ON p.brand_id = b.id
      GROUP BY b.id, b.name ORDER BY b.name`,
  );
  assert.ok(categories.every((entry) => Number(entry.product_count) > 0), 'Une catégorie vide reste exposée.');
  assert.ok(brands.every((entry) => Number(entry.product_count) > 0), 'Une marque vide reste exposée.');

  console.log(JSON.stringify({
    products: rows.length,
    placeholders: 0,
    brokenImages: 0,
    duplicateNames: 0,
    duplicateDescriptions: 0,
    missingDescriptions: 0,
    missingSpecifications: 0,
    genericNames,
    categories,
    brands,
  }, null, 2));

  assert.equal(genericNames, 0, 'Des noms génériques subsistent dans le catalogue final.');
}

main()
  .catch((error) => {
    console.error(`Vérification finale impossible : ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
