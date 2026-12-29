const assert = require('assert/strict');
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { loadOfficialCatalog } = require('./lib/officialCatalog');
const { VERIFIED_PRODUCT_DETAILS } = require('./lib/verifiedProductDetails');
const {
  APPROVED_CATALOG_DEMO_IDS,
} = require('./lib/approvedCatalogDemoValues');

const TARGET_CATEGORIES = Object.freeze([
  ['Petit électroménager', 'petit-electromenager', 18, 9],
  ['Plaque de cuisson', 'plaque-de-cuisson', 12, 9],
  ['Réfrigérateur', 'refrigerateur', 9, 8],
  ['Télévision', 'television', 16, 12],
]);
const TARGET_CATEGORY_SET = new Set(TARGET_CATEGORIES.map(([category]) => category));
const VERIFIED_IDS = Object.freeze(APPROVED_CATALOG_DEMO_IDS.filter((id) => {
  const details = VERIFIED_PRODUCT_DETAILS[id];
  return details && TARGET_CATEGORY_SET.has(details.expectedCategory);
}));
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
  assert.equal(VERIFIED_IDS.length, 38);
  const catalog = loadOfficialCatalog();
  const catalogById = new Map(catalog.products.map((product) => [product.id, product]));
  const verifiedIdSet = new Set(VERIFIED_IDS);
  const descriptions = VERIFIED_IDS.map((id) => catalogById.get(id).description);
  assert.equal(new Set(descriptions).size, 38, 'Chaque description doit être unique.');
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
    pendingIds.push(...body.data.items
      .map((product) => Number(product.id))
      .filter((id) => !verifiedIdSet.has(id)));
  }
  assert.equal(pendingIds.length, 17);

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
    assert.equal(Number(body.data.rating).toFixed(1), Number(expected.rating).toFixed(1));
    assert.equal(Number(body.data.review_count), expected.reviewCount);
    assert.equal(Number(body.data.stock), expected.stock);
    assert.equal(body.data.short_description, expected.shortDescription);
    assert.equal(body.data.description, expected.description);
    assert.deepEqual(body.data.specifications, expected.specifications);
    assert.equal(listedById.get(id)?.name, expected.name);

    cartItems.push({ id, slug: body.data.slug, price: Number(body.data.price), quantity: 1 });
    report.push({
      id,
      category: expected.category,
      model: details.model,
      title: expected.name,
      rating: Number(body.data.rating).toFixed(1),
      reviews: Number(body.data.review_count),
      stock: Number(body.data.stock),
    });
  }

  for (const id of pendingIds) {
    const expected = catalogById.get(id);
    const { response, body } = await fetchApi(`/products/id/${id}`);
    assert.equal(response.status, 200);
    assert.equal(body.data.name, expected.name);
    assert.equal(body.data.brand_name, expected.brand);
    assert.equal(Number(body.data.price).toFixed(2), expected.price);
    assert.equal(Number(body.data.rating).toFixed(1), Number(expected.rating).toFixed(1));
    assert.equal(Number(body.data.review_count), expected.reviewCount);
    assert.equal(Number(body.data.stock), expected.stock);
    assert.equal(body.data.short_description, expected.description);
    assert.equal(body.data.description, expected.description);
    assert.deepEqual(body.data.specifications, expected.specifications);
    assert.equal(body.data.image_url, expected.imageUrl);
  }

  const cart = await fetchApi('/cart/validate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items: cartItems }),
  });
  assert.equal(cart.response.status, 200);
  assert.equal(cart.body.success, true);
  assert.equal(cart.body.data.items.length, 38);

  console.log(JSON.stringify({ report, pendingIds: pendingIds.sort((a, b) => a - b) }, null, 2));
  console.log('OK: 38 produits vérifiés et 17 lignes en attente contrôlés par l’API.');
  console.log('OK: titres, descriptions, spécifications, valeurs de démonstration, fiches par ID et panier validés.');
}

run().catch((error) => {
  console.error(`Vérification impossible: ${error.message}`);
  process.exit(1);
});
