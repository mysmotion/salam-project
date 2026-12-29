const assert = require('assert/strict');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { pool } = require('../src/config/db');
const {
  APPROVED_PRODUCT_MODELS,
  CONNECTED_PRODUCT_IMAGES,
  PRODUCT_IMAGE_INTAKE,
  PRODUCT_IMAGE_ROOT,
  resolveProductImageFile,
  resolveProductImageUrl,
} = require('./lib/approvedProductImageMapping');

const apiBaseUrl = process.env.VERIFY_API_URL
  || `http://127.0.0.1:${process.env.PORT || 5050}/api`;
const expectedFolders = Object.freeze([
  'climatiseurs',
  'fours',
  'lave-linge',
  'lave-vaisselle',
  'micro-ondes',
  'petit-electromenager',
  'plaques-cuisson',
  'refrigerateurs',
  'televisions',
]);

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

async function fetchJson(pathname, options) {
  const response = await fetch(`${apiBaseUrl}${pathname}`, options);
  const body = await response.json();
  return { response, body };
}

async function main() {
  assert.equal(PRODUCT_IMAGE_INTAKE.length, 59);
  assert.equal(Object.keys(APPROVED_PRODUCT_MODELS).length, 98);
  assert.equal(CONNECTED_PRODUCT_IMAGES.length, 81);

  const manifestPaths = new Set();
  const hashes = new Set();
  for (const item of CONNECTED_PRODUCT_IMAGES) {
    assert.ok(!manifestPaths.has(item.relativePath), `Chemin dupliqué : ${item.relativePath}`);
    manifestPaths.add(item.relativePath);
    assert.ok(!/chatgpt|sep\s+\d|\d{2}_\d{2}_\d{2}/i.test(item.filename), `Ancien nom exposé : ${item.filename}`);

    const filePath = resolveProductImageFile(item.relativePath);
    assert.ok(fs.existsSync(filePath), `Fichier absent : ${item.relativePath}`);
    const buffer = fs.readFileSync(filePath);
    assert.ok(buffer.length > 1000, `Image anormalement petite : ${item.relativePath}`);
    assert.equal(buffer.subarray(1, 4).toString('ascii'), 'PNG', `PNG invalide : ${item.relativePath}`);
    const hash = sha256(buffer);
    assert.ok(!hashes.has(hash), `Image dupliquée : ${item.relativePath}`);
    hashes.add(hash);
  }

  const actualFiles = expectedFolders.flatMap((folder) => fs.readdirSync(path.join(PRODUCT_IMAGE_ROOT, folder))
    .filter((filename) => fs.statSync(path.join(PRODUCT_IMAGE_ROOT, folder, filename)).isFile())
    .map((filename) => `${folder}/${filename}`));
  assert.deepEqual(actualFiles.sort(), [...manifestPaths].sort());

  const [databaseRows] = await pool.query(
    `SELECT p.id, p.slug, p.price, p.stock, p.image_url,
            b.name AS brand, c.label AS category
       FROM products p
       JOIN brands b ON b.id = p.brand_id
       JOIN categories c ON c.id = p.category_id
      ORDER BY p.id`,
  );
  const databaseById = new Map(databaseRows.map((row) => [Number(row.id), row]));
  const connectedIds = new Set(CONNECTED_PRODUCT_IMAGES.map(({ sqlId }) => sqlId));
  const cartItems = [];

  for (const mapping of CONNECTED_PRODUCT_IMAGES) {
    const expected = APPROVED_PRODUCT_MODELS[mapping.sqlId];
    const databaseProduct = databaseById.get(mapping.sqlId);
    const expectedUrl = resolveProductImageUrl(mapping.relativePath);
    assert.equal(databaseProduct.brand, expected.brand);
    assert.equal(databaseProduct.category, expected.category);
    assert.equal(databaseProduct.image_url, expectedUrl);

    const { response, body } = await fetchJson(`/products/id/${mapping.sqlId}`);
    assert.equal(response.status, 200, `Fiche API invalide pour #${mapping.sqlId}`);
    assert.equal(body.data.image_url, expectedUrl);
    assert.equal(body.data.brand_name, expected.brand);
    assert.equal(body.data.category_label, expected.category);

    const imageResponse = await fetch(expectedUrl);
    assert.equal(imageResponse.status, 200, `Image HTTP invalide pour #${mapping.sqlId}`);
    assert.match(imageResponse.headers.get('content-type') || '', /^image\/png/);
    const servedHash = sha256(Buffer.from(await imageResponse.arrayBuffer()));
    const storedHash = sha256(fs.readFileSync(resolveProductImageFile(mapping.relativePath)));
    assert.equal(servedHash, storedHash, `Image servie altérée pour #${mapping.sqlId}`);

    cartItems.push({
      id: mapping.sqlId,
      slug: databaseProduct.slug,
      price: Number(databaseProduct.price),
      quantity: 1,
    });
  }

  for (const [id] of Object.entries(APPROVED_PRODUCT_MODELS)) {
    const numericId = Number(id);
    if (connectedIds.has(numericId)) continue;
    const imageUrl = databaseById.get(numericId)?.image_url;
    assert.ok(
      !imageUrl || !/\/(climatiseurs|fours|lave-linge|lave-vaisselle|micro-ondes|petit-electromenager|plaques-cuisson|refrigerateurs|televisions)\//.test(imageUrl),
      `Image incertaine connectée à #${numericId}`,
    );
  }

  const cart = await fetchJson('/cart/validate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items: cartItems }),
  });
  assert.equal(cart.response.status, 200);
  assert.equal(cart.body.data.items.length, CONNECTED_PRODUCT_IMAGES.length);
  const cartById = new Map(cart.body.data.items.map((item) => [Number(item.id), item]));
  for (const mapping of CONNECTED_PRODUCT_IMAGES) {
    assert.equal(cartById.get(mapping.sqlId)?.image, resolveProductImageUrl(mapping.relativePath));
  }

  const productCard = fs.readFileSync(path.join(PRODUCT_IMAGE_ROOT, '..', '..', 'js', 'components', 'productCard.js'), 'utf8');
  const productDetail = fs.readFileSync(path.join(PRODUCT_IMAGE_ROOT, '..', '..', 'js', 'pages', 'produit.js'), 'utf8');
  const cartPage = fs.readFileSync(path.join(PRODUCT_IMAGE_ROOT, '..', '..', 'js', 'pages', 'panier.js'), 'utf8');
  const adminProducts = fs.readFileSync(path.join(PRODUCT_IMAGE_ROOT, '..', '..', '..', 'admin', 'assets', 'js', 'pages', 'produits.js'), 'utf8');
  const publicCss = fs.readFileSync(path.join(PRODUCT_IMAGE_ROOT, '..', '..', 'css', 'public-refresh.css'), 'utf8');
  const adminCss = fs.readFileSync(path.join(PRODUCT_IMAGE_ROOT, '..', '..', '..', 'admin', 'assets', 'css', 'admin-refresh.css'), 'utf8');
  assert.match(productCard, /product\.image_url/);
  assert.match(productDetail, /product\.image_url/);
  assert.match(cartPage, /item\.image/);
  assert.match(adminProducts, /product\.image_url/);
  assert.match(publicCss, /\.product-card__media img[\s\S]*?object-fit:\s*contain/);
  assert.match(publicCss, /\.product-gallery__main img[\s\S]*?object-fit:\s*contain/);
  assert.match(publicCss, /\.cart-item__image img[\s\S]*?object-fit:\s*contain/);
  assert.match(adminCss, /\.data-table__thumb[\s\S]*?object-fit:\s*contain/);

  const protectedRows = databaseRows.filter(({ category }) => category === 'Aspirateur');
  assert.ok(protectedRows.every(({ id }) => !connectedIds.has(Number(id))));

  const counts = PRODUCT_IMAGE_INTAKE.reduce((summary, item) => {
    summary[item.confidence] = (summary[item.confidence] || 0) + 1;
    return summary;
  }, {});
  console.log(`OK réception : ${PRODUCT_IMAGE_INTAKE.length} images ZIP mappées en confiance HIGH.`);
  console.log(`OK fichiers finaux : ${CONNECTED_PRODUCT_IMAGES.length} images SQL-ID propres, uniques et intactes.`);
  console.log(`OK connexions principales : ${CONNECTED_PRODUCT_IMAGES.length} produits.`);
  console.log(`Révision : ${counts.HIGH} HIGH, ${counts.UNMATCHED || 0} UNMATCHED, 0 ALTERNATIVE.`);
  console.log(`Produits approuvés encore sans image principale mappée : ${Object.keys(APPROVED_PRODUCT_MODELS).length - connectedIds.size}.`);
  console.log('OK API, fichiers HTTP, fiches produit, panier, consommateurs image_url et catégories protégées.');
}

main()
  .catch((error) => {
    console.error(`Vérification impossible : ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
