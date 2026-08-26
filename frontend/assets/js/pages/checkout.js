/*
  SCRIPT DE PAGE : checkout.js — PHASE 12
  ----------------------------------
  Gere tout le tunnel de commande :
  1. Affiche un recapitulatif en lecture seule du panier.
  2. Valide le formulaire livraison/contact cote client (retour
     instantane) — la meme commande est de toute facon REVALIDEE cote
     serveur (orderController.createOrder, Phase 8) : prix, stock et
     format des champs y sont verifies une seconde fois avant tout
     enregistrement en base. Le client ne doit jamais etre la seule
     ligne de defense.
  3. Bascule entre les deux moyens de paiement (paiement a la
     livraison / carte bancaire simulee).
  4. A la soumission : envoie la commande a POST /api/orders. Le
     serveur recalcule lui-meme les prix a partir de la base de
     donnees (jamais a partir de ce que le navigateur envoie), cree le
     client et la commande dans une transaction, puis renvoie la
     commande enregistree avec son numero officiel.
*/

import { getCart, getCartTotal, clearCart } from '../modules/cart.js';
import { fetchSettings, computeShippingCost } from '../data/settings.js';
import api from '../services/api.js';
import { escapeHtml, safeUrl } from '../utils/escapeHtml.js';

let settings = { free_shipping_threshold: 500, flat_shipping_cost: 39 };

function formatPrice(value) {
  return `${value.toLocaleString('fr-FR')} DH`;
}

const VALIDATORS = {
  nom: (value) => value.trim().length >= 2 || 'Le nom doit contenir au moins 2 caractères.',
  prenom: (value) => value.trim().length >= 2 || 'Le prénom doit contenir au moins 2 caractères.',
  adresse: (value) => value.trim().length >= 5 || 'Veuillez indiquer une adresse complète.',
  ville: (value) => value.trim().length >= 2 || 'Veuillez indiquer votre ville.',
  codePostal: (value) => /^\d{5}$/.test(value.trim()) || 'Le code postal doit contenir 5 chiffres.',
  telephone: (value) => /^(0|\+212)[5-7]\d{8}$/.test(value.replace(/\s/g, '')) || 'Numéro de téléphone marocain invalide (ex: 06XXXXXXXX).',
  email: (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) || 'Adresse email invalide.',
  cardNumber: (value) => /^\d{16}$/.test(value.replace(/\s/g, '')) || 'Le numéro de carte simulé doit contenir 16 chiffres.',
  cardExpiry: (value) => /^(0[1-9]|1[0-2])\/\d{2}$/.test(value.trim()) || 'Utilisez le format MM/AA.',
  cardCvv: (value) => /^\d{3}$/.test(value.trim()) || 'Le CVV simulé doit contenir 3 chiffres.',
};

