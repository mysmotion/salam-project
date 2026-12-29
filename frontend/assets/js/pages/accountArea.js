import api from '../services/api.js';
import { escapeHtml as esc } from '../utils/escapeHtml.js';
import { paymentLabel } from '../utils/paymentStatus.js';

const root = document.getElementById('accountContent');
const feedback = document.getElementById('accountFeedback');
const navigation = document.getElementById('accountNavigation');
const logout = document.getElementById('accountLogout');
const statuses = { en_attente: 'En attente', confirmee: 'Confirmée', expediee: 'Expédiée', livree: 'Livrée', annulee: 'Annulée' };
const money = value => Number(value).toLocaleString('fr-MA', { style: 'currency', currency: 'MAD' });
const date = value => {
  const parsed = new Date(String(value).replace(' ', 'T'));
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
};
const badge = order => `<span class="account-badge" data-status="${Object.hasOwn(statuses, order.status) ? order.status : 'unknown'}">${esc(statuses[order.status] || order.status)}</span><span class="account-badge">${esc(paymentLabel(order))}</span>`;
const heading = (title, description) => `<header class="account-panel-heading"><h2 tabindex="-1">${esc(title)}</h2><p>${esc(description)}</p></header>`;
const empty = (title, description, link = '') => `<div class="account-empty"><h3>${esc(title)}</h3><p>${esc(description)}</p>${link}</div>`;
let version = 0;
let signingOut = false;

function showFeedback(message, state = 'error') {
  feedback.textContent = message;
  feedback.dataset.state = state;
  feedback.hidden = false;
  feedback.focus({ preventScroll: true });
  feedback.scrollIntoView({ block: 'nearest' });
}
function identity(profile) {
  const name = `${profile.prenom} ${profile.nom}`.trim();
  document.getElementById('accountName').textContent = name;
  document.getElementById('accountEmail').textContent = profile.email;
  document.getElementById('accountInitials').textContent = [profile.prenom, profile.nom].map(part => Array.from(String(part).trim())[0] || '').join('').toLocaleUpperCase('fr-FR');
}

function renderProfile(profile) {
  root.innerHTML = heading('Mon profil', 'Mettez à jour vos informations personnelles.') + `
    <div class="account-email-field"><span>Adresse email</span><strong>${esc(profile.email)}</strong></div>
    <form class="account-profile-form">
      <label for="profileFullName">Nom complet <span>(obligatoire)</span></label>
      <input id="profileFullName" name="fullName" value="${esc(`${profile.prenom} ${profile.nom}`)}" required maxlength="100" autocomplete="name" aria-describedby="profileNameHelp">
      <small id="profileNameHelp">Votre prénom et votre nom.</small>
      <label for="profilePhone">Téléphone <span>(facultatif)</span></label>
      <input id="profilePhone" name="telephone" type="tel" value="${esc(profile.telephone || '')}" maxlength="20" autocomplete="tel" aria-describedby="profilePhoneHelp">
      <small id="profilePhoneHelp">Numéro marocain, par exemple 06 12 34 56 78.</small>
      <div class="account-form-actions"><button class="account-button" type="submit">Enregistrer les modifications</button></div>
    </form>`;
  const form = root.querySelector('form');
  let saving = false;
  form.addEventListener('invalid', event => {
    event.preventDefault();
    showFeedback('Indiquez votre prénom et votre nom.');
    event.target.focus();
  }, true);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (saving) return;
    const data = Object.fromEntries(new FormData(form));
    if (!/^\S+\s+\S/.test(data.fullName.trim())) {
      showFeedback('Indiquez votre prénom et votre nom.');
      form.elements.fullName.focus();
      return;
    }
    saving = true;
    const button = form.querySelector('button');
    button.disabled = true;
    button.textContent = 'Enregistrement…';
    feedback.hidden = true;
    const current = version;
    try {
      const updated = await api.put('/account/profile', data);
      if (current !== version) return;
      identity(updated);
      form.elements.fullName.value = `${updated.prenom} ${updated.nom}`;
      form.elements.telephone.value = updated.telephone || '';
      showFeedback('Vos modifications ont été enregistrées.', 'success');
    } catch (error) {
      if (current !== version) return;
      if (error.status === 401) location.replace('connexion.html');
      else showFeedback(error.message);
    } finally {
      saving = false;
      button.disabled = false;
      button.textContent = 'Enregistrer les modifications';
    }
  });
}

