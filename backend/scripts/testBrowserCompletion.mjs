import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
require('dotenv').config();
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');

const frontend = process.env.FRONTEND_URL || 'http://127.0.0.1:4173';
const chromePort = process.env.SALAM_CHROME_PORT || '9223';
const stamp = Date.now();
const customerEmail = `browser-customer-${stamp}@example.test`;
const adminEmail = `browser-admin-${stamp}@example.test`;
const password = 'Browser-Test-123!';
const screenshots = path.resolve('../docs/screenshots');
const db = await mysql.createConnection({ host: process.env.DB_HOST, port: Number(process.env.DB_PORT), user: process.env.DB_USER,
  password: process.env.DB_PASSWORD, database: process.env.DB_NAME });
let adminId, customerId, orderId, socket;
const checks = [];
const failures = [];
let commandId = 0;
const pending = new Map();
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
function check(name, value, details = '') {
  if (!value) throw new Error(`${name}: ${details || 'failed'}`);
  checks.push({ name, passed: true, details });
}
async function connect() {
  const targets = await fetch(`http://127.0.0.1:${chromePort}/json`).then(response => response.json());
  const target = targets.find(entry => entry.type === 'page');
  if (!target) throw new Error('No Chrome CDP page is available.');
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const request = pending.get(message.id); pending.delete(message.id);
      return message.error ? request.reject(new Error(message.error.message)) : request.resolve(message.result);
    }
    if (message.method === 'Runtime.exceptionThrown') failures.push(`exception: ${message.params.exceptionDetails.text}`);
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
      failures.push(`console: ${message.params.args.map(arg => arg.value || arg.description || '').join(' ')}`);
    }
    if (message.method === 'Network.responseReceived' && message.params.response.status >= 400) {
      failures.push(`http ${message.params.response.status}: ${message.params.response.url}`);
    }
  };
}
function send(method, params = {}) {
  const id = ++commandId;
  socket.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}
async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
}
async function navigate(pathname) {
  await send('Page.navigate', { url: new URL(pathname, frontend).href });
  await waitFor(`document.readyState === 'complete'`, `Page did not load: ${pathname}`);
  await delay(300);
}
async function waitFor(expression, message) {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try { if (await evaluate(expression)) return; } catch {}
    await delay(125);
  }
  throw new Error(message);
}
async function shot(name) {
  const image = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  await fs.writeFile(path.join(screenshots, name), Buffer.from(image.data, 'base64'));
}

