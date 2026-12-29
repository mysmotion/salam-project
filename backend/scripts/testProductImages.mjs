// Isolated upload/API/browser regression test. Removes only its own records/files.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
require('dotenv').config({ path: path.join(root, 'backend/.env'), quiet: true });
process.env.NODE_ENV = 'test';
const express = require('express');
const { pool } = require('../src/config/db');
const app = require('../src/app');
const tokenFor = require('../src/utils/generateToken');
const { IMAGE_DIRECTORY, MAX_IMAGE_SIZE } = require('../src/controllers/productImageController');
const tag = `image-upload-test-${Date.now()}`;
let backend, frontend, browser, socket, adminId, profile;
const uploadedPaths = new Set();
const checks = [];
const check = (label, value) => { assert.ok(value, label); checks.push(label); console.log(`PASS ${label}`); };
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function listen(serverApp) {
  const server = serverApp.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  return server;
}
async function filesUnder(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const lists = await Promise.all(entries.map(entry => entry.isDirectory() ? filesUnder(path.join(dir, entry.name)) : [path.join(dir, entry.name)]));
  return lists.flat();
}
try {
  const allImages = await filesUnder(path.join(root, 'frontend/assets/images'));
  const fixtures = [];
  for (const [ext, mime] of [['jpg', 'image/jpeg'], ['png', 'image/png'], ['webp', 'image/webp']]) {
    const source = allImages.find(name => new RegExp(`\\.${ext}$`, 'i').test(name));
    assert.ok(source, `fixture ${ext}`);
    const buffer = await fs.readFile(source);
    assert.ok(buffer.length <= MAX_IMAGE_SIZE);
    fixtures.push({ ext, mime, source, buffer });
  }
  const [created] = await pool.query('INSERT INTO users (name,email,password,role) VALUES (?,?,?,?)',
    [tag, `${tag}@example.test`, 'test-only-no-password-login', 'admin']);
  adminId = created.insertId;
  const token = tokenFor({ id: adminId, role: 'admin', session_version: 0 }, '1h');
  backend = await listen(app);
  const port = backend.address().port;
  const base = `http://127.0.0.1:${port}`;
  async function request(route, body, contentType, auth = token, extra = {}) {
    return fetch(`${base}/api${route}`, { method: 'POST', headers: {
      ...(auth ? { Authorization: `Bearer ${auth}` } : {}), 'Content-Type': contentType, ...extra,
    }, body });
  }
  for (const fixture of fixtures) {
    const response = await request('/products/image', fixture.buffer, fixture.mime);
    const data = await response.json();
    assert.equal(response.status, 201, JSON.stringify(data));
    const url = data.data.imageUrl;
    uploadedPaths.add(url);
    check(`${fixture.ext.toUpperCase()} upload uses existing product image route`, url.startsWith('/images/products/uploads/'));
    assert.deepEqual(await fs.readFile(path.join(IMAGE_DIRECTORY, path.basename(url))), fixture.buffer);
    const served = await fetch(base + url);
    check(`${fixture.ext.toUpperCase()} stored and publicly served with correct MIME`, served.status === 200 && served.headers.get('content-type').startsWith(fixture.mime));
    assert.deepEqual(Buffer.from(await served.arrayBuffer()), fixture.buffer);
  }
  const invalid = await request('/products/image', 'not an image', 'image/png');
  check('Spoofed PNG rejected', invalid.status === 415 && (await invalid.json()).message.includes('invalide'));
  const unsupported = await request('/products/image', '<svg/>', 'image/svg+xml');
  check('Unsupported format rejected in French', unsupported.status === 415 && (await unsupported.json()).message.includes('Format'));
  const oversized = await request('/products/image', Buffer.alloc(MAX_IMAGE_SIZE + 1), 'image/png');
  check('Oversized upload rejected in French', oversized.status === 413 && (await oversized.json()).message.includes('5 Mo'));
  check('Unauthenticated upload rejected', (await request('/products/image', fixtures[0].buffer, fixtures[0].mime, null)).status === 401);
  check('Untrusted origin rejected', (await request('/products/image', fixtures[0].buffer, fixtures[0].mime, token, { Origin: 'https://untrusted.example' })).status === 403);
  await pool.query("UPDATE users SET role='manager' WHERE id=?", [adminId]);
  check('Manager upload rejected', (await request('/products/image', fixtures[0].buffer, fixtures[0].mime)).status === 403);
  await pool.query("UPDATE users SET role='admin' WHERE id=?", [adminId]);

  const staticApp = express();
  staticApp.use(express.static(path.join(root, 'frontend')));
  frontend = await listen(staticApp);
  const frontBase = `http://127.0.0.1:${frontend.address().port}`;
  const candidates = [process.env.SALAM_TEST_BROWSER,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe'].filter(Boolean);
  let executable;
  for (const candidate of candidates) { try { await fs.access(candidate); executable = candidate; break; } catch {} }
  assert.ok(executable, 'Set SALAM_TEST_BROWSER to a Chromium executable');
  profile = await fs.mkdtemp(path.join(os.tmpdir(), 'salam-image-browser-'));
  browser = spawn(executable, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
  let debugPort;
  for (let i = 0; i < 100; i++) {
    try { debugPort = (await fs.readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; break; } catch { await wait(100); }
  }
  assert.ok(debugPort, 'Headless browser started');
  const targets = await fetch(`http://127.0.0.1:${debugPort}/json`).then(r => r.json());
  socket = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let sequence = 0;
  const pending = new Map();
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (!pending.has(message.id)) return;
    const { resolve, reject, timer } = pending.get(message.id);
    pending.delete(message.id); clearTimeout(timer);
    if (message.error) reject(new Error(JSON.stringify(message.error))); else resolve(message.result);
  };
  function cdp(method, params = {}) {
    const id = ++sequence;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout: ${method}`)); }, 20000);
      pending.set(id, { resolve, reject, timer });
      socket.send(JSON.stringify({ id, method, params }));
    });
  }
  async function evaluate(expression) {
    const result = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  }
  async function until(expression) {
    for (let i = 0; i < 100; i++) { if (await evaluate(expression)) return; await wait(100); }
    throw new Error(`Browser condition timed out: ${expression}`);
  }
  async function selectFile(filename) {
    const { root: documentNode } = await cdp('DOM.getDocument');
    const { nodeId } = await cdp('DOM.querySelector', { nodeId: documentNode.nodeId, selector: '#productImage' });
    await cdp('DOM.setFileInputFiles', { nodeId, files: [filename] });
  }
  await cdp('Page.enable');
  await cdp('Network.enable');
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `window.SALAM_API_PORT=${JSON.stringify(String(port))};localStorage.setItem('salamvision_theme','light');` });
  await cdp('Network.setCookie', { name: 'token', value: token, url: base, path: '/', httpOnly: true, sameSite: 'Lax' });
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  await cdp('Page.navigate', { url: `${frontBase}/admin/produits.html` });
  await until("document.querySelector('#productCategory')?.options.length > 0 && document.querySelector('[data-edit]')");
  await evaluate("document.getElementById('addProductBtn').click()");
  for (const fixture of fixtures) {
    await selectFile(fixture.source);
    await until("!document.getElementById('productImagePreview').hidden && document.getElementById('productImagePreview').naturalWidth > 0");
    check(`${fixture.ext.toUpperCase()} browser selection and preview`, await evaluate(`document.getElementById('productImageFilename').textContent === ${JSON.stringify(path.basename(fixture.source))}`));
  }
  check('Preview retains aspect ratio and rounded corners', await evaluate("getComputedStyle(document.getElementById('productImagePreview')).objectFit === 'contain' && parseFloat(getComputedStyle(document.getElementById('productImagePreview')).borderRadius) > 0"));
  const invalidPath = path.join(profile, 'invalid.gif');
  const oversizedPath = path.join(profile, 'oversized.png');
  await fs.writeFile(invalidPath, 'GIF89a');
  await fs.writeFile(oversizedPath, Buffer.alloc(MAX_IMAGE_SIZE + 1));
  await selectFile(invalidPath);
  check('Browser invalid-format French error', await evaluate("document.getElementById('productImageError').textContent.includes('Format')"));
  await selectFile(oversizedPath);
  check('Browser oversized French error', await evaluate("document.getElementById('productImageError').textContent.includes('5 Mo')"));
  await selectFile(fixtures[0].source);
  await until("!document.getElementById('productImagePreview').hidden && document.getElementById('productImagePreview').naturalWidth > 0");
  await evaluate(`document.getElementById('productName').value=${JSON.stringify(tag)};
    document.getElementById('productPrice').value='120';document.getElementById('productStock').value='5';
    document.getElementById('productShortDesc').value='Produit de test pour vérifier une image importée.';
    document.getElementById('productDesc').value='Description de test du produit avec une image téléversée par un administrateur.';`);
  await fs.writeFile(path.join(profile, 'image-picker-preview.png'), Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  await evaluate("document.getElementById('productForm').requestSubmit()");
  await until("!document.getElementById('productModal').classList.contains('is-open')");
  const [[product]] = await pool.query('SELECT * FROM products WHERE name=?', [tag]);
  assert.ok(product);
  uploadedPaths.add(product.image_url);
  check('Browser creation saves uploaded path in MySQL', product.image_url.startsWith('/images/products/uploads/'));
  await until(`document.querySelector('[data-edit="${product.id}"]')?.closest('tr').querySelector('img').naturalWidth > 0`);
  check('New image appears in admin table', true);
  await evaluate(`document.querySelector('[data-edit="${product.id}"]').click()`);
  await until("document.getElementById('productImagePreview').naturalWidth > 0");
  await evaluate("document.getElementById('productPrice').value='125';document.getElementById('productForm').requestSubmit()");
  await until("!document.getElementById('productModal').classList.contains('is-open')");
  const [[unchanged]] = await pool.query('SELECT image_url,price FROM products WHERE id=?', [product.id]);
  check('Edit without selection preserves exact database image path', unchanged.image_url === product.image_url && Number(unchanged.price) === 125);
  await until(`document.querySelector('[data-edit="${product.id}"]') !== null`);
  await evaluate(`document.querySelector('[data-edit="${product.id}"]').click()`);
  await selectFile(fixtures[2].source);
  await until("document.getElementById('productImagePreview').src.startsWith('blob:') && document.getElementById('productImagePreview').naturalWidth > 0");
  await evaluate("document.getElementById('productForm').requestSubmit()");
  await until("!document.getElementById('productModal').classList.contains('is-open')");
  const [[replaced]] = await pool.query('SELECT image_url FROM products WHERE id=?', [product.id]);
  uploadedPaths.add(replaced.image_url);
  check('Edit replacement saves new WEBP path', replaced.image_url !== product.image_url && replaced.image_url.endsWith('.webp'));
  await cdp('Page.navigate', { url: `${frontBase}/pages/produits.html?recherche=${encodeURIComponent(tag)}` });
  await until(`Array.from(document.images).some(img => img.src.includes(${JSON.stringify(path.basename(replaced.image_url))}) && img.naturalWidth > 0)`);
  check('Uploaded image renders on storefront product card', true);
  await cdp('Page.navigate', { url: `${frontBase}/pages/produit.html?id=${product.id}` });
  await until(`Array.from(document.images).some(img => img.src.includes(${JSON.stringify(path.basename(replaced.image_url))}) && img.naturalWidth > 0)`);
  check('Uploaded image renders on product detail page', true);
  console.log(JSON.stringify({ passed: checks.length, screenshot: path.join(profile, 'image-picker-preview.png') }));
} finally {
  if (socket) socket.close();
  if (browser) browser.kill();
  // Collect any upload committed by the UI even if an assertion failed afterwards.
  const [testProducts] = await pool.query('SELECT id,image_url FROM products WHERE name=?', [tag]);
  for (const product of testProducts) {
    if (product.image_url?.startsWith('/images/products/uploads/')) uploadedPaths.add(product.image_url);
    await pool.query('DELETE FROM products WHERE id=? AND name=?', [product.id, tag]);
  }
  if (adminId) {
    await pool.query('DELETE FROM audit_logs WHERE admin_id=?', [adminId]);
    await pool.query('DELETE FROM users WHERE id=? AND name=?', [adminId, tag]);
  }
  for (const url of uploadedPaths) {
    assert.match(path.basename(url), /^[a-f0-9-]+\.(png|jpg|webp)$/);
    await fs.unlink(path.join(IMAGE_DIRECTORY, path.basename(url))).catch(error => { if (error.code !== 'ENOENT') throw error; });
  }
  for (const server of [backend, frontend]) if (server) { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
  await pool.end();
}
