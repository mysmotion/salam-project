const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { loadOfficialCatalog } = require('./lib/officialCatalog');
const { VERIFIED_PRODUCT_DETAILS } = require('./lib/verifiedProductDetails');
const { PRODUCT_IMAGE_PATHS } = require('./lib/productImagePaths');

const VERIFIED_TV_IDS = Object.freeze(
  Object.entries(VERIFIED_PRODUCT_DETAILS)
    .filter(([, details]) => details.expectedCategory === 'Télévision')
    .map(([id]) => Number(id))
    .sort((a, b) => a - b),
);
const PENDING_TV_IDS = Object.freeze([7, 68, 104, 150]);
const apiBaseUrl = process.env.VERIFY_API_URL
  || `http://127.0.0.1:${process.env.PORT || 5050}/api`;
const productImageDirectory = path.join(
  __dirname,
  '..',
  '..',
  'frontend',
  'assets',
  'images',
  'products',
);

async function fetchApi(pathname, options) {
  const response = await fetch(`${apiBaseUrl}${pathname}`, options);
  const body = await response.json();
  return { response, body };
}

function sentenceCount(text) {
  return text.split(/[.!?]+(?=\s|$)/).map((part) => part.trim()).filter(Boolean).length;
}

async function run() {
  const catalog = loadOfficialCatalog();
  const catalogById = new Map(catalog.products.map((product) => [product.id, product]));
  const descriptions = VERIFIED_TV_IDS.map((id) => catalogById.get(id).description);
  assert.equal(new Set(descriptions).size, VERIFIED_TV_IDS.length, 'Les descriptions TV doivent être uniques.');

  const { response: listResponse, body: listBody } = await fetchApi(
    '/products?categorie=television&taille=100',
  );
  assert.equal(listResponse.status, 200);
  assert.equal(listBody.success, true);
  assert.equal(listBody.data.total, 16);
  const listedById = new Map(listBody.data.items.map((product) => [Number(product.id), product]));

  const cartItems = [];
  for (const id of VERIFIED_TV_IDS) {
    const expected = catalogById.get(id);
    const details = VERIFIED_PRODUCT_DETAILS[id];
    const { response, body } = await fetchApi(`/products/id/${id}`);

    assert.equal(response.status, 200, `HTTP inattendu pour le téléviseur #${id}`);
    assert.equal(body.success, true);
    assert.equal(Number(body.data.id), id);
    assert.equal(body.data.name, expected.name);
    assert.equal(body.data.brand_name, expected.brand);
    assert.equal(body.data.category_label, 'Télévision');
    assert.equal(Number(body.data.price).toFixed(2), expected.price);
    assert.equal(Number(body.data.stock), expected.stock);
    assert.equal(body.data.short_description, expected.shortDescription);
    assert.equal(body.data.description, expected.description);
    assert.ok(sentenceCount(body.data.description) >= 2 && sentenceCount(body.data.description) <= 4);
    assert.deepEqual(body.data.specifications, expected.specifications);
    assert.equal(listedById.get(id)?.name, expected.name);
    assert.ok(body.data.related.every((product) => product.category_label === 'Télévision'));

    const imageRelativePath = PRODUCT_IMAGE_PATHS[id] || details.imageRelativePath || details.imageFilename;
    const imageExists = fs.existsSync(path.join(productImageDirectory, ...imageRelativePath.split('/')));
    if (imageExists) {
      assert.match(body.data.image_url, new RegExp(`/${details.imageFilename}$`));
      const imageResponse = await fetch(body.data.image_url);
      assert.equal(imageResponse.status, 200);
      assert.equal(imageResponse.headers.get('content-type'), 'image/png');
    } else {
      assert.equal(body.data.image_url, null);
    }

    cartItems.push({
      id,
      slug: body.data.slug,
      price: Number(body.data.price),
      quantity: 1,
    });
    console.log(
      `OK #${id} | ${body.data.name} | ${Number(body.data.price).toFixed(2)} DH | stock ${body.data.stock}`,
    );
  }

  for (const id of PENDING_TV_IDS) {
    const expected = catalogById.get(id);
    const { response, body } = await fetchApi(`/products/id/${id}`);
    assert.equal(response.status, 200);
    assert.equal(body.data.name, expected.name);
    assert.equal(body.data.brand_name, expected.brand);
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
  assert.equal(cart.body.data.items.length, VERIFIED_TV_IDS.length);
  assert.deepEqual(
    cart.body.data.items.map((item) => Number(item.id)).sort((a, b) => a - b),
    [...VERIFIED_TV_IDS],
  );

  const invalid = await fetchApi('/products/id/999999');
  assert.equal(invalid.response.status, 404);

  console.log('OK catalogue TV : 16 produits, dont 12 modèles vérifiés et 4 lignes en attente inchangées.');
  console.log('OK fiches par ID, produits associés, mapping image et validation panier.');
}

run().catch((error) => {
  console.error(`Vérification TV impossible : ${error.message}`);
  process.exit(1);
});
