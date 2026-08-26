/*
  SCRIPT DE PAGE : forgotPassword.js
  ----------------------------------
  Poste l'email a POST /api/auth/forgot-password. Ce projet n'a pas de
  service SMTP configure : en mode demo, le backend renvoie directement
  le jeton de reinitialisation dans la reponse JSON (devToken) au lieu
  de l'envoyer par email. On l'affiche donc a l'ecran pour permettre de
  tester le flux de bout en bout, avec un lien direct vers reset-password.html.
*/

import api from '../api.js';
import { initThemeToggle } from '../../../../assets/js/modules/themeToggle.js';

document.addEventListener('DOMContentLoaded', () => {
  initThemeToggle();

  const form = document.getElementById('forgotForm');
  const errorEl = document.getElementById('formError');
  const successBlock = document.getElementById('successBlock');
  const successMessage = document.getElementById('successMessage');
  const devTokenBlock = document.getElementById('devTokenBlock');
  const devTokenValue = document.getElementById('devTokenValue');
  const continueLink = document.getElementById('continueLink');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorEl.hidden = true;

    const email = new FormData(form).get('email');
    const submitBtn = form.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Envoi...';

    try {
      const response = await fetch('http://localhost:5050/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || 'Une erreur est survenue.');

      successMessage.textContent = body.message;
      successBlock.hidden = false;
      form.hidden = true;

      if (body.devToken) {
        devTokenValue.textContent = body.devToken;
        devTokenBlock.hidden = false;
        continueLink.href = `reset-password.html?token=${encodeURIComponent(body.devToken)}`;
      }
    } catch (error) {
      errorEl.textContent = error.message;
      errorEl.hidden = false;
      submitBtn.disabled = false;
      submitBtn.textContent = 'Envoyer le lien';
    }
  });
});
