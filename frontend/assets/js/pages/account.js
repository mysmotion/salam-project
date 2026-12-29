import api from '../services/api.js';
import { escapeHtml as esc } from '../utils/escapeHtml.js';

const root = document.getElementById('accountContent');
const feedback = document.getElementById('accountFeedback');
const mode = document.body.dataset.accountPage;
const money = value => Number(value).toLocaleString('fr-MA', { style: 'currency', currency: 'MAD' });
const date = value => new Date(value.replace(' ', 'T')).toLocaleString('fr-FR');
const status = value => ({ en_attente: 'En attente', confirmee: 'Confirmée', expediee: 'Expédiée', livree: 'Livrée', annulee: 'Annulée' }[value] || value);
const field = (name, label, type = 'text', value = '', extra = '') => `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`;
function showFeedback(message, kind = 'error') {
  feedback.dataset.state = kind;
  feedback.textContent = message;
  feedback.scrollIntoView({ block: 'nearest', behavior: 'instant' });
}
function error(e) {
  if (mode === 'compte' && e.status === 401) location.replace('connexion.html');
  else showFeedback(e.message);
}
function bindForm(endpoint, method, onSuccess) {
  const form = root.querySelector('form');
  let submitting = false;
  form.addEventListener('invalid', event => {
    feedback.dataset.state = 'error';
    event.preventDefault();
    const input = event.target;
    const label = input.closest('label')?.firstChild?.textContent.trim() || 'Ce champ';
    feedback.textContent = input.validity.valueMissing ? label + ' : ce champ est obligatoire.'
      : input.validity.typeMismatch ? 'Indiquez une adresse email valide.'
      : input.validity.tooShort ? 'Le mot de passe doit contenir au moins 12 caractères.'
      : input.validationMessage;
    feedback.scrollIntoView({ block: 'nearest' });
  }, true);
  form.onsubmit = async e => {
    e.preventDefault();
    if (submitting) return;
    feedback.dataset.state = 'error';
    feedback.textContent = '';
    if (mode === 'inscription') {
      if (form.elements.password.value !== form.elements.confirmPassword.value) {
        feedback.textContent = 'Les mots de passe ne correspondent pas.';
        form.elements.confirmPassword.focus();
        return;
      }
      if (new TextEncoder().encode(form.elements.password.value).length > 72) {
        feedback.textContent = 'Le mot de passe ne doit pas dépasser 72 octets (certains caractères comptent pour plusieurs octets).';
        return;
      }
    }
    submitting = true;
    const button = e.target.querySelector('button'); button.disabled = true;
    try { const data = await api[method](endpoint, Object.fromEntries(new FormData(e.target))); await onSuccess(data); }
    catch (err) { error(err); }
    finally { button.disabled = false; submitting = false; }
  };
}
async function renderAccount() {
  feedback.textContent = '';
  const session = await api.get('/account/session');
  if (!session.authenticated) {
    location.replace('connexion.html');
    return;
  }
  const profile = await api.get('/account/profile');
  document.getElementById('accountNavigation').hidden = false;
  const params = new URLSearchParams(location.hash.slice(1));
  const section = params.get('section') || 'profil';
  const id = params.get('id');
  document.querySelectorAll('.account-tabs a').forEach(a => a.setAttribute('aria-current', a.hash === `#section=${section}` ? 'page' : 'false'));
  if (section === 'commandes') {
    if (id) {
      const order = await api.get(`/account/orders/${encodeURIComponent(id)}`);
      root.innerHTML = `<a href="#section=commandes">← Mes commandes</a><h2>${esc(order.order_number)}</h2><p>${esc(status(order.status))} · ${esc(date(order.created_at))}</p>
        ${order.items.map(item => `<div class="account-row"><strong>${esc(item.product_name)} × ${item.quantity}</strong><span>${money(item.unit_price * item.quantity)}</span></div>`).join('')}
        <div class="account-row"><span>Livraison</span><strong>${money(order.shipping_cost)}</strong></div><div class="account-row"><span>Total</span><strong>${money(order.total)}</strong></div>
        <h3>Adresse de livraison</h3><p>${esc(order.prenom)} ${esc(order.nom)}<br>${esc(order.adresse)}<br>${esc(order.code_postal)} ${esc(order.ville)}</p>`;
    } else {
      const orders = await api.get('/account/orders');
      root.innerHTML = `<h2>Mes commandes</h2>${orders.length ? orders.map(o => `<a class="account-row" href="#section=commandes&id=${o.id}"><div><strong>${esc(o.order_number)}</strong><span>${esc(date(o.created_at))} · ${esc(status(o.status))}</span></div><strong>${money(o.total)}</strong></a>`).join('') : '<p>Aucune commande pour le moment. <a href="produits.html">Découvrir les produits</a></p>'}`;
    }
  } else if (section === 'messages') {
    if (id) {
      const message = await api.get(`/account/messages/${encodeURIComponent(id)}`);
      await api.put(`/account/messages/${encodeURIComponent(id)}/read`, {});
      root.innerHTML = `<a href="#section=messages">← Mes messages</a><h2>${esc(message.subject)}</h2><p>Salam Vision · ${esc(date(message.created_at))} · Lu</p><div class="account-body">${esc(message.body)}</div>`;
    } else {
      const messages = await api.get('/account/messages');
      root.innerHTML = `<h2>Mes messages</h2><p>Votre boîte de réception interne Salam Vision.</p>${messages.length ? messages.map(m => `<a class="account-row" href="#section=messages&id=${m.id}"><strong>${esc(m.subject)}<span>${esc(date(m.created_at))}</span></strong><span>${m.is_read ? 'Lu' : 'Nouveau'}</span></a>`).join('') : '<p>Aucun message reçu.</p>'}`;
    }
  } else {
    root.innerHTML = `<h2>Mon profil</h2><p>${esc(profile.email)}</p><form class="account-form">${field('fullName', 'Nom complet', 'text', `${profile.prenom} ${profile.nom}`, 'required maxlength="100" autocomplete="name"')}${field('telephone', 'Téléphone (facultatif)', 'tel', profile.telephone, 'autocomplete="tel" maxlength="20"')}<button class="btn btn--primary">Enregistrer</button></form><p><a href="contact.html">Contacter Salam Vision</a></p>`;
    bindForm('/account/profile', 'put', () => { feedback.textContent = 'Profil enregistré.'; });
  }
  root.hidden = false;
}
if (mode === 'compte') {
  document.getElementById('accountLogout').onclick = async () => { try { await api.post('/account/logout', {}); location.replace('connexion.html'); } catch (e) { error(e); } };
  const refresh = () => { root.hidden = true; renderAccount().catch(error); };
  window.addEventListener('hashchange', refresh);
  window.addEventListener('pageshow', refresh);
} else {
  const register = mode === 'inscription';
  root.innerHTML = `<form class="account-form">${register ? field('fullName', 'Nom complet', 'text', '', 'required maxlength="100" autocomplete="name"') : ''}${field('email', 'Adresse email', 'email', '', 'required maxlength="150" autocomplete="email"')}${field('password', 'Mot de passe', 'password', '', `required ${register ? 'minlength="12"' : ''} maxlength="72" autocomplete="${register ? 'new-password' : 'current-password'}"`)}${register ? `<small>Au moins 12 caractères, au maximum 72 octets.</small>${field('confirmPassword', 'Confirmer le mot de passe', 'password', '', 'required maxlength="72" autocomplete="new-password"')}${field('telephone', 'Téléphone (facultatif)', 'tel', '', 'maxlength="20" autocomplete="tel"')}` : ''}<button class="btn btn--primary">${register ? 'Créer mon compte' : 'Se connecter'}</button></form><p>${register ? 'Déjà un compte ? <a href="connexion.html">Connexion</a>' : 'Nouveau client ? <a href="inscription.html">Créer un compte</a>'}</p>`;
  if (!register && new URLSearchParams(location.search).has('created')) feedback.textContent = 'Compte créé. Connectez-vous pour continuer.';
  bindForm(`/account/${register ? 'register' : 'login'}`, 'post', async () => {
    if (register) {
      showFeedback('Compte créé avec succès. Vous pouvez maintenant vous connecter.', 'success');
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
    location.assign(register ? 'connexion.html?created=1' : 'compte.html');
  });
}
