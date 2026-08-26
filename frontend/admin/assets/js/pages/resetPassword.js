/*
  SCRIPT DE PAGE : resetPassword.js
  ----------------------------------
  Le jeton de reinitialisation arrive dans l'URL (?token=...), pose par
  forgot-password.html (mode demo, voir forgotPassword.js). Ce script
  valide la force du mot de passe cote client (retour visuel immediat)
  puis poste a POST /api/auth/reset-password, qui revalide tout cote
  serveur de toute facon (jamais confiance a une validation client seule).
*/

import { initThemeToggle } from '../../../../assets/js/modules/themeToggle.js';

const RULES = {
  length: (pwd) => pwd.length >= 8,
  upper: (pwd) => /[A-Z]/.test(pwd),
  lower: (pwd) => /[a-z]/.test(pwd),
  number: (pwd) => /[0-9]/.test(pwd),
  special: (pwd) => /[^A-Za-z0-9]/.test(pwd),
};

function evaluateStrength(pwd) {
  const results = Object.entries(RULES).map(([key, test]) => [key, test(pwd)]);
  const passedCount = results.filter(([, ok]) => ok).length;
  return { results, passedCount };
}

document.addEventListener('DOMContentLoaded', () => {
  initThemeToggle();

  const params = new URLSearchParams(window.location.search);
  const token = params.get('token') || '';

  const form = document.getElementById('resetForm');
  const errorEl = document.getElementById('formError');
  const successEl = document.getElementById('formSuccess');
  const passwordInput = document.getElementById('password');
  const confirmInput = document.getElementById('passwordConfirm');
  const bars = document.querySelectorAll('.password-strength__bar');
  const ruleItems = document.querySelectorAll('.password-rules li');

  const barColors = ['var(--color-danger)', '#f59e0b', '#f59e0b', 'var(--color-success)'];

  passwordInput.addEventListener('input', () => {
    const { results, passedCount } = evaluateStrength(passwordInput.value);

    results.forEach(([key, ok]) => {
      const item = document.querySelector(`[data-rule="${key}"]`);
      item.classList.toggle('is-valid', ok);
    });

    bars.forEach((bar, index) => {
      const activeCount = Math.min(passedCount, 4);
      bar.style.backgroundColor = index < activeCount ? barColors[activeCount - 1] : '';
    });
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorEl.hidden = true;

    if (!token) {
      errorEl.textContent = 'Jeton de réinitialisation manquant. Refaites une demande depuis "Mot de passe oublié".';
      errorEl.hidden = false;
      return;
    }

    if (passwordInput.value !== confirmInput.value) {
      errorEl.textContent = 'Les deux mots de passe ne correspondent pas.';
      errorEl.hidden = false;
      return;
    }

    const { passedCount } = evaluateStrength(passwordInput.value);
    if (passedCount < 5) {
      errorEl.textContent = 'Le mot de passe ne respecte pas encore toutes les règles ci-dessus.';
      errorEl.hidden = false;
      return;
    }

    const submitBtn = form.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Réinitialisation...';

    try {
      const response = await fetch('http://localhost:5050/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password: passwordInput.value }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || 'Une erreur est survenue.');

      successEl.textContent = `${body.message} Redirection...`;
      successEl.hidden = false;
      form.hidden = true;
      setTimeout(() => { window.location.href = 'login.html'; }, 1800);
    } catch (error) {
      errorEl.textContent = error.message;
      errorEl.hidden = false;
      submitBtn.disabled = false;
      submitBtn.textContent = 'Réinitialiser';
    }
  });
});