try {
  const [[product]] = await db.query('SELECT id, slug, stock FROM products WHERE stock >= 1 ORDER BY id LIMIT 1');
  const [adminResult] = await db.query("INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, 'admin')",
    ['Browser Audit Admin', adminEmail, await bcrypt.hash(password, 12)]);
  adminId = adminResult.insertId;
  await connect();
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  await send('Network.setCacheDisabled', { cacheDisabled: true });
  await send('Network.clearBrowserCookies');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, screenWidth: 1440, screenHeight: 1000, deviceScaleFactor: 1, mobile: false });

  await navigate('/index.html');
  await waitFor(`document.querySelector('.customer-nav nav')?.children.length === 2`, 'Guest account menu did not settle.');
  const guestMenu = await evaluate(`(() => { const d=document.querySelector('.customer-nav'); d.open=true;
    return [...d.querySelectorAll('nav a')].map(a=>({text:a.textContent.trim(),path:new URL(a.href).pathname})); })()`);
  check('Guest navbar account menu', guestMenu.map(item => item.text).join('|') === 'Se connecter|Créer un compte'
    && guestMenu.every(item => item.path.endsWith('.html')), JSON.stringify(guestMenu));

  await navigate('/pages/inscription.html');
  await waitFor(`Boolean(document.querySelector('#accountContent form'))`, 'Registration form missing.');
  await evaluate(`(() => { const f=document.querySelector('#accountContent form');
    Object.assign(f.elements.fullName,{value:'Browser Customer'}); Object.assign(f.elements.email,{value:${JSON.stringify(customerEmail)}});
    Object.assign(f.elements.password,{value:${JSON.stringify(password)}}); Object.assign(f.elements.confirmPassword,{value:${JSON.stringify(password)}});
    Object.assign(f.elements.telephone,{value:'0612345678'}); f.requestSubmit(); return true; })()`);
  await waitFor(`location.pathname.endsWith('/connexion.html')`, 'Registration did not redirect to login.');
  check('Customer registration UI', new URL(await evaluate('location.href')).searchParams.get('created') === '1');

  await waitFor(`Boolean(document.querySelector('#accountContent form'))`, 'Login form missing.');
  await evaluate(`(() => { const f=document.querySelector('#accountContent form'); f.elements.email.value=${JSON.stringify(customerEmail)};
    f.elements.password.value=${JSON.stringify(password)}; f.requestSubmit(); return true; })()`);
  await waitFor(`location.pathname.endsWith('/compte.html') && !document.getElementById('accountContent')?.hidden`, 'Customer login/profile did not settle.');
  const profile = await evaluate(`({heading:document.querySelector('#accountContent h2')?.textContent.trim(), email:document.querySelector('#accountContent p')?.textContent.trim()})`);
  check('Customer login and profile UI', profile.heading === 'Mon profil' && profile.email === customerEmail, JSON.stringify(profile));
  const customerCookies = await send('Network.getAllCookies');
  check('Customer HttpOnly cookie', customerCookies.cookies.some(cookie => cookie.name === 'customer_token' && cookie.httpOnly && cookie.sameSite === 'Lax'));
  await navigate('/index.html');
  await waitFor(`document.querySelector('.customer-nav nav')?.children.length === 4`, 'Authenticated account menu did not settle.');
  const memberMenu = await evaluate(`(() => { const d=document.querySelector('.customer-nav'); d.open=true; return d.querySelector('nav').innerText; })()`);
  check('Authenticated navbar account menu', ['Mon compte','Mes commandes','Mes messages','Déconnexion'].every(label => memberMenu.includes(label)), memberMenu);

  await navigate(`/pages/produit.html?id=${product.id}`);
  await waitFor(`Boolean(document.querySelector('[data-add-to-cart]'))`, 'Product did not load.');
  await evaluate(`document.querySelector('[data-add-to-cart]').click()`);
  await navigate('/pages/panier.html');
  await waitFor(`document.querySelectorAll('.cart-item').length === 1`, 'Cart did not contain product.');
  await navigate('/pages/checkout.html');
  await waitFor(`!document.getElementById('checkoutLayout').hidden && document.querySelectorAll('.checkout-summary-item').length === 1`, 'Checkout did not settle.');
  await evaluate(`(() => { const f=document.getElementById('checkoutForm');
    f.elements.adresse.value='123 Rue du navigateur'; f.elements.ville.value='Casablanca'; f.elements.codePostal.value='20000';
    f.requestSubmit(); return true; })()`);
  await waitFor(`!document.getElementById('orderConfirmation').hidden`, 'Order confirmation did not render.');
  const confirmation = await evaluate(`({number:document.getElementById('confirmationOrderNumber').textContent.trim(), total:document.getElementById('confirmationOrderTotal').textContent.trim()})`);
  check('Complete browser purchase flow', /^SV-/.test(confirmation.number) && confirmation.total.includes('DH'), JSON.stringify(confirmation));
  const [orderRows] = await db.query('SELECT id, customer_id FROM orders WHERE order_number = ?', [confirmation.number]);
  orderId = orderRows[0]?.id;
  customerId = orderRows[0]?.customer_id;
  check('Browser order persisted', Boolean(orderId && customerId));
  await shot('checkout-confirmation.png');

  await navigate('/pages/compte.html#section=commandes');
  await waitFor(`document.querySelector('#accountContent a[href*="id="]')`, 'Order history did not render browser order.');
  check('Customer order history UI', (await evaluate(`document.getElementById('accountContent').innerText`)).includes(confirmation.number));
  await shot('customer-account.png');
  await evaluate(`document.getElementById('accountLogout').click()`);
  await waitFor(`location.pathname.endsWith('/connexion.html')`, 'Customer logout did not redirect.');

  await navigate('/admin/login.html');
  await evaluate(`(() => { const f=document.getElementById('loginForm'); f.elements.email.value=${JSON.stringify(adminEmail)};
    f.elements.password.value=${JSON.stringify(password)}; f.requestSubmit(); return true; })()`);
  await waitFor(`location.pathname.endsWith('/admin/index.html') && document.getElementById('statProducts')?.textContent.trim() === '90'`, 'Admin login/dashboard did not settle.');
  check('Admin login UI', true);

  await navigate('/admin/commandes.html');
  await waitFor(`!document.querySelector('[data-admin-loading]')`, 'Orders admin did not settle.');
  await evaluate(`(() => { const s=document.getElementById('orderSearch'); s.value=${JSON.stringify(confirmation.number)}; s.dispatchEvent(new Event('input',{bubbles:true})); return true; })()`);
  await waitFor(`document.getElementById('ordersTableBody').innerText.includes(${JSON.stringify(confirmation.number)})`, 'Admin could not find browser order.');
  check('Admin sees browser order', true);

  await navigate('/admin/clients.html');
  await waitFor(`!document.querySelector('[data-admin-loading]')`, 'Clients admin did not settle.');
  await evaluate(`(() => { const s=document.getElementById('customerSearch'); s.value=${JSON.stringify(customerEmail)}; s.dispatchEvent(new Event('input',{bubbles:true})); return true; })()`);
  const customerHref = await evaluate(`document.querySelector('#customersTableBody a')?.getAttribute('href')`);
  check('Admin client search UI', customerHref?.includes(`id=${customerId}`), customerHref);
  await navigate(`/admin/customer-detail.html?id=${customerId}`);
  await waitFor(`document.getElementById('profileContact')?.textContent.includes(${JSON.stringify(customerEmail)})`, 'Client detail did not settle.');
  await evaluate(`(() => { document.getElementById('editCustomerBtn').click(); document.getElementById('editPrenom').value='BrowserEdited';
    document.getElementById('editTelephone').value='0612345678'; document.getElementById('editVille').value='Casablanca';
    document.getElementById('editAdresse').value='123 Rue du navigateur'; document.getElementById('editCodePostal').value='20000';
    document.getElementById('editCustomerForm').requestSubmit(); return true; })()`);
  await waitFor(`document.getElementById('profileName').textContent.includes('BrowserEdited')`, 'Client edit form did not persist.');
  check('Admin client edit UI', true);
  await shot('admin-client.png');

  await navigate('/admin/parametres.html');
  await waitFor(`document.getElementById('siteName')?.value.length > 1`, 'Settings form did not settle.');
  const settingsBefore = await evaluate(`Object.fromEntries(new FormData(document.getElementById('settingsForm'))) `);
  await evaluate(`document.getElementById('settingsForm').requestSubmit()`);
  await waitFor(`!document.getElementById('settingsFeedback').hidden`, 'Settings form did not report success.');
  const settingsAfter = await evaluate(`Object.fromEntries(new FormData(document.getElementById('settingsForm'))) `);
  check('Admin settings form UI', JSON.stringify(settingsBefore) === JSON.stringify(settingsAfter)
    && (await evaluate(`document.getElementById('settingsFeedback').textContent`)).includes('succès'));
  await shot('admin-settings.png');

  await evaluate(`document.getElementById('logoutBtn').click()`);
  await waitFor(`location.pathname.endsWith('/admin/login.html')`, 'Admin logout did not redirect.');
  const [[versionAfter]] = await db.query('SELECT session_version FROM users WHERE id = ?', [adminId]);
  check('Admin logout revokes JWT', Number(versionAfter.session_version) === 1);
  check('Browser console/network', failures.length === 0, JSON.stringify(failures));
  await fs.writeFile(path.resolve('../docs/browser-completion-results.json'), JSON.stringify({ frontend, checked: checks.length, checks, failures }, null, 2) + '\n');
  console.log(`PASS: ${checks.length} browser completion checks; customer purchase/account, admin visibility/client/settings, logout revocation, zero console/network failures.`);
} finally {
  try {
    if (orderId) {
      const [items] = await db.query('SELECT product_id, quantity FROM order_items WHERE order_id = ?', [orderId]);
      for (const item of items) await db.query('UPDATE products SET stock = stock + ? WHERE id = ?', [item.quantity, item.product_id]);
      await db.query('DELETE FROM orders WHERE id = ?', [orderId]);
    }
    await db.query('DELETE FROM customers WHERE email = ?', [customerEmail]);
    if (adminId) {
      await db.query('DELETE FROM audit_logs WHERE admin_id = ?', [adminId]);
      await db.query('DELETE FROM users WHERE id = ?', [adminId]);
    }
  } finally {
    socket?.close();
    await db.end();
  }
}
