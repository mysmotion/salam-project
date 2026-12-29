// Read-only verification: real database/API reads and real rendering functions.
// Checkout persistence is intercepted in this process; no orders/customers/stock are written.
const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { pool } = require('../src/config/db');
const { plan, validatePricingPlan } = require('./lib/catalogPricing');
const { loadOfficialCatalog } = require('./lib/officialCatalog');
const root = path.resolve(__dirname, '../..');
const apiBase = process.env.PRICING_API_BASE || 'http://localhost:5050/api';

async function api(endpoint, body) {
  const response = await fetch(`${apiBase}${endpoint}`, body ? {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  } : {});
  assert.equal(response.status, 200, endpoint);
  const envelope = await response.json();
  assert.equal(envelope.success, true);
  return envelope.data;
}

function frontend(file, names, dependencies = {}) {
  const elements = new Map();
  const document = {
    addEventListener() {},
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, { innerHTML: '', textContent: '', addEventListener() {},
        classList: { toggle() {} } });
      return elements.get(id);
    },
  };
  // Imports are supplied explicitly; execute the unchanged function bodies without page startup.
  const source = fs.readFileSync(path.join(root, 'frontend', file), 'utf8')
    .replace(/^import\s+.*?;\s*$/gm, '').replace(/^export\s+/gm, '');
  const context = vm.createContext({ console, URL, URLSearchParams, document,
    window: { location: { href: 'http://localhost:3000/pages/produit.html', origin: 'http://localhost:3000' } },
    ...dependencies });
  vm.runInContext(`${source}\n globalThis.testExports = { ${names.join(', ')} };`, context, { filename: file });
  return { ...context.testExports, elements };
}

async function main() {
  const byId = validatePricingPlan();
  const [before] = await pool.query('SELECT * FROM products ORDER BY id');
  assert.deepEqual(before.map((r) => r.id), [...byId.keys()].sort((a, b) => a - b));
  for (const row of before) assert.equal(Number(row.price), byId.get(row.id).proposedPrice);
  for (const row of loadOfficialCatalog().products) assert.equal(Number(row.price), byId.get(row.id).proposedPrice);

  const listing = await api('/products?taille=200'); // Same endpoint used by the admin products table.
  assert.equal(listing.items.length, before.length);
  const details = [];
  for (const row of listing.items) {
    const detail = await api(`/products/id/${row.id}`);
    assert.equal(Number(row.price), byId.get(row.id).proposedPrice);
    assert.equal(Number(detail.price), Number(row.price));
    details.push(detail);
  }
  const staleItems = before.map((row) => ({ id: row.id, slug: row.slug,
    quantity: Math.min(2, Math.max(1, Number(row.stock))), price: byId.get(row.id).currentPrice }));
  const cart = await api('/cart/validate', { items: staleItems });
  for (const item of cart.items) {
    assert.equal(item.price, byId.get(item.id).proposedPrice);
    assert.equal(item.lineTotal, item.price * item.availableQuantity);
    assert.equal(item.priceChanged, true);
  }
  assert.equal(cart.subtotal, cart.items.reduce((sum, item) => sum + item.lineTotal, 0));
  assert.equal(cart.total, cart.subtotal + cart.shippingCost);

  const prices = frontend('assets/js/data/products.js', ['getFinalPrice', 'getAvailability']);
  const escaping = frontend('assets/js/utils/escapeHtml.js', ['escapeHtml', 'safeUrl']);
  const dependencies = { ...prices, ...escaping, renderIcon: () => '', isFavorite: () => false };
  const cards = frontend('assets/js/components/productCard.js', ['renderProductCard'], dependencies);
  const detailPage = frontend('assets/js/pages/produit.js', ['renderInfo'], dependencies);
  const admin = frontend('admin/assets/js/pages/produits.js', ['renderRow', 'formatPrice'], dependencies);
  const dashboard = frontend('admin/assets/js/pages/dashboard.js', ['formatPrice'], dependencies);
  const cartPage = frontend('assets/js/pages/panier.js', ['formatPrice', 'validateStoredCart'], dependencies);
  const checkout = frontend('assets/js/pages/checkout.js', ['formatPrice'], dependencies);
  for (const product of details) {
    const expected = `${Number(product.price).toLocaleString('fr-FR')} DH`;
    assert.ok(cards.renderProductCard(product).includes(`class="product-card__price">${expected}</span>`));
    detailPage.renderInfo(product);
    assert.ok(detailPage.elements.get('productInfo').innerHTML.includes(`class="product-info__price">${expected}</span>`));
    assert.ok(admin.renderRow(product).includes(`<td>${expected}</td>`));
    for (const page of [admin, dashboard, cartPage, checkout]) assert.equal(page.formatPrice(Number(product.price)), expected);
  }
  // Exercise both saved-cart refresh implementations against the real validation response.
  for (const [file, method] of [['assets/js/pages/panier.js', 'validateStoredCart'],
    ['assets/js/pages/checkout.js', 'refreshCartFromCatalog']]) {
    let refreshed;
    const page = frontend(file, [method], { ...dependencies, getCart: () => staleItems,
      replaceCart: (items) => { refreshed = items; }, api: { post: api } });
    await page[method]();
    assert.equal(refreshed.length, cart.items.filter((item) => item.valid).length);
    for (const item of refreshed) assert.equal(item.price, byId.get(item.id).proposedPrice);
  }

  const customerModel = require('../src/models/customerModel');
  const orderModel = require('../src/models/orderModel');
  const originalCustomer = customerModel.findOrCreate;
  const originalCreate = orderModel.create;
  let resolvedOrder;
  try {
    customerModel.findOrCreate = async () => ({ id: 0 });
    orderModel.create = async (order) => { resolvedOrder = order; return order; };
    const { createOrder } = require('../src/controllers/orderController');
    const items = staleItems.filter((item) => before.find((p) => p.id === item.id).stock > 0)
      .map((item) => ({ ...item, price: 0.01, unit_price: 0.01, lineTotal: 0.01 }));
    await new Promise((resolve, reject) => createOrder({ body: {
      customer: {}, paymentMethod: 'cod', items, subtotal: 0.01, total: 0.01, shippingCost: 0,
    } }, { status(code) { assert.equal(code, 201); return this; }, json: resolve }, reject));
    assert.equal(resolvedOrder.items.length, items.length);
    for (const item of resolvedOrder.items) assert.equal(item.price, byId.get(item.productId).proposedPrice);
    assert.equal(resolvedOrder.subtotal, cart.subtotal);
    assert.equal(resolvedOrder.total, cart.total);
  } finally {
    customerModel.findOrCreate = originalCustomer;
    orderModel.create = originalCreate;
  }
  const [after] = await pool.query('SELECT * FROM products ORDER BY id');
  assert.deepEqual(after, before, 'Verification changed product data.');
  console.log(JSON.stringify({ products: before.length, positivePrices: true, plausibilityChecks: 'passed',
    listingDetailAdminMatches: details.length, frenchPriceRenderingMatches: details.length,
    staleCartPricesRefreshed: cart.items.length, savedCartRefreshFlows: 2,
    checkoutServerPricesVerified: resolvedOrder.items.length, clientPriceTamperingIgnored: true,
    orderPersistence: 'intercepted; no test order or customer created', nonPriceFieldsChanged: 0 }, null, 2));
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => pool.end());
