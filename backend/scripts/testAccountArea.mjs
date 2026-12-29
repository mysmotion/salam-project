// Executes the real account module with DOM/API fixtures; not visual browser QA.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { escapeHtml } from '../../frontend/assets/js/utils/escapeHtml.js';
import { paymentLabel } from '../../frontend/assets/js/utils/paymentStatus.js';

const source = fs.readFileSync(new URL('../../frontend/assets/js/pages/accountArea.js', import.meta.url), 'utf8').replace(/^import .*;\r?\n/gm, '');
const tick = () => new Promise(resolve => setImmediate(resolve));
function node() {
  return { hidden: false, disabled: false, textContent: '', innerHTML: '', dataset: {}, attributes: {}, handlers: {},
    addEventListener(name, handler) { this.handlers[name] = handler; },
    setAttribute(name, value) { this.attributes[name] = value; },
    getAttribute(name) { return this.attributes[name]; },
    removeAttribute(name) { delete this.attributes[name]; },
    focus() {}, scrollIntoView() {} };
}
const nodes = Object.fromEntries(['accountContent', 'accountFeedback', 'accountNavigation', 'accountLogout', 'accountName', 'accountEmail', 'accountInitials'].map(id => [id, node()]));
const root = nodes.accountContent;
const button = node();
const form = node();
form.elements = { fullName: { value: 'Test Customer', focus() {} }, telephone: { value: '0612345678' } };
form.querySelector = () => button;
const retry = node();
root.querySelector = selector => selector === 'form' ? form : selector === '#accountRetry' ? retry : node();
const links = ['profil', 'commandes', 'messages'].map(section => Object.assign(node(), { hash: '#section=' + section }));
nodes.accountNavigation.querySelectorAll = () => links;
const events = {};
let profile = { prenom: 'Test', nom: 'Customer', email: 'test@example.test', telephone: '0612345678' };
let empty = false, failLoad = false, failSave = false, failLogout = false, authenticated = true, redirected;
const calls = [];
const api = {
  async get(path) {
    calls.push(['GET', path]);
    if (path === '/account/session') return { authenticated };
    if (path === '/account/profile') return profile;
    if (failLoad) throw Error('Serveur indisponible');
    if (path === '/account/orders') return empty ? [] : [{ id: 17, order_number: 'SV-TEST', status: 'en_attente', total: 400, created_at: '2026-09-09 10:00:00' }];
    if (path === '/account/orders/17') return { id: 17, order_number: 'SV-TEST', status: 'en_attente', total: 400, shipping_cost: 0, created_at: '2026-09-09', nom: 'Customer', prenom: 'Test', adresse: 'Rue test', code_postal: '20000', ville: 'Casablanca', items: [{ product_name: '<script>unsafe</script>', quantity: 2, unit_price: 200 }] };
    if (path === '/account/messages') return empty ? [] : [{ id: 8, subject: '<img onerror=bad>', is_read: 0, created_at: '2026-09-09' }];
    if (path === '/account/messages/8') return { subject: 'Commande', body: '<script>unsafe</script>', created_at: '2026-09-09' };
    throw Error('Unexpected endpoint: ' + path);
  },
  async put(path, data) {
    calls.push(['PUT', path]);
    if (failSave) throw Error('Téléphone marocain invalide.');
    if (path === '/account/profile') { profile = { ...profile, prenom: 'Updated', nom: 'Customer', telephone: data.telephone }; return profile; }
    assert.equal(path, '/account/messages/8/read');
  },
  async post(path) { calls.push(['POST', path]); assert.equal(path, '/account/logout'); if (failLogout) throw Error('Déconnexion impossible'); }
};
const location = { hash: '', replace(url) { redirected = url; } };
vm.runInNewContext(source, { api, esc: escapeHtml, paymentLabel, document: { getElementById: id => nodes[id] }, window: { addEventListener: (name, handler) => events[name] = handler }, location, URLSearchParams, FormData: class { constructor() { return Object.entries(form.elements).map(([key, value]) => [key, value.value]); } } });
await tick();
assert.equal(nodes.accountInitials.textContent, 'TC');
assert.equal(nodes.accountName.textContent, 'Test Customer');
assert.match(root.innerHTML, /Enregistrer les modifications/);
assert.equal(links[0].attributes['aria-current'], 'page');
assert.equal(root.attributes['aria-busy'], 'false');
await form.handlers.submit({ preventDefault() {} });
assert.equal(nodes.accountName.textContent, 'Updated Customer');
assert.equal(nodes.accountFeedback.dataset.state, 'success');
failSave = true;
await form.handlers.submit({ preventDefault() {} });
assert.match(nodes.accountFeedback.textContent, /Téléphone/);
assert.equal(button.disabled, false);
failSave = false;
form.elements.fullName.value = 'Only';
const count = calls.length;
await form.handlers.submit({ preventDefault() {} });
assert.equal(calls.length, count, 'Invalid name must not submit');
async function section(hash) { location.hash = hash; events.hashchange(); await tick(); }
await section('#section=commandes');
assert.match(root.innerHTML, /SV-TEST/);
assert.match(root.innerHTML, /En attente/);
await section('#section=commandes&id=17');
assert.equal(links[1].attributes['aria-current'], 'page', 'Parent section stays active on detail');
assert.match(root.innerHTML, /&lt;script&gt;/);
await section('#section=messages');
assert.match(root.innerHTML, /Nouveau/);
assert.match(root.innerHTML, /&lt;img/);
await section('#section=messages&id=8');
assert.ok(calls.some(([method, path]) => method === 'PUT' && path === '/account/messages/8/read'));
assert.match(root.innerHTML, /&lt;script&gt;/);
empty = true;
await section('#section=commandes'); assert.match(root.innerHTML, /Aucune commande/);
await section('#section=messages'); assert.match(root.innerHTML, /réception est vide/);
failLoad = true;
await section('#section=messages'); assert.match(root.innerHTML, /Réessayer/);
failLoad = false; retry.onclick(); await tick(); assert.match(root.innerHTML, /réception est vide/);
authenticated = false;
await section('#section=profil'); assert.equal(redirected, 'connexion.html');
authenticated = true; redirected = undefined;
await section('#section=profil');
failLogout = true;
await nodes.accountLogout.handlers.click(); assert.equal(redirected, undefined); assert.equal(nodes.accountLogout.disabled, false);
failLogout = false;
await nodes.accountLogout.handlers.click(); assert.equal(redirected, 'connexion.html');
// Successful logout navigates away; subsequent section loads are suppressed.
const afterLogout = calls.length;
await section('#section=profil'); assert.equal(calls.length, afterLogout);
console.log('PASS account module: real-data bindings, profile save/errors, validation, orders/detail, messages/read state, escaping, active navigation, empty/retry states, logout and guest redirect. DOM/API fixtures; layouts not browser-verified.');
