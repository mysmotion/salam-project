const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { loadOfficialCatalog } = require('./lib/officialCatalog');
const {
  VERIFIED_PRODUCT_DETAILS,
} = require('./lib/verifiedProductDetails');

const VERIFIED_ASPIRATEUR_IDS = Object.freeze(
  Object.entries(VERIFIED_PRODUCT_DETAILS)
    .filter(([, details]) => details.expectedCategory === 'Aspirateur')
    .map(([id]) => Number(id))
    .sort((a, b) => a - b),
);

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

async function fetchApi(pathname) {
  const response = await fetch(`${apiBaseUrl}${pathname}`);
  const body = await response.json();
  return { response, body };
}

async function run() {
  const catalog = loadOfficialCatalog();
  const catalogById = new Map(catalog.products.map((product) => [product.id, product]));
  const { response: listResponse, body: listBody } = await fetchApi(
    '/products?categorie=aspirateur&taille=100',
  );

  assert.equal(listResponse.status, 200);
  assert.equal(listBody.success, true);
  assert.equal(listBody.data.total, 12);
  const listedById = new Map(listBody.data.items.map((product) => [Number(product.id), product]));

  for (const id of VERIFIED_ASPIRATEUR_IDS) {
    const expected = catalogById.get(id);
    const details = VERIFIED_PRODUCT_DETAILS[id];
    const { response, body } = await fetchApi(`/products/id/${id}`);

    assert.equal(response.status, 200, `HTTP inattendu pour le produit #${id}`);
    assert.equal(body.success, true);
    assert.equal(Number(body.data.id), id);
    assert.equal(body.data.name, expected.name);
    assert.equal(body.data.brand_name, expected.brand);
    assert.equal(body.data.category_label, expected.category);
    assert.equal(Number(body.data.price).toFixed(2), expected.price);
    assert.equal(Number(body.data.stock), expected.stock);
    assert.equal(Number(body.data.rating).toFixed(1), Number(expected.rating).toFixed(1));
    assert.equal(Number(body.data.review_count), expected.reviewCount);
    assert.equal(body.data.short_description, expected.shortDescription);
    assert.equal(body.data.description, expected.description);
    assert.deepEqual(body.data.specifications, expected.specifications);
    assert.equal(listedById.get(id)?.name, expected.name);

    const imageExists = fs.existsSync(path.join(productImageDirectory, details.imageFilename));
    if (imageExists) {
      assert.match(body.data.image_url, new RegExp(`/${details.imageFilename}$`));
      const imageResponse = await fetch(body.data.image_url);
      const imageBody = await imageResponse.arrayBuffer();
      assert.equal(imageResponse.status, 200);
      assert.equal(imageResponse.headers.get('content-type'), 'image/png');
      assert.ok(imageBody.byteLength > 1000);
    } else {
      assert.equal(body.data.image_url, null);
    }

    console.log(
      `OK #${id} | ${body.data.name} | ${Number(body.data.price).toFixed(2)} DH | stock ${body.data.stock}`,
    );
  }

  for (const id of [54, 92]) {
    const { response, body } = await fetchApi(`/products/id/${id}`);
    assert.equal(response.status, 200);
    assert.equal(body.data.brand_name, 'Biougnach');
    assert.ok(!VERIFIED_PRODUCT_DETAILS[id]);
    assert.equal(Number(body.data.stock), catalogById.get(id).stock);
    assert.equal(Number(body.data.rating).toFixed(1), Number(catalogById.get(id).rating).toFixed(1));
    assert.equal(Number(body.data.review_count), catalogById.get(id).reviewCount);
  }

  const invalid = await fetchApi('/products/id/999999');
  assert.equal(invalid.response.status, 404);

  console.log('OK catalogue Aspirateur : 12 produits, dont 10 modèles vérifiés et 2 Biougnach inchangés.');
  console.log('OK identifiant inexistant : réponse HTTP 404.');
}

run().catch((error) => {
  console.error(`Vérification impossible : ${error.message}`);
  process.exit(1);
});
