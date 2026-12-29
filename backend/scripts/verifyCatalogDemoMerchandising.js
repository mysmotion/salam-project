const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { pool } = require('../src/config/db');
const { loadOfficialCatalog } = require('./lib/officialCatalog');

const apiBaseUrl = process.env.VERIFY_API_URL
  || `http://127.0.0.1:${process.env.PORT || 5050}/api`;

async function fetchJson(pathname, options) {
  const response = await fetch(`${apiBaseUrl}${pathname}`, options);
  const body = await response.json();
  return { response, body };
}

function stockLabel(stock) {
  if (stock <= 0) return 'Rupture de stock';
  if (stock <= 4) return `Plus que ${stock} en stock`;
  if (stock <= 10) return 'En stock';
  return 'Plus de 10 en stock';
}

async function main() {
  const catalog = loadOfficialCatalog();
  assert.equal(catalog.products.length, 150);
  const expectedById = new Map(catalog.products.map((product) => [product.id, product]));
  const [rows] = await pool.query('SELECT * FROM products ORDER BY id');
  assert.equal(rows.length, 150);

  const summary = { lowStock: 0, normalStock: 0, wellStocked: 0 };
  for (const row of rows) {
    const expected = expectedById.get(Number(row.id));
    assert.ok(expected, `Produit officiel absent : #${row.id}`);
    assert.equal(Number(row.price).toFixed(2), expected.price, `Prix modifié : #${row.id}`);
    assert.equal(Number(row.rating).toFixed(1), Number(expected.rating).toFixed(1), `Note instable : #${row.id}`);
    assert.equal(Number(row.review_count), Number(expected.reviewCount), `Avis instables : #${row.id}`);
    assert.equal(Number(row.stock), Number(expected.stock), `Stock instable : #${row.id}`);
    assert.ok(Number(row.rating) >= 4.0 && Number(row.rating) <= 4.9, `Note hors plage : #${row.id}`);
    assert.ok(Number(row.review_count) > 0, `Avis manquants : #${row.id}`);
    assert.ok(Number(row.stock) >= 1 && Number(row.stock) <= 30, `Stock incohérent : #${row.id}`);

    if (Number(row.stock) <= 4) summary.lowStock += 1;
    else if (Number(row.stock) <= 10) summary.normalStock += 1;
    else summary.wellStocked += 1;

    const detail = await fetchJson(`/products/id/${row.id}`);
    assert.equal(detail.response.status, 200, `Fiche indisponible : #${row.id}`);
    assert.equal(Number(detail.body.data.rating).toFixed(1), Number(row.rating).toFixed(1));
    assert.equal(Number(detail.body.data.review_count), Number(row.review_count));
    assert.equal(Number(detail.body.data.stock), Number(row.stock));
    assert.ok(stockLabel(Number(row.stock)));
  }

  for (let offset = 0; offset < rows.length; offset += 50) {
    const batch = rows.slice(offset, offset + 50).map((row) => ({
      id: Number(row.id),
      slug: row.slug,
      price: Number(row.price),
      quantity: 1,
    }));
    const cart = await fetchJson('/cart/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: batch }),
    });
    assert.equal(cart.response.status, 200);
    assert.equal(cart.body.data.items.length, batch.length);
  }

  const frontendSource = fs.readFileSync(
    path.join(__dirname, '..', '..', 'frontend', 'assets', 'js', 'data', 'products.js'),
    'utf8',
  );
  assert.match(frontendSource, /stock <= 4/);
  assert.match(frontendSource, /stock <= 10/);
  assert.match(frontendSource, /Plus de 10 en stock/);

  console.log(`OK : ${rows.length} produits avec notes, avis et stocks déterministes.`);
  console.log(`Stock : ${summary.lowStock} faible, ${summary.normalStock} normal, ${summary.wellStocked} bien approvisionné.`);
  console.log('OK : 150 prix inchangés, 150 fiches API et 150 lignes panier validées.');
}

main()
  .catch((error) => {
    console.error(`Vérification impossible : ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
