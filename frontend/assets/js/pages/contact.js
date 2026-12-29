/*
  SCRIPT DE PAGE : contact.js — PHASE 12
  ----------------------------------
  Valide et soumet le formulaire de contact a POST /api/contact, qui
  enregistre desormais le message dans la table MySQL
  "contact_messages" (visible ensuite dans le dashboard admin,
  messages.html) plutot que dans le localStorage du navigateur.
*/

import api from '../services/api.js?v=3';
import { showToast } from '../modules/toast.js';
import { fetchSettings } from '../data/settings.js?v=3';

const VALIDATORS = {
  nom: (value) => value.trim().length >= 2 || 'Veuillez indiquer votre nom.',
  email: (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) || 'Adresse email invalide.',
  sujet: (value) => value.trim().length >= 3 || 'Veuillez préciser le sujet de votre message.',
  message: (value) => value.trim().length >= 10 || 'Votre message doit contenir au moins 10 caractères.',
};

function validateField(field) {
  const validator = VALIDATORS[field.name];
  if (!validator) return true;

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

async function handleSubmit(event) {
  event.preventDefault();
  const form = event.target;
  const fields = Array.from(form.elements).filter((el) => VALIDATORS[el.name]);
  const isValid = fields.map(validateField).every(Boolean);

  if (!isValid) return;

  const formData = new FormData(form);
  const submitBtn = form.querySelector('button[type="submit"]');
  submitBtn.disabled = true;
  const originalLabel = submitBtn.textContent;
  submitBtn.textContent = 'Envoi en cours…';

  let formStatus = document.getElementById('contactFormStatus');
  if (!formStatus) {
    formStatus = document.createElement('p');
    formStatus.id = 'contactFormStatus';
    formStatus.className = 'form-field__error';
    formStatus.setAttribute('role', 'alert');
    formStatus.setAttribute('aria-live', 'assertive');
    form.appendChild(formStatus);
  }
  formStatus.textContent = '';

  try {
    await api.post('/contact', {
      nom: formData.get('nom'),
      email: formData.get('email'),
      sujet: formData.get('sujet'),
      message: formData.get('message'),
    });

    form.hidden = true;
    document.getElementById('contactSuccess').hidden = false;
    showToast('Votre message a bien été envoyé.');
  } catch (error) {
    showToast(error.message);
    formStatus.textContent = error.message;
    submitBtn.disabled = false;
    submitBtn.textContent = originalLabel;
  }
}

async function loadContactSettings() {
  try {
    const settings = await fetchSettings();
    const address = document.getElementById('contactAddress');
    const phone = document.getElementById('contactPhone');
    const email = document.getElementById('contactEmail');

    address.textContent = settings.address;
    phone.textContent = settings.contact_phone;
    const phoneDigits = String(settings.contact_phone).replace(/\D/g, '');
    phone.href = `tel:${phoneDigits.startsWith('0') ? `+212${phoneDigits.slice(1)}` : `+${phoneDigits}`}`;
    email.textContent = settings.contact_email;
    email.href = `mailto:${settings.contact_email}`;
  } catch {
    // The static contact details remain available when settings cannot load.
  }
}

document.addEventListener('DOMContentLoaded', () => {
  loadContactSettings();
  const form = document.getElementById('contactForm');
  form.addEventListener('submit', handleSubmit);

  Array.from(form.elements)
    .filter((el) => VALIDATORS[el.name])
    .forEach((field) => field.addEventListener('blur', () => validateField(field)));

  document.querySelectorAll('.form-field__error').forEach((element) => {
    element.setAttribute('aria-live', 'polite');
  });
});
