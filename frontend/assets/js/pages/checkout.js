/*
  SCRIPT DE PAGE : checkout.js
  ----------------------------------
  Gere tout le tunnel de commande :
  1. Affiche un recapitulatif en lecture seule du panier.
  2. Valide le formulaire livraison/contact cote client (retour
     instantane) — la meme commande est de toute facon REVALIDEE cote
     serveur (orderController.createOrder, Phase 8) : prix, stock et
     format des champs y sont verifies une seconde fois avant tout
     enregistrement en base. Le client ne doit jamais etre la seule
     ligne de defense.
  3. Paiement a la livraison uniquement.
  4. A la soumission : envoie la commande a POST /api/orders. Le
     serveur recalcule lui-meme les prix a partir de la base de
     donnees (jamais a partir de ce que le navigateur envoie), cree le
     client et la commande dans une transaction, puis renvoie la
     commande enregistree avec son numero officiel.
*/

import { getCart, getCartTotal, clearCart, replaceCart } from '../modules/cart.js?v=3';
import { fetchSettings, canonicalDeliveryCity, computeCityShippingCost } from '../data/settings.js?v=4';
import api from '../services/api.js?v=3';
import { escapeHtml, safeUrl } from '../utils/escapeHtml.js';
import { paymentLabel } from '../utils/paymentStatus.js';
import { loadAttempt, beginAttempt, forgetAttempt, cartSignature } from '../modules/checkoutAttempt.js';

let settings;
let submitting = false;
let pollTimer;

function formatPrice(value) {
  return `${value.toLocaleString('fr-FR')} DH`;
}

const VALIDATORS = {
  nom: (value) => value.trim().length >= 2 || 'Le nom doit contenir au moins 2 caractères.',
  prenom: (value) => value.trim().length >= 2 || 'Le prénom doit contenir au moins 2 caractères.',
  adresse: (value) => value.trim().length >= 5 || 'Veuillez indiquer une adresse complète.',
  ville: (value) => Boolean(canonicalDeliveryCity(value, settings)) || 'Choisissez une ville marocaine dans la liste.',
  codePostal: (value) => /^\d{5}$/.test(value.trim()) || 'Le code postal doit contenir 5 chiffres.',
  telephone: (value) => /^(0|\+212)[5-7]\d{8}$/.test(value.replace(/\s/g, '')) || 'Numéro de téléphone marocain invalide (ex: 06XXXXXXXX).',
  email: (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) || 'Adresse email invalide.',
};

function renderSummary() {
  const items = getCart();
  const container = document.getElementById('checkoutSummaryItems');

  container.innerHTML = items
    .map(
      (item) => `
        <div class="checkout-summary-item">
          <img src="${safeUrl(item.image, '../assets/images/product-placeholder.svg')}" alt="${escapeHtml(item.name)}" />
          <div>
            <div class="checkout-summary-item__name">${escapeHtml(item.name)}</div>
            <div class="checkout-summary-item__qty">Qté : ${item.quantity}</div>
          </div>
          <span class="checkout-summary-item__price">${formatPrice(item.price * item.quantity)}</span>
        </div>
      `
    )
    .join('');

  const subtotal = getCartTotal();
  const cityField = document.getElementById('ville');
  const canonicalCity = canonicalDeliveryCity(cityField?.value, settings);
  const shipping = computeCityShippingCost(canonicalCity, settings);

  document.getElementById('checkoutSubtotal').textContent = formatPrice(subtotal);
  document.getElementById('checkoutShipping').textContent = shipping === null ? 'À déterminer' : shipping === 0 ? 'Gratuite' : formatPrice(shipping);
  document.getElementById('checkoutTotal').textContent = formatPrice(subtotal + (shipping || 0));
  document.getElementById('checkoutDeliveryMessage').textContent = shipping === null
    ? 'Choisissez votre ville pour calculer la livraison.'
    : shipping === 0 ? 'Livraison gratuite à Casablanca' : 'Frais de livraison : 50 DH';
}

function validateField(field) {
  const validator = VALIDATORS[field.name];
  if (!validator) return true;

  const result = validator(field.value);
  const errorEl = document.getElementById(`error-${field.name}`);

  if (result === true) {
    if (field.name === 'ville') field.value = canonicalDeliveryCity(field.value, settings);
    field.classList.remove('is-invalid');
    errorEl.textContent = '';
    return true;
  }

  field.classList.add('is-invalid');
  errorEl.textContent = result;
  return false;
}