function renderSummary() {
  const items = getCart();
  const container = document.getElementById('checkoutSummaryItems');

  container.innerHTML = items
    .map(
      (item) => `
        <div class="checkout-summary-item">
          <img src="${safeUrl(item.image, '../assets/images/favicon.svg')}" alt="${escapeHtml(item.name)}" />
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
  const shipping = computeShippingCost(subtotal, settings);

  document.getElementById('checkoutSubtotal').textContent = formatPrice(subtotal);
  document.getElementById('checkoutShipping').textContent = shipping === 0 ? 'Gratuite' : formatPrice(shipping);
  document.getElementById('checkoutTotal').textContent = formatPrice(subtotal + shipping);
}

function validateField(field) {
  const validator = VALIDATORS[field.name];
  if (!validator) return true;

  const cardSelected = document.querySelector('input[name="paymentMethod"]:checked')?.value === 'carte';
  if (field.name.startsWith('card') && !cardSelected) return true;

  const result = validator(field.value);
  const errorEl = document.getElementById(`error-${field.name}`);

  if (result === true) {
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

function togglePaymentFields() {
  const selected = document.querySelector('input[name="paymentMethod"]:checked').value;
  const cardFields = document.getElementById('cardSimulationFields');
  cardFields.classList.toggle('is-visible', selected === 'carte');

  cardFields.querySelectorAll('input').forEach((input) => {
    input.required = selected === 'carte';
    if (selected !== 'carte') {
      input.classList.remove('is-invalid');
      const errorEl = document.getElementById(`error-${input.name}`);
      if (errorEl) errorEl.textContent = '';
    }
  });
}

function showConfirmation(order) {
  document.getElementById('checkoutLayout').hidden = true;
  document.getElementById('checkoutEmptyState').hidden = true;

  const confirmation = document.getElementById('orderConfirmation');
  confirmation.hidden = false;
  document.getElementById('confirmationOrderNumber').textContent = order.order_number;
  document.getElementById('confirmationOrderTotal').textContent = formatPrice(Number(order.total));
  confirmation.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function showServerError(message) {
  const errorBanner = document.getElementById('checkoutServerError');
  errorBanner.textContent = message;
  errorBanner.hidden = false;
  errorBanner.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

async function handleSubmit(event) {
  event.preventDefault();
  const form = event.target;

  if (!validateForm(form)) return;

  document.getElementById('checkoutServerError').hidden = true;
  const submitBtn = form.querySelector('button[type="submit"]');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Traitement en cours...';

  const formData = new FormData(form);
  const items = getCart().map((item) => ({ slug: item.slug, quantity: item.quantity, price: item.price }));

  try {
    const order = await api.post('/orders', {
      customer: {
        nom: formData.get('nom'),
        prenom: formData.get('prenom'),
        adresse: formData.get('adresse'),
        ville: formData.get('ville'),
        codePostal: formData.get('codePostal'),
        telephone: formData.get('telephone'),
        email: formData.get('email'),
      },
      paymentMethod: formData.get('paymentMethod'),
      items,
    });

    clearCart();
    showConfirmation(order);
  } catch (error) {
    showServerError(error.message);
    submitBtn.disabled = false;
    submitBtn.textContent = 'Confirmer ma commande';
  }
}

async function init() {
  const items = getCart();

  if (items.length === 0) {
    document.getElementById('checkoutLayout').hidden = true;
    document.getElementById('checkoutEmptyState').hidden = false;
    return;
  }

  try {
    settings = await fetchSettings();
  } catch (error) {
    console.warn('Paramètres indisponibles, utilisation des valeurs par défaut.', error);
    const notice = document.createElement('p');
    notice.className = 'cart-status';
    notice.setAttribute('role', 'status');
    notice.textContent = 'Les frais affichés utilisent les valeurs par défaut. Le serveur recalculera le total à la confirmation.';
    document.querySelector('.shop-title-block').insertAdjacentElement('afterend', notice);
  }

  renderSummary();

  const form = document.getElementById('checkoutForm');
  form.addEventListener('submit', handleSubmit);

  form.querySelectorAll('input[name="paymentMethod"]').forEach((radio) => {
    radio.addEventListener('change', togglePaymentFields);
  });

  Array.from(form.elements)
    .filter((el) => VALIDATORS[el.name])
    .forEach((field) => field.addEventListener('blur', () => validateField(field)));

  const cardNumber = document.getElementById('cardNumber');
  cardNumber.addEventListener('input', () => {
    const digits = cardNumber.value.replace(/\D/g, '').slice(0, 16);
    cardNumber.value = digits.replace(/(\d{4})(?=\d)/g, '$1 ');
  });

  const cardExpiry = document.getElementById('cardExpiry');
  cardExpiry.addEventListener('input', () => {
    const digits = cardExpiry.value.replace(/\D/g, '').slice(0, 4);
    cardExpiry.value = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
  });

  document.getElementById('cardCvv').addEventListener('input', (event) => {
    event.target.value = event.target.value.replace(/\D/g, '').slice(0, 3);
  });

  togglePaymentFields();

  document.querySelectorAll('.form-field__error').forEach((element) => {
    if (!element.hasAttribute('aria-live')) element.setAttribute('aria-live', 'polite');
  });
}

document.addEventListener('DOMContentLoaded', init);
