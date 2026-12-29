/*
  SCRIPT DE PAGE : login.js (admin)
  ----------------------------------
  Envoie les identifiants a POST /api/auth/login. En cas de succes, le
  backend pose un cookie httpOnly contenant le JWT (voir
  authController.js) : on redirige simplement vers le dashboard, le
  navigateur enverra ce cookie automatiquement a chaque requete suivante.
*/

import api from '../api.js';
import { redirectToAdminPage } from '../adminRoutes.js?v=1';
import { initThemeToggle } from '../../../../assets/js/modules/themeToggle.js';

document.addEventListener('DOMContentLoaded', () => {
  initThemeToggle();

  const form = document.getElementById('loginForm');
  const errorEl = document.getElementById('loginError');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorEl.hidden = true;

    const formData = new FormData(form);
    const submitBtn = form.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Connexion...';

    try {
      await api.post('/auth/login', {
        email: formData.get('email'),
        password: formData.get('password'),
        rememberMe: formData.get('rememberMe') === 'on',
      });
      redirectToAdminPage('index.html');
    } catch (error) {
      errorEl.textContent = error.message;
      errorEl.hidden = false;
      submitBtn.disabled = false;
      submitBtn.textContent = 'Se connecter';
    }
  });
});
