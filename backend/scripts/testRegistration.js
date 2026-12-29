// Real configured MySQL and live backend; removes only this test's customer.
require('dotenv').config();
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const { pool } = require('../src/config/db');
const email = 'registration-fix-' + Date.now() + '@example.test';
const password = 'Registration-Test-123!';
const base = process.env.REGISTRATION_API || 'http://localhost:5050/api';
const input = { fullName: 'Registration Test', email, password, confirmPassword: password, telephone: '06 12 34 56 78' };
async function request(route, data, expected, message, cookie, origin = 'http://localhost:4173', api = base) {
  const r = await fetch(api + route, { method: data ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Origin: origin, ...(cookie ? { Cookie: cookie } : {}) }, ...(data ? { body: JSON.stringify(data) } : {}) });
  const b = await r.json();
  assert.equal(r.status, expected, JSON.stringify(b));
  if (message) assert.match(b.message, message);
  assert.equal(r.headers.get('access-control-allow-origin'), origin);
  console.log('PASS', route, expected, message ? b.message : '');
  return { body: b, cookie: r.headers.get('set-cookie') };
}
(async () => {
  await request('/account/register', { ...input, email: 'bad' }, 422, /email valide/);
  await request('/account/register', { ...input, fullName: '' }, 422, /prénom.*nom/);
  await request('/account/register', { ...input, email: '' }, 422, /obligatoire/);
  await request('/account/register', { ...input, password: undefined }, 422, /obligatoire/);
  await request('/account/register', { ...input, password: 'short', confirmPassword: 'short' }, 422, /12/);
  await request('/account/register', { ...input, confirmPassword: 'wrong' }, 422, /ne correspondent pas/);
  const created = await request('/account/register', input, 201);
  assert.equal(created.cookie, null, 'Registration deliberately redirects to login, without session');
  const [[row]] = await pool.query('SELECT id, password_hash, telephone FROM customers WHERE email = ?', [email]);
  assert.ok(row); assert.notEqual(row.password_hash, password); assert.ok(await bcrypt.compare(password, row.password_hash));
  assert.equal(row.telephone, '0612345678'); console.log('PASS MySQL insert, normalized phone and bcrypt hash');
  await request('/account/register', { ...input, email: email.toUpperCase() }, 409, /déjà utilisée/);
  const login = await request('/account/login', { email, password }, 200);
  assert.match(login.cookie, /HttpOnly/i); assert.match(login.cookie, /SameSite=Lax/i);
  const cookie = login.cookie.split(';')[0];
  assert.equal((await request('/account/session', null, 200, null, cookie)).body.data.authenticated, true);
  await request('/account/logout', {}, 200, null, cookie);
  await request('/account/profile', null, 401, /Session client invalide/, cookie);
  if (process.env.REGISTRATION_LAN) {
    const host = process.env.REGISTRATION_LAN;
    const login = await request('/account/login', { email, password }, 200, null, null, 'http://' + host + ':4173', 'http://' + host + ':5050/api');
    await request('/account/logout', {}, 200, null, login.cookie.split(';')[0], 'http://' + host + ':4173', 'http://' + host + ':5050/api');
  }
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => {
  await pool.query('DELETE FROM customers WHERE email = ?', [email]); await pool.end();
});