function validateForm(form) {
  const fields = Array.from(form.elements).filter((el) => VALIDATORS[el.name]);
  const results = fields.map(validateField);
  return results.every(Boolean);
}

function showConfirmation(order) {
  document.getElementById('checkoutLayout').hidden = true;
  document.getElementById('checkoutEmptyState').hidden = true;

  const confirmation = document.getElementById('orderConfirmation');
  confirmation.hidden = false;
  document.getElementById('confirmationOrderNumber').textContent = order.order_number;
  document.getElementById('confirmationOrderTotal').textContent = formatPrice(Number(order.total));
  const state = order.payment_status;
  const pending = ['pending', 'initializing'].includes(state);
  const finalFailure = ['declined', 'cancelled', 'expired'].includes(state);
  document.getElementById('paymentResultTitle').textContent = paymentLabel(order);
  document.getElementById('paymentResultMessage').textContent = pending
    ? 'Votre commande est enregistrée. Le paiement attend une confirmation sécurisée. Ne créez pas une seconde commande.'
    : state === 'simulated' ? 'Paiement simulé pour démonstration : aucun montant ne sera débité. N’utilisez pas de véritables coordonnées bancaires.'
    : state === 'paid' ? 'Confirmation reçue du serveur. En mode test, aucun encaissement réel n’est attesté.'
      : state === 'unpaid' ? 'Votre commande est enregistrée. Réglez votre commande à la réception.'
        : finalFailure ? 'Le paiement n’a pas abouti. Votre panier est conservé et le stock réservé a été libéré.'
          : 'Contactez Salam Vision avec ce numéro de commande avant toute nouvelle tentative.';
  document.getElementById('paymentSuccessIcon').hidden = !['simulated','paid','unpaid'].includes(state);
  document.getElementById('paymentRefresh').hidden = !pending;
  document.getElementById('paymentNewOrder').hidden = !finalFailure && !['simulated','paid','unpaid'].includes(state);
  const attempt = loadAttempt();
  if (['simulated','paid','unpaid'].includes(state) && attempt && cartSignature(getCart()) === attempt.cart) clearCart();
  clearTimeout(pollTimer);
  if (pending) pollTimer = setTimeout(() => refreshPayment().catch(error => showServerError(error.message)), 5000);
  confirmation.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function refreshPayment() {
  const attempt = loadAttempt();
  if (!attempt) throw Error('Commande introuvable dans ce navigateur. Consultez votre compte ou contactez Salam Vision.');
  showConfirmation(await api.post('/payments/status', { checkoutKey: attempt.key }));
}

function showServerError(message) {
  const errorBanner = document.getElementById('checkoutServerError');
  errorBanner.textContent = message;
  errorBanner.hidden = false;
  errorBanner.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

async function refreshCartFromCatalog() {
  const currentItems = getCart();
  if (!currentItems.length) return { changed: false, removedCount: 0 };

  const result = await api.post('/cart/validate', { items: currentItems });
  const refreshed = currentItems
    .map((item, index) => ({ item, validated: result.items[index] }))
    .filter(({ validated }) => validated?.valid)
    .map(({ validated }) => {
      return {
        id: validated.id,
        slug: validated.slug,
        name: validated.name,
        image: validated.image,
        price: validated.price,
        stock: validated.stock,
        quantity: Math.max(1, validated.availableQuantity),
      };
    });

  const changed = refreshed.length !== currentItems.length
    || refreshed.some((item, index) => item.price !== currentItems[index]?.price
      || item.quantity !== currentItems[index]?.quantity);
  replaceCart(refreshed);
  return { changed, removedCount: currentItems.length - refreshed.length };
}

async function handleSubmit(event) {
  event.preventDefault();
  if (submitting) return;
  const form = event.target;

  if (!validateForm(form)) return;

  submitting = true;
  document.getElementById('checkoutServerError').hidden = true;
  const submitBtn = form.querySelector('button[type="submit"]');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Traitement en cours...';

  const formData = new FormData(form);
  const items = getCart().map((item) => ({ id: item.id, slug: item.slug, quantity: item.quantity }));

  try {
    const attempt = beginAttempt(getCart());
    const order = await api.post('/orders', {
      checkoutKey: attempt.key,
      customer: {
        nom: formData.get('nom'),
        prenom: formData.get('prenom'),
        adresse: formData.get('adresse'),
        ville: canonicalDeliveryCity(formData.get('ville'), settings),
        codePostal: formData.get('codePostal'),
        telephone: formData.get('telephone').replace(/\s/g, ''),
        email: formData.get('email'),
      },
      paymentMethod: 'livraison',
      items,
    });

    showConfirmation(order);
  } catch (error) {
    showServerError(error.message);
    submitBtn.disabled = false;
    submitBtn.textContent = 'Confirmer ma commande';
  } finally {
    submitting = false;
  }
}

async function init() {
  document.getElementById('paymentRefresh').onclick = () => refreshPayment().catch(error => showServerError(error.message));
  document.getElementById('paymentNewOrder').onclick = () => { forgetAttempt(); location.assign('checkout.html'); };
  try {
    if (loadAttempt()) {
      try { await refreshPayment(); return; }
      catch (error) { if (error.status !== 404) throw error; }
    }
    if (new URLSearchParams(location.search).has('payment')) {
      throw Error('Retour de paiement reçu. Vérifiez la commande dans votre compte ou contactez Salam Vision ; ce retour ne prouve pas un paiement.');
    }
  } catch (error) {
    showServerError(error.message);
    document.querySelector('#checkoutForm button[type="submit"]').disabled = true;
    return;
  }
  let cartSync = { changed: false, removedCount: 0 };
  try {
    cartSync = await refreshCartFromCatalog();
  } catch (error) {
    showServerError('Impossible de vérifier le panier. Rechargez la page pour réessayer.');
    document.querySelector('#checkoutForm button[type="submit"]').disabled = true;
    return;
  }

  const items = getCart();

  if (items.length === 0) {
    document.getElementById('checkoutLayout').hidden = true;
    document.getElementById('checkoutEmptyState').hidden = false;
    return;
  }

  try {
    settings = await fetchSettings();
  } catch (error) {
    showServerError('Impossible de charger les frais de livraison. Rechargez la page pour réessayer.');
    document.querySelector('#checkoutForm button[type="submit"]').disabled = true;
    return;
  }

  const cityList = document.getElementById('moroccanCities');
  cityList.replaceChildren(...settings.delivery_cities.map((city) => {
    const option = document.createElement('option');
    option.value = city;
    return option;
  }));

  renderSummary();

  if (cartSync.changed) {
    const notice = document.createElement('p');
    notice.className = `cart-status${cartSync.removedCount ? '' : ' cart-status--success'}`;
    notice.setAttribute('role', 'status');
    notice.textContent = cartSync.removedCount
      ? `${cartSync.removedCount} produit${cartSync.removedCount > 1 ? 's ont' : ' a'} été retiré${cartSync.removedCount > 1 ? 's' : ''} car ${cartSync.removedCount > 1 ? 'ils ne sont' : 'il n’est'} plus disponible${cartSync.removedCount > 1 ? 's' : ''}.`
      : 'Le panier a été synchronisé avec le catalogue officiel.';
    document.querySelector('.shop-title-block').insertAdjacentElement('afterend', notice);
  }

  const form = document.getElementById('checkoutForm');
  form.addEventListener('submit', handleSubmit);
  try {
    const customer = await api.get('/account/profile');
    for (const key of ['nom', 'prenom', 'email', 'telephone', 'adresse', 'codePostal']) {
      const value = key === 'codePostal' ? customer.code_postal : customer[key];
      if (form.elements[key] && !form.elements[key].value) form.elements[key].value = value || '';
    }
    const savedCity = canonicalDeliveryCity(customer.ville, settings);
    if (savedCity) form.elements.ville.value = savedCity;
    form.elements.email.readOnly = true;
    renderSummary();
  } catch { /* Guest checkout stays available. Invalid sessions are rejected on submission. */ }



  Array.from(form.elements)
    .filter((el) => VALIDATORS[el.name])
    .forEach((field) => field.addEventListener('blur', () => validateField(field)));

  form.elements.ville.addEventListener('input', renderSummary);
  form.elements.ville.addEventListener('change', () => {
    validateField(form.elements.ville);
    renderSummary();
  });


  document.querySelectorAll('.form-field__error').forEach((element) => {
    if (!element.hasAttribute('aria-live')) element.setAttribute('aria-live', 'polite');
  });
}

document.addEventListener('DOMContentLoaded', init);
