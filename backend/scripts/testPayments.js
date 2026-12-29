// Real SQL/HTTP tests in a NEW disposable DB. Never seed/migrate the user's DB.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
require('dotenv').config({ path: path.join(__dirname, '../.env'), quiet: true });
const mysql = require('mysql2/promise');
const { createPaymentService } = require('../src/payments/service');
const { minor, finalPrice } = require('../src/payments/money');

test('COD only: isolated SQL + HTTP', async t => {
  const database = `salam_payments_test_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  assert.match(database, /^salam_payments_test_\d+_[a-f0-9]{6}$/);
  const connection = await mysql.createConnection({ host: process.env.DB_HOST, port: Number(process.env.DB_PORT), user: process.env.DB_USER, password: process.env.DB_PASSWORD });
  let pool, server;
  const completed = [];
  async function check(name, fn) { await t.test(name, fn); completed.push(name); }
  try {
    await connection.query('CREATE DATABASE ?? CHARACTER SET utf8mb4', [database]);
    process.env.DB_NAME = database;
    process.env.NODE_ENV = 'test';
    process.env.JWT_SECRET = crypto.randomBytes(48).toString('hex');
    ({ pool } = require('../src/config/db'));
    let schema = fs.readFileSync(path.join(__dirname, '../../database/schema.sql'), 'utf8').replace(/^--.*$/gm, '')
      .replace(/CREATE DATABASE IF NOT EXISTS salam_vision[\s\S]*?;/, '').replace(/USE salam_vision;/, '');
    for (const sql of schema.split(';').map(s=>s.trim()).filter(Boolean)) await pool.query(sql);
    await require('./migratePayments')(pool);
    await require('./migratePayments')(pool);
    await pool.query("INSERT INTO categories (slug,label) VALUES ('fixture','Fixture category')");
    await pool.query("INSERT INTO brands (slug,name) VALUES ('fixture','Fixture brand')");
    await pool.query("INSERT INTO products (slug,name,category_id,brand_id,price,discount_percent,stock,description,specifications) VALUES ('fixture','Fixture product',1,1,123.45,10,1000,'Only disposable test data','{}')");
    await pool.query('INSERT INTO settings (id) VALUES (1)');
    const bcrypt = require('bcryptjs');
    const password = await bcrypt.hash('fixture-password-123', 12);
    await pool.query("INSERT INTO users (name,email,password,role) VALUES ('Test admin','admin@example.test',?,'admin')", [password]);
    await pool.query("INSERT INTO customers (nom,prenom,email,telephone,adresse,ville,code_postal,password_hash,account_created_at) VALUES ('Test','Client','client@example.test','0612345678','Rue fixture','Casablanca','20000',?,NOW())", [password]);
    const app = require('../src/app');
    const service = app.locals.payments;
    server = app.listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    const base = `http://127.0.0.1:${server.address().port}/api`;
    async function request(route, method='GET', data, headers={}, expected=200) {
      const response = await fetch(base+route, { method, headers: { 'content-type':'application/json', ...headers }, ...(data === undefined ? {} : { body: Buffer.isBuffer(data) ? data : JSON.stringify(data) }) });
      const body = await response.json();
      assert.equal(response.status, expected, `${route}: ${JSON.stringify(body)}`);
      return { data: body.data, headers: response.headers };
    }
    const key = () => crypto.randomBytes(32).toString('hex');
    const body = (method='livraison') => ({ checkoutKey:key(), paymentMethod:method,
      customer:{nom:'Fixture',prenom:'Guest',email:`${key()}@example.test`,telephone:'0612345678',adresse:'Rue du test 123',ville:'Casablanca',codePostal:'20000'},
      items:[{id:1,quantity:2,price:0}] });
    const stock = async () => Number((await pool.query('SELECT stock FROM products WHERE id=1'))[0][0].stock);
    const payment = async order => (await pool.query('SELECT * FROM checkout_payments WHERE order_id=?',[order.id]))[0][0];

    await check('COD available; cards rejected without writes; no webhook endpoint', async () => {
      const available=(await request('/payments/availability')).data;
      assert.equal(available.cardAvailable,false); assert.equal(available.mode,'livraison');
      const before=await stock();
      await request('/orders','POST',body('carte'),{},422);
      await assert.rejects(service.create(body('carte')), {statusCode:422});
      assert.equal(await stock(),before);
      assert.equal((await pool.query('SELECT COUNT(*) AS n FROM orders'))[0][0].n,0);
      await request('/payments/webhook','POST',{}, {},404);
    });
    await check('COD checkout computes trusted prices and consumes stock exactly once', async () => {
      const b=body(), before=await stock();
      const orders=await Promise.all([service.create(b),service.create(b),service.create(b)]);
      const o=orders[0]; assert.ok(orders.every(x=>x.id===o.id));
      assert.equal(o.payment_status,'unpaid'); assert.equal(o.payment_environment,'none');
      assert.equal(o.shipping_cost,'0.00'); assert.equal(o.total,'222.00'); assert.equal(await stock(),before-2);
      const pay=await payment(o); assert.equal(pay.provider,'cod');
      assert.equal(pay.session_id,null); assert.equal(pay.checkout_url,null); assert.equal(pay.expires_at,null);
      assert.equal(pay.stock_state,'consumed'); assert.equal(pay.status,'unpaid');
      assert.equal((await request('/payments/status','POST',{checkoutKey:b.checkoutKey})).data.id,o.id);
      await request('/orders','POST',{...b,items:[{id:1,quantity:3}]},{},409);
    });
    await check('city delivery policy is canonical, trusted and stored for guests', async () => {
      const casablanca = body();
      casablanca.customer.ville = '  cAsA  ';
      casablanca.shippingCost = 9999;
      casablanca.total = 1;
      const casaOrder = (await request('/orders','POST',casablanca,{},201)).data;
      assert.equal(casaOrder.ville, 'Casablanca');
      assert.equal(casaOrder.shipping_cost, '0.00');
      assert.equal(casaOrder.total, '222.00');
      const [[storedCasa]] = await pool.query('SELECT shipping_cost,total,shipping_address FROM orders WHERE id=?',[casaOrder.id]);
      assert.equal(storedCasa.shipping_cost, '0.00');
      assert.equal(storedCasa.total, '222.00');
      const casaAddress = typeof storedCasa.shipping_address === 'string' ? JSON.parse(storedCasa.shipping_address) : storedCasa.shipping_address;
      assert.equal(casaAddress.ville, 'Casablanca');

      const agadir = body();
      agadir.customer.ville = 'Agadir';
      agadir.shippingCost = 0;
      const agadirOrder = (await request('/orders','POST',agadir,{},201)).data;
      assert.equal(agadirOrder.shipping_cost, '50.00');
      assert.equal(agadirOrder.total, '272.00');

      const invalid = body(); invalid.customer.ville = 'Ville inventée';
      await request('/orders','POST',invalid,{},422);
      const missing = body(); delete missing.customer.ville;
      await request('/orders','POST',missing,{},422);
    });
    await check('card data rejected, stock/quantity validated, failure rolls back customer', async () => {
      const before=await stock(); const b=body();
      await request('/orders','POST',{...b,cardCvv:'forbidden-fixture'},{},422);
      assert.equal(minor('123.45'),12345); assert.equal(finalPrice({price:'123.45',discount_percent:10}),11100);
      b.items=[{id:1,quantity:99},{id:1,quantity:1}];
      await request('/orders','POST',b,{},422);
      await pool.query('UPDATE products SET stock=1 WHERE id=1');
      await request('/orders','POST',body(),{},422);
      await pool.query('UPDATE products SET stock=? WHERE id=1',[before]);
      assert.equal((await pool.query('SELECT id FROM customers WHERE email=?',[b.customer.email]))[0].length,0);
    });
    await check('customer history and admin management retain COD method', async () => {
      const customerCookie=(await request('/account/login','POST',{email:'client@example.test',password:'fixture-password-123'})).headers.get('set-cookie').split(';')[0];
      const adminCookie=(await request('/auth/login','POST',{email:'admin@example.test',password:'fixture-password-123'})).headers.get('set-cookie').split(';')[0];
      const b=body(); b.customer.ville = 'dar el beida';
      const o=(await request('/orders','POST',b,{Cookie:customerCookie},201)).data;
      assert.equal(o.customer_id,1); assert.equal(o.payment_status,'unpaid');
      assert.equal(o.ville,'Casablanca'); assert.equal(o.shipping_cost,'0.00'); assert.equal(o.total,'222.00');
      await request('/payments/status','POST',{checkoutKey:b.checkoutKey},{},404);
      const history=(await request('/account/orders','GET',undefined,{Cookie:customerCookie})).data;
      assert.equal(history.find(x=>x.id===o.id).payment_status,'unpaid');
      assert.equal((await request('/account/orders/'+o.id,'GET',undefined,{Cookie:customerCookie})).data.payment_environment,'none');
      assert.equal((await request('/orders/'+o.id,'GET',undefined,{Cookie:adminCookie})).data.payment_status,'unpaid');
      for(const status of ['confirmee','expediee','livree','annulee']) await request('/orders/'+o.id+'/status','PUT',{status},{Cookie:adminCookie});
      assert.equal((await request('/orders/'+o.id,'GET',undefined,{Cookie:adminCookie})).data.payment_method,'livraison');
      await request('/orders/'+o.id,'DELETE',undefined,{Cookie:adminCookie});
    });
    await check('cash on delivery remains unpaid, idempotent, and has no session', async () => {
      const b=body('livraison'); const before=await stock();
      const o=(await request('/orders','POST',b,{},201)).data;
      assert.equal(o.payment_status,'unpaid'); assert.equal(o.payment_environment,'none');
      assert.equal(o.payment.checkoutUrl,null); assert.equal(await stock(),before-2);
      assert.equal((await request('/orders','POST',b,{},201)).data.id,o.id); assert.equal(await stock(),before-2);
      const legacy=body('livraison'); delete legacy.checkoutKey;
      assert.equal((await request('/orders','POST',legacy,{},201)).data.payment_status,'unpaid');
    });
    await check('historical card information survives migration and stays readable', async () => {
      const b=body(); const o=await service.create(b);
      // Historical fixture only; the public checkout cannot create a card order.
      await pool.query("UPDATE orders SET payment_method='carte', payment_status='simulated', payment_environment='simulation' WHERE id=?",[o.id]);
      await pool.query("UPDATE checkout_payments SET status='simulated', environment='simulation', provider='pfa-simulation' WHERE order_id=?",[o.id]);
      await require('./migratePayments')(pool);
      const old=await service.status(b.checkoutKey);
      assert.equal(old.payment_method,'carte'); assert.equal(old.payment_status,'simulated'); assert.equal(old.payment_environment,'simulation');
    });
    await check('existing customer-account and admin-deletion regressions on isolated database', async () => {
      for(const script of ['testCustomerAccounts.js','testAdminDeletes.js']) {
        const output=execFileSync(process.execPath,[path.join(__dirname,script)],{cwd:path.join(__dirname,'..'),env:{...process.env,DB_NAME:database},encoding:'utf8',timeout:60000});
        assert.match(output,/PASS/); console.log(output.split('\n').filter(line=>/PASS/.test(line)).join('\n'));
      }
    });
  } finally {
    if(server) await new Promise(resolve=>server.close(resolve));
    if(pool) await pool.end();
    // Only the generated, strictly validated disposable DB may be dropped.
    assert.match(database,/^salam_payments_test_\d+_[a-f0-9]{6}$/);
    await connection.query('DROP DATABASE IF EXISTS ??',[database]);
    await connection.end();
  }
});
