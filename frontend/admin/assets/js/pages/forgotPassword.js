/*
  SCRIPT DE PAGE : forgotPassword.js
  ----------------------------------
  Poste l'email a POST /api/auth/forgot-password. La réponse reste
  volontairement générique et aucun jeton sensible n'est exposé au navigateur.
*/

import api from '../api.js';
import { initThemeToggle } from '../../../../assets/js/modules/themeToggle.js';

document.addEventListener('DOMContentLoaded', () => {
  initThemeToggle();

  const form = document.getElementById('forgotForm');
  const errorEl = document.getElementById('formError');
  const successBlock = document.getElementById('successBlock');
  const successMessage = document.getElementById('successMessage');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorEl.hidden = true;

    const email = new FormData(form).get('email');
    const submitBtn = form.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Envoi...';

    try {
      const body = await api.postEnvelope('/auth/forgot-password', { email });

      successMessage.textContent = body.message;
      successBlock.hidden = false;
      form.hidden = true;
    } catch (error) {
      errorEl.textContent = error.message;
      errorEl.hidden = false;
      submitBtn.disabled = false;
      submitBtn.textContent = 'Envoyer le lien';
    }
  });
});
