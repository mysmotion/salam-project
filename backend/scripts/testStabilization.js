// Real MySQL/API regression suite. Only test-owned orders/customers are removed.
require('dotenv').config();
process.env.NODE_ENV = 'test';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pool } = require('../src/config/db');
const app = require('../src/app');
const jwt = require('jsonwebtoken');
const root = path.resolve(__dirname, '../..');
const frontend = process.env.FRONTEND_URL || 'http://localhost:4173';
let server, orderId, customerId;
const fixtures = {};
let checks = 0;
const result = { routes: [], products: [], checks: 0 };
const email = `stabilization-${Date.now()}@example.com`;
async function run() {
  server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  async function request(route, options = {}, status = 200) {
    const response = await fetch(base + '/api' + route, options);
    const body = await response.json();
    assert.equal(response.status, status, `${route}: ${JSON.stringify(body)}`); checks++;
    return body.data;
  }
  const post = data => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  const health = await fetch(base + '/api/health');
  assert.equal(health.status, 200); checks++;
  for (const header of ['content-security-policy', 'x-content-type-options', 'x-frame-options']) {
    assert.ok(health.headers.get(header), `Helmet header missing: ${header}`); checks++;
  }
  for (const dir of ['', 'pages', 'admin']) {
    for (const file of fs.readdirSync(path.join(root, 'frontend', dir)).filter(f => f.endsWith('.html'))) {
      const route = '/' + [dir, file].filter(Boolean).join('/');
      const variants = [route];
      for (const url of variants) {
        const response = await fetch(frontend + url + '?audit=1', { redirect: 'manual' });
        assert.equal(response.headers.get('location'), null, 'Static documents must not redirect');
        assert.equal(response.status, 200, url); checks++;
        assert.match(response.headers.get('content-type'), /text\/html/);
        assert.equal(new URL(response.url).searchParams.get('audit'), '1', 'Redirect preserves query');
        result.routes.push({ route: url, status: response.status, target: new URL(response.url).pathname });
      }
    }
  }
  for (const route of ['/', '/admin/index.html', '/admin/login.html']) {
    assert.equal((await fetch(frontend + route)).status, 200); checks++;
  }
  for (const route of ['/pages/not-a-real-page', '/pages/produits', '/pages/categories', '/pages/contact']) {
    assert.equal((await fetch(frontend + route, { redirect: 'manual' })).status, 404); checks++;
  }
  for (const route of ['/products', '/products/featured', '/products/discounted', '/categories', '/brands', '/settings']) await request(route);
  for (const query of ['page=-1', 'page=abc', 'taille=0', 'taille=201', 'categorie=,', 'marque=,', 'prixMin=abc', 'categorie=a&categorie=b']) {
    await request('/products?' + query, {}, 422);
  }
  for (const origin of ['http://localhost:3000', 'http://localhost:45678', 'http://127.0.0.1:4173', 'http://192.168.1.20:8888', 'http://[::1]:4173']) {
    const response = await fetch(base + '/api/products', { headers: { Origin: origin } });
    assert.equal(response.headers.get('access-control-allow-origin'), origin); checks++;
    assert.equal(response.headers.get('access-control-allow-credentials'), 'true');
  }
  await request('/products', { headers: { Origin: 'https://untrusted.example' } }, 403);
  const expired = await fetch(base + '/api/account/profile', { headers: { Cookie: 'customer_token=invalid' } });
  assert.equal(expired.status, 401);
  assert.match(expired.headers.get('set-cookie'), /customer_token=;/); checks++;
  const [products] = await pool.query('SELECT id, slug, price, discount_percent, stock FROM products ORDER BY id');
  assert.equal(products.length, 90);
  const ids = new Set(products.map(p => p.id));
  for (const product of products) {
    const detail = await request('/products/id/' + product.id);
    assert.equal(detail.id, product.id);
    assert.equal(Number(detail.price), Number(product.price));
    assert.equal(detail.stock, product.stock);
    assert.ok(detail.related.every(p => ids.has(p.id)));
    const image = await fetch(new URL(detail.image_url, base));
    assert.equal(image.status, 200, `Image ${product.id}`); checks++;
    assert.match(image.headers.get('content-type'), /^image\//);
    const validation = await request('/cart/validate', post({ items: [{ id: product.id, slug: product.slug, quantity: 1 }] }));
    assert.equal(validation.items[0].valid, product.stock > 0);
    assert.equal(validation.items[0].id, product.id);
    const price = product.discount_percent ? Math.round(Number(product.price) * (1 - product.discount_percent / 100)) : Number(product.price);
    assert.equal(validation.items[0].price, price);
    const page = await fetch(frontend + '/pages/produit.html?id=' + product.id, { redirect: 'manual' });
    assert.equal(page.status, 200);
    assert.equal(new URL(page.url).searchParams.get('id'), String(product.id)); checks++;
    result.products.push({ id: product.id, price, stock: product.stock, detail: 200, image: 200, cart: 'PASS' });
  }
  const stale = await request('/cart/validate', post({ items: [{ id: 2147483647, slug: 'deleted-product', quantity: 1 }] }));
  assert.equal(stale.items[0].valid, false);
  assert.equal(stale.total, 0);
  await request('/products/id/2147483647', {}, 404);
  const [[admin]] = await pool.query("SELECT id, role, session_version FROM users WHERE role = 'admin' LIMIT 1");
  assert.ok(admin, 'An admin is required');
  const cookie = 'token=' + jwt.sign({ id: admin.id, role: admin.role, version: admin.session_version }, process.env.JWT_SECRET,
    { algorithm: 'HS256', audience: 'salam-admin', issuer: 'salam-vision', expiresIn: '5m' });
  const adminOptions = { headers: { Cookie: cookie } };
  const mutate = (method, data) => ({ ...post(data), method, headers: { ...post(data).headers, Cookie: cookie } });
  for (const route of ['/auth/me', '/stats/dashboard', '/stats/recent-orders-chart', '/orders', '/customers', '/contact', '/customer-messages/templates', '/audit-logs', '/settings']) {
    await request(route, adminOptions);
  }
  for (const route of ['/orders', '/customers', '/audit-logs', '/stats/dashboard']) await request(route, {}, 401);
  for (const route of ['/orders?page=-1', '/audit-logs?taille=abc']) await request(route, adminOptions, 422);
  const buyable = products.filter(p => p.stock > 0);
  const checkout = { customer: { nom: 'Stabilization', prenom: 'Test', email, telephone: '0612345678', adresse: '123 Rue du Test', ville: 'Casablanca', codePostal: '20000' }, paymentMethod: 'livraison', items: buyable.map(p => ({ id: p.id, slug: 'stale-slug', quantity: 1, price: 0 })) };
  const order = await request('/orders', post(checkout), 201);
  orderId = order.id; customerId = order.customer_id;
  assert.equal(order.items.length, buyable.length);
  for (const item of order.items) {
    assert.equal(Number(item.unit_price), result.products.find(p => p.id === item.product_id).price);
  }
  const visible = await request('/orders/' + orderId, adminOptions);
  assert.equal(visible.order_number, order.order_number);
  const list = await request('/orders?recherche=' + encodeURIComponent(order.order_number), adminOptions);
  assert.ok(list.items.some(o => o.id === orderId));
  const [[beforeRollback]] = await pool.query('SELECT COUNT(*) AS total FROM orders');
  await assert.rejects(require('../src/models/orderModel').create({ customerId, shippingAddress: checkout.customer,
    paymentMethod: 'livraison', subtotal: 0, shippingCost: 0, total: 0,
    items: [{ productId: buyable[0].id, name: 'Test stale price', price: 0, quantity: 1 }] }), error => error.statusCode === 409);
  const [[afterRollback]] = await pool.query('SELECT COUNT(*) AS total FROM orders');
  assert.equal(beforeRollback.total, afterRollback.total); checks++;
  await request(`/orders/${orderId}/status`, mutate('PUT', { status: 'confirmee' }));
  await request(`/orders/${orderId}/archive`, mutate('PUT', { reason: 'Stabilization test' }));
  await request(`/orders/${orderId}/restore`, mutate('PUT', {}));
  const slug = email.split('@')[0];
  const categoryData = { slug, label: 'Stabilization test', description: 'Temporary test category', icon: 'box' };
  fixtures.category = (await request('/categories', mutate('POST', categoryData), 201)).id;
  await request(`/categories/${fixtures.category}`, mutate('PUT', { ...categoryData, label: 'Updated test' }));
  const brandData = { slug, name: 'Stabilization test', description: 'Temporary test brand' };
  fixtures.brand = (await request('/brands', mutate('POST', brandData), 201)).id;
  await request(`/brands/${fixtures.brand}`, mutate('PUT', { ...brandData, name: 'Updated test' }));
  const productData = { slug, name: 'Stabilization test product', categoryId: fixtures.category, brandId: fixtures.brand,
    price: 123, stock: 2, shortDescription: 'Temporary test product', description: 'Temporary product for regression testing only.',
    specifications: { Model: 'Test' }, imageUrl: '/images/products/product_1.png' };
  fixtures.product = (await request('/products', mutate('POST', productData), 201)).id;
  const edited = await request(`/products/${fixtures.product}`, mutate('PUT', { ...productData, price: 125 }));
  assert.equal(Number(edited.price), 125);
  await request(`/brands/${fixtures.brand}`, mutate('DELETE'), 409);
  await request(`/categories/${fixtures.category}`, mutate('DELETE'), 409);
  await request(`/products/${fixtures.product}`, mutate('DELETE'));
  await request(`/brands/${fixtures.brand}`, mutate('DELETE'));
  await request(`/categories/${fixtures.category}`, mutate('DELETE'));
  const contact = await request('/contact', post({ nom: 'Stabilization test', email, sujet: 'Stabilization test', message: 'Temporary regression test message.' }), 201);
  fixtures.contact = contact.id;
  await request(`/contact/${contact.id}/status`, mutate('PUT', { status: 'lu' }));
  await request(`/contact/${contact.id}/archive`, mutate('PUT', { reason: 'Test' }));
  await request(`/contact/${contact.id}/restore`, mutate('PUT', {}));
  await request(`/contact/${contact.id}`, mutate('DELETE'));
  await request('/orders', post({ ...checkout, items: [{ id: products[0].id, quantity: 99 }, { slug: products[0].slug, quantity: 1 }] }), 422);
  result.checkout = { acceptedProducts: order.items.length, adminVisible: true, clientPriceIgnored: true };
  result.checks = checks;
  fs.writeFileSync(path.join(root, 'docs/stabilization-results.json'), JSON.stringify(result, null, 2) + '\n');
  console.log(`PASS: ${checks} checks, ${result.routes.length} frontend routes, ${products.length} product details/images/carts, ${order.items.length} products ordered and visible to admin.`);
}
run().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    if (orderId) {
      const [items] = await connection.query('SELECT product_id, quantity FROM order_items WHERE order_id = ?', [orderId]);
      for (const item of items) await connection.query('UPDATE products SET stock = stock + ? WHERE id = ?', [item.quantity, item.product_id]);
      await connection.query('DELETE FROM order_items WHERE order_id = ?', [orderId]);
      await connection.query('DELETE FROM orders WHERE id = ? AND customer_id = ?', [orderId, customerId]);
    }
    await connection.query('DELETE FROM customers WHERE email = ?', [email]);
    if (fixtures.product) await connection.query('DELETE FROM products WHERE id = ?', [fixtures.product]);
    if (fixtures.brand) await connection.query('DELETE FROM brands WHERE id = ?', [fixtures.brand]);
    if (fixtures.category) await connection.query('DELETE FROM categories WHERE id = ?', [fixtures.category]);
    if (fixtures.contact) await connection.query('DELETE FROM contact_messages WHERE id = ?', [fixtures.contact]);
    for (const [type, id] of Object.entries({ ...fixtures, order: orderId })) {
      if (id) await connection.query('DELETE FROM audit_logs WHERE entity_type = ? AND entity_id = ?', [type === 'contact' ? 'contact_message' : type, id]);
    }
    await connection.commit();
  } catch (error) { await connection.rollback(); console.error('Fixture cleanup failed:', error.message); process.exitCode = 1; }
  finally { connection.release(); }
  if (server) await new Promise(resolve => server.close(resolve));
  await pool.end();
});
