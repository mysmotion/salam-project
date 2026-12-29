import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const stored = new Map();
globalThis.localStorage = { getItem: key => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, value) };
globalThis.window = { location: new URL('http://localhost:4173/index.html'), dispatchEvent() {} };
globalThis.CustomEvent = class { constructor(type, detail) { this.type = type; this.detail = detail; } };
const { resolveApiBaseUrl } = await import('../../frontend/assets/js/config/apiBase.js');
for (const host of ['localhost', '127.0.0.1', '192.168.1.20', '[::1]']) {
  assert.equal(resolveApiBaseUrl(new URL(`http://${host}:45678`), {}), `http://${host}:5050/api`);
}
const { renderProductCard } = await import('../../frontend/assets/js/components/productCard.js');
const cart = await import('../../frontend/assets/js/modules/cart.js');
const { data } = await fetch('http://localhost:5050/api/products?taille=200').then(r => r.json());
assert.equal(data.items.length, 90);
for (const product of data.items) {
  for (const basePath of ['', 'pages/']) {
    const html = renderProductCard(product, { basePath });
    assert.ok(html.includes(`href="${basePath}produit.html?id=${product.id}"`));
    assert.ok(html.includes(`data-product-id="${product.id}"`));
  }
  cart.addToCart({ ...product, images: [product.image_url] });
  assert.equal(cart.getCart().find(p => p.id === product.id)?.quantity, product.stock > 0 ? 1 : undefined);
  cart.updateQuantity(product.slug, 2);
  assert.equal(cart.getCart().find(p => p.id === product.id)?.quantity, Math.min(product.stock, 2));
}
assert.equal(cart.getCart().length, 90);
cart.clearCart();
cart.addToCart({ id: 999, slug: 'zero', stock: 0 });
assert.equal(cart.getCartCount(), 0);
cart.addToCart({ id: 998, slug: 'finite', stock: 3 }, -9);
assert.equal(cart.getCartCount(), 1);
cart.addToCart({ id: 998, slug: 'finite', stock: 3 }, 100);
assert.equal(cart.getCartCount(), 3);
cart.clearCart();
const config = JSON.parse(fs.readFileSync(path.join(root, 'frontend/serve.json')));
assert.equal(config.cleanUrls, false);
assert.deepEqual(config.rewrites, [{ source: '/', destination: '/index.html' }]);
for (const file of ['route-entry.html', 'admin-entry.html']) {
  const source = fs.readFileSync(path.join(root, 'frontend', file), 'utf8');
  assert.doesNotMatch(source, /location\.(replace|assign|reload)|http-equiv=["']refresh/i);
}
let references = 0;
function walk(dir) { return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]); }
const frontend = path.join(root, 'frontend');
for (const file of walk(frontend)) {
  if (!/\.(html|css|js)$/.test(file)) continue;
  const source = fs.readFileSync(file, 'utf8');
  const pattern = file.endsWith('.html') ? /(?:src|href)=["']([^"']+)["']/g
    : file.endsWith('.css') ? /url\(["']?([^)"']+)["']?\)/g : /(?:from\s*|import\s*)["']([^"']+)["']/g;
  for (const match of source.matchAll(pattern)) {
    const ref = match[1].split(/[?#]/)[0];
    if (!ref || /^(?:https?:|mailto:|tel:|data:)/.test(ref)) continue;
    const target = ref.startsWith('/') ? path.join(frontend, ref) : path.resolve(path.dirname(file), ref);
    assert.ok(fs.existsSync(target), `${path.relative(root, file)} -> ${ref}`); references++;
  }
}
console.log(`PASS: 90 real product card/cart renders, quantity limits, API host resolution, no clean-URL rewrites or entry redirects, ${references} local HTML/CSS/JS references.`);
