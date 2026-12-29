const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { loadOfficialCatalog } = require('./lib/officialCatalog');
const {
  VERIFIED_PRODUCT_DETAILS,
  resolveVerifiedProductImage,
} = require('./lib/verifiedProductDetails');
const { PRODUCT_IMAGE_PATHS } = require('./lib/productImagePaths');

const TARGET_CATEGORIES = Object.freeze([
  ['Télévision', 'television', 16, 12],
  ['Climatiseur', 'climatiseur', 16, 8],
  ['Four', 'four', 10, 7],
  ['Lave-linge', 'lave-linge', 17, 15],
  ['Lave-vaisselle', 'lave-vaisselle', 14, 11],
  ['Micro-ondes', 'micro-ondes', 26, 19],
]);
const TARGET_CATEGORY_SET = new Set(TARGET_CATEGORIES.map(([category]) => category));
const VERIFIED_IDS = Object.freeze(
  Object.entries(VERIFIED_PRODUCT_DETAILS)
    .filter(([, details]) => TARGET_CATEGORY_SET.has(details.expectedCategory))
    .map(([id]) => Number(id))
    .sort((a, b) => a - b),
);
const apiBaseUrl = process.env.VERIFY_API_URL
  || `http://127.0.0.1:${process.env.PORT || 5050}/api`;

async function fetchApi(pathname, options) {
  const response = await fetch(`${apiBaseUrl}${pathname}`, options);
  const body = await response.json();
  return { response, body };
}

function sentenceCount(text) {
  return text.split(/[.!?]+(?=\s|$)/).map((part) => part.trim()).filter(Boolean).length;
}

async function run() {
  assert.equal(VERIFIED_IDS.length, 72);
  const catalog = loadOfficialCatalog();
  const catalogById = new Map(catalog.products.map((product) => [product.id, product]));
  const verifiedIdSet = new Set(VERIFIED_IDS);
  const descriptions = VERIFIED_IDS.map((id) => catalogById.get(id).description);
  assert.equal(new Set(descriptions).size, 72, 'Chaque description doit être unique.');
  descriptions.forEach((description) => {
    const count = sentenceCount(description);
    assert.ok(count >= 2 && count <= 4, `Description hors limite (${count} phrases): ${description}`);
  });

  const listedById = new Map();
  const pendingIds = [];
  for (const [category, slug, expectedTotal, expectedVerified] of TARGET_CATEGORIES) {
    const { response, body } = await fetchApi(`/products?categorie=${slug}&taille=100`);
    assert.equal(response.status, 200);
    assert.equal(body.success, true);
    assert.equal(Number(body.data.total), expectedTotal, `Total inattendu pour ${category}.`);
    body.data.items.forEach((product) => listedById.set(Number(product.id), product));
    const verifiedCount = body.data.items.filter((product) => verifiedIdSet.has(Number(product.id))).length;
    assert.equal(verifiedCount, expectedVerified, `Nombre vérifié inattendu pour ${category}.`);
    pendingIds.push(
      ...body.data.items
        .map((product) => Number(product.id))
        .filter((id) => !verifiedIdSet.has(id)),
    );
  }
  assert.equal(pendingIds.length, 27);

  const cartItems = [];
  const report = [];
  for (const id of VERIFIED_IDS) {
    const expected = catalogById.get(id);
    const details = VERIFIED_PRODUCT_DETAILS[id];
    const { response, body } = await fetchApi(`/products/id/${id}`);
    assert.equal(response.status, 200, `HTTP inattendu pour #${id}`);
    assert.equal(body.success, true);
    assert.equal(Number(body.data.id), id);
    assert.equal(body.data.name, expected.name);
    assert.equal(body.data.brand_name, expected.brand);
    assert.equal(body.data.category_label, expected.category);
    assert.equal(Number(body.data.price).toFixed(2), expected.price);
    assert.equal(Number(body.data.stock), expected.stock);
    assert.equal(body.data.short_description, expected.shortDescription);
    assert.equal(body.data.description, expected.description);
    assert.deepEqual(body.data.specifications, expected.specifications);
    assert.equal(listedById.get(id)?.name, expected.name);
    assert.ok(body.data.related.every((product) => product.category_label === expected.category));

    const imageRelativePath = PRODUCT_IMAGE_PATHS[id]
      || details.imageRelativePath
      || details.imageFilename
      || null;
    const expectedImageUrl = resolveVerifiedProductImage(imageRelativePath);
    assert.equal(body.data.image_url, expectedImageUrl);
    if (expectedImageUrl) {
      const imageResponse = await fetch(expectedImageUrl);
      const imageBody = await imageResponse.arrayBuffer();
      assert.equal(imageResponse.status, 200);
      assert.match(imageResponse.headers.get('content-type') || '', /^image\//);
      assert.ok(imageBody.byteLength > 1000);
      assert.ok(fs.existsSync(path.join(
        __dirname,
        '..',
        '..',
        'frontend',
        'assets',
        'images',
        'products',
        ...imageRelativePath.split('/'),
      )));
    }

    cartItems.push({ id, slug: body.data.slug, price: Number(body.data.price), quantity: 1 });
    report.push({
      id,
      category: expected.category,
      brand: expected.brand,
      model: details.model || expected.name.split(' — ')[0].slice(expected.brand.length + 1),
      title: expected.name,
      imageStatus: expectedImageUrl ? 'MAPPED' : 'PLACEHOLDER',
    });
  }

  for (const id of pendingIds) {
    const expected = catalogById.get(id);
    const { response, body } = await fetchApi(`/products/id/${id}`);
    assert.equal(response.status, 200);
    assert.equal(body.data.name, expected.name);
    assert.equal(body.data.brand_name, expected.brand);
    assert.equal(body.data.short_description, expected.description);
    assert.equal(body.data.description, expected.description);
    assert.deepEqual(body.data.specifications, expected.specifications);
    assert.equal(body.data.image_url, expected.imageUrl);
  }

  const aspirateurs = await fetchApi('/products?categorie=aspirateur&taille=100');
  assert.equal(aspirateurs.response.status, 200);
  assert.equal(aspirateurs.body.data.total, 12);
  for (const product of aspirateurs.body.data.items) {
    const expected = catalogById.get(Number(product.id));
    assert.equal(product.name, expected.name);
    assert.equal(product.brand_name, expected.brand);
    assert.equal(Number(product.price).toFixed(2), expected.price);
    assert.equal(Number(product.stock), expected.stock);
  }

  const cart = await fetchApi('/cart/validate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items: cartItems }),
  });
  assert.equal(cart.response.status, 200);
  assert.equal(cart.body.success, true);
  assert.equal(cart.body.data.items.length, 72);
  assert.deepEqual(
    cart.body.data.items.map((item) => Number(item.id)).sort((a, b) => a - b),
    [...VERIFIED_IDS],
  );

  console.log(JSON.stringify({ report, pendingIds: pendingIds.sort((a, b) => a - b) }, null, 2));
  console.log('OK: 72 produits vérifiés, 27 lignes en attente et 12 Aspirateurs contrôlés.');
  console.log('OK: titres, descriptions, spécifications, images, fiches par ID et panier validés.');
}

run().catch((error) => {
  console.error(`Vérification du catalogue approuvé impossible: ${error.message}`);
  process.exit(1);
});
