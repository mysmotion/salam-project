// Runs actual frontend modules with DOM/API fixtures. No provider or browser E2E.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';
import { paymentLabel } from '../../frontend/assets/js/utils/paymentStatus.js';
const read = name => fs.readFileSync(new URL('../../frontend/assets/js/' + name, import.meta.url), 'utf8');
function harness() {
  const nodes = new Map();
  const node = id => {
    if (!nodes.has(id)) nodes.set(id, { hidden: false, disabled: false, textContent: '',
      classList: { add() {}, remove() {} }, scrollIntoView() {}, addEventListener() {} });
    return nodes.get(id);
  };
  let cart = [{ id: 1, slug: 'fixture', quantity: 2, price: 1 }], cleared = 0, calls = [], storage = null, storageFailure = false;
  let responder = async () => order('pending');
  const data = { nom:'Test', prenom:'Client', adresse:'Rue de test', ville:'Rabat', codePostal:'10000', telephone:'0612345678', email:'fixture@example.test' };
  const elements = Object.entries(data).map(([name,value]) => ({ name,value, classList: { add() {}, remove() {} } }));
  for (const field of elements) elements[field.name] = field;
  const form = { elements, querySelector: () => node('submit') };
  const context = vm.createContext({ console, URL, URLSearchParams, Uint8Array, crypto: webcrypto, paymentLabel,
    canonicalDeliveryCity(value) { return ['Casablanca','Agadir','Rabat'].find(city => city.toLowerCase() === String(value).trim().toLowerCase()) || null; },
    computeCityShippingCost(value) { return value === 'Casablanca' ? 0 : value ? 50 : null; },
    sessionStorage: { getItem() { if(storageFailure) throw Error('Stockage indisponible'); return storage; }, setItem(k,v) { if(storageFailure) throw Error('Stockage indisponible'); storage=v; }, removeItem() { storage=null; } },
    document: { getElementById: node, querySelector: () => node('submit'), addEventListener() {} },
    location: { search: '', assign() {} }, setTimeout() { return 1; }, clearTimeout() {},
    FormData: class { get(k) { return elements[k].value; } },
    getCart: () => cart, clearCart() { cleared++; cart=[]; },
    api: { async post(route, payload) { calls.push({route,payload}); return responder(route,payload); } },
  });
  vm.runInContext(read('modules/checkoutAttempt.js').replace(/export /g,''), context);
  vm.runInContext(read('pages/checkout.js').replace(/^import .*;\r?\n/gm,''), context);
  vm.runInContext("settings={delivery_cities:['Agadir','Casablanca','Rabat']}", context);
  return { context, node, form, calls, get cleared() { return cleared; },
    setResponder(fn) { responder=fn; }, failStorage() { storageFailure=true; },
    changeCart() { cart=[{id:2,slug:'new',quantity:1}]; },
    attempt: () => vm.runInContext('beginAttempt(getCart())',context),
    show(o) { context.receipt=o; vm.runInContext('showConfirmation(receipt)',context); },
    submit: () => context.handleSubmit({preventDefault() {},target:form}) };
}
const order = state => ({id:1,payment_method:state==='unpaid'?'livraison':'carte',order_number:'SV-FIXTURE',total:'261.00',payment_status:state,payment_environment:state==='unpaid'?'none':state==='simulated'?'simulation':'sandbox',payment:{checkoutUrl:state==='pending'?'https://checkout.example.test/session':null}});

test('double click sends one request and stores recovery key before request', async () => {
  const h=harness(); let resolve;
  h.setResponder(async (route,payload) => { assert.equal(h.attempt().key,payload.checkoutKey); return new Promise(r=>{resolve=r;}); });
  const first=h.submit(); await h.submit(); assert.equal(h.calls.length,1);
  assert.equal(h.node('checkoutLayout').hidden,false);
  assert.equal(h.cleared,0);
  assert.equal(h.calls[0].payload.paymentMethod,'livraison');
  resolve(order('unpaid')); await first;
  assert.equal(h.cleared,1);
  assert.match(h.node('paymentResultTitle').textContent,/livraison/);
  assert.match(h.node('paymentResultMessage').textContent,/commande/);
  assert.equal('cardNumber' in h.calls[0].payload,false);
  assert.doesNotMatch(JSON.stringify(h.calls[0].payload), /0000 0000|cardCvv|cardExpiry/);
});
test('lost response retries same key; storage failure prevents any submission', async () => {
  const h=harness(); h.setResponder(async()=>{throw Error('Connexion interrompue');});
  await h.submit(); await h.submit(); assert.equal(h.calls[0].payload.checkoutKey,h.calls[1].payload.checkoutKey);
  assert.equal(h.cleared,0); assert.equal(h.node('checkoutServerError').hidden,false);
  const unavailable=harness(); unavailable.failStorage(); await unavailable.submit(); assert.equal(unavailable.calls.length,0);
});
test('only confirmed payment or COD clears matching cart; new cart is preserved', () => {
  for(const status of ['initializing','pending','declined','cancelled','expired','review','legacy_unknown']) {
    const h=harness(); h.attempt(); h.show(order(status)); assert.equal(h.cleared,0,status);
    assert.equal(h.node('paymentSuccessIcon').hidden,true,status);
  }
  for(const status of ['simulated','paid','unpaid']) {
    const h=harness(); h.attempt(); h.show(order(status)); assert.equal(h.cleared,1,status);
    const changed=harness(); changed.attempt(); changed.changeCart(); changed.show(order(status)); assert.equal(changed.cleared,0,status);
  }
});
test('browser success query never confirms an order or submits a new one', async () => {
  const h=harness(); h.context.location.search='?payment=success&paid=true';
  await h.context.init(); assert.equal(h.calls.length,0); assert.equal(h.cleared,0);
  assert.match(h.node('checkoutServerError').textContent,/ne prouve pas un paiement/);
  assert.equal(h.node('submit').disabled,true);
});
test('checkout has no payment selector, card fields, logos or simulated option', () => {
  const html=fs.readFileSync(new URL('../../frontend/pages/checkout.html',import.meta.url),'utf8');
  assert.doesNotMatch(html,/name="paymentMethod"|cardNumber|cardCvv|cardExpiry|Visa|Mastercard|0000 0000/);
  assert.ok(html.includes('Paiement \u00e0 la livraison'));
  assert.ok(html.includes('R\u00e9glez votre commande \u00e0 la r\u00e9ception.'));
});