async function refresh(focusHeading = false) {
  if (signingOut) return;
  const current = ++version;
  const params = new URLSearchParams(location.hash.slice(1));
  const requested = params.get('section');
  const section = ['commandes', 'messages'].includes(requested) ? requested : 'profil';
  const id = params.get('id');
  feedback.hidden = true;
  root.setAttribute('aria-busy', 'true');
  root.innerHTML = '<div class="account-loading" role="status">Chargement de vos informations…</div>';
  navigation.querySelectorAll('a').forEach(link => {
    if (link.hash === `#section=${section}`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  try {
    const session = await api.get('/account/session');
    if (current !== version) return;
    if (!session.authenticated) { location.replace('connexion.html'); return; }
    const profile = await api.get('/account/profile');
    if (current !== version) return;
    identity(profile);
    navigation.hidden = false;
    logout.disabled = false;
    if (section === 'profil') renderProfile(profile);
    else if (section === 'commandes' && id) {
      const order = await api.get(`/account/orders/${encodeURIComponent(id)}`);
      if (current !== version) return;
      root.innerHTML = `<a class="account-back" href="#section=commandes">Retour aux commandes</a>` + heading(order.order_number, `Commande du ${date(order.created_at)}`) + badge(order) +
        `<div class="account-list">${order.items.map(item => `<div class="account-row"><div><strong>${esc(item.product_name)}</strong><small>Quantité : ${item.quantity}</small></div><strong>${money(item.unit_price * item.quantity)}</strong></div>`).join('')}</div>
        <dl class="account-totals"><div><dt>Livraison</dt><dd>${money(order.shipping_cost)}</dd></div><div><dt>Total</dt><dd>${money(order.total)}</dd></div></dl>
        <div class="account-address"><h3>Adresse de livraison</h3><p>${esc(order.prenom)} ${esc(order.nom)}<br>${esc(order.adresse)}<br>${esc(order.code_postal)} ${esc(order.ville)}</p></div>`;
    } else if (section === 'commandes') {
      const orders = await api.get('/account/orders');
      if (current !== version) return;
      root.innerHTML = heading('Mes commandes', 'Consultez le détail et le statut de vos achats.') + (orders.length ? `<div class="account-list">${orders.map(order => `<a class="account-row" href="#section=commandes&id=${order.id}"><div><strong>${esc(order.order_number)}</strong><small>${esc(date(order.created_at))}</small></div><div class="account-row-meta">${badge(order)}<strong>${money(order.total)}</strong><span class="account-row-link">Voir le détail</span></div></a>`).join('')}</div>` : empty('Aucune commande pour le moment', 'Vos commandes apparaîtront ici après votre premier achat.', '<a class="account-button" href="produits.html">Découvrir les produits</a>'));
    } else if (id) {
      const message = await api.get(`/account/messages/${encodeURIComponent(id)}`);
      if (current !== version) return;
      await api.put(`/account/messages/${encodeURIComponent(id)}/read`, {});
      if (current !== version) return;
      root.innerHTML = '<a class="account-back" href="#section=messages">Retour aux messages</a>' + heading(message.subject, `Salam Vision · ${date(message.created_at)}`) + '<span class="account-badge">Lu</span>' + `<div class="account-message-body">${esc(message.body)}</div>`;
    } else {
      const messages = await api.get('/account/messages');
      if (current !== version) return;
      root.innerHTML = heading('Mes messages', 'Retrouvez les messages de l’équipe Salam Vision.') + (messages.length ? `<div class="account-list">${messages.map(message => `<a class="account-row" href="#section=messages&id=${message.id}"><div><strong>${esc(message.subject)}</strong><small>Salam Vision · ${esc(date(message.created_at))}</small></div><div class="account-row-meta"><span class="account-badge" data-status="${message.is_read ? 'read' : 'unread'}">${message.is_read ? 'Lu' : 'Nouveau'}</span><span class="account-row-link">Lire le message</span></div></a>`).join('')}</div>` : empty('Votre boîte de réception est vide', 'Les messages de notre équipe apparaîtront ici.'));
    }
    if (focusHeading) root.querySelector('h2')?.focus({ preventScroll: true });
  } catch (error) {
    if (current !== version) return;
    if (error.status === 401) { location.replace('connexion.html'); return; }
    root.innerHTML = empty('Impossible de charger cette section', error.message) + '<button class="account-button" id="accountRetry" type="button">Réessayer</button>';
    root.querySelector('#accountRetry').onclick = () => refresh(true);
  } finally {
    if (current === version) root.setAttribute('aria-busy', 'false');
  }
}

logout.addEventListener('click', async () => {
  if (logout.disabled || signingOut) return;
  signingOut = true;
  const reloadOnFailure = root.getAttribute('aria-busy') === 'true';
  ++version;
  logout.disabled = true;
  logout.textContent = 'Déconnexion…';
  try { await api.post('/account/logout', {}); location.replace('connexion.html'); }
  catch (error) {
    if (error.status === 401) location.replace('connexion.html');
    else {
      signingOut = false;
      if (reloadOnFailure) await refresh();
      showFeedback(error.message);
      logout.disabled = false;
      logout.textContent = 'Déconnexion';
    }
  }
});
window.addEventListener('hashchange', () => refresh(true));
window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
refresh();
