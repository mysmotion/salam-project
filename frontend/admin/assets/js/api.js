/*
  MODULE : api.js (dashboard admin)
  ----------------------------------
  Point de passage UNIQUE pour tous les appels au backend depuis le
  dashboard admin. Centraliser ca ici evite de repeter l'URL de base,
  la gestion des erreurs et l'ajout des credentials (cookie JWT) dans
  chaque page.

  "credentials: 'include'" est essentiel : sans ca, le navigateur
  n'enverrait pas le cookie httpOnly "token" pose par le backend lors
  du login (authController.js), et toutes les routes protegees
  repondraient 401 meme apres une connexion reussie.
*/

import { API_BASE_URL, normalizeApiAssetUrls } from '../../../assets/js/config/apiBase.js?v=4';
import { redirectToAdminPage } from './adminRoutes.js?v=1';

async function requestEnvelope(path, options = {}) {
  const headers = { ...options.headers };
  if (options.body != null && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      signal: AbortSignal.timeout(15000),
      credentials: 'include',
      ...options,
      headers,
    });
  } catch {
    throw new Error('Impossible de joindre le serveur. Réessayez dans quelques instants.');
  }

  const body = await response.json().catch(() => ({}));

  if (response.ok && body.success !== true) throw new Error('Réponse du serveur invalide.');

  if (!response.ok) {
    if (response.status === 401 && path !== '/auth/login') {
      // Stop the protected page while the browser navigates. Rejecting here
      // leaves an "Uncaught (in promise)" error in the console because every
      // admin page awaits the guard as its first operation.
      redirectToAdminPage('login.html', { replace: true });
      return new Promise(() => {});
    }
    const error = new Error(body.message || `Erreur ${response.status}`);
    error.status = response.status;
    error.details = body.details;
    throw error;
  }

  if (options.method && options.method !== 'GET') {
    window.dispatchEvent(new Event('salam-admin-data-changed'));
    try { localStorage.setItem('salam-admin-data-changed', String(Date.now())); } catch {}
  }
  return body;
}

async function request(path, options = {}) {
  const body = await requestEnvelope(path, options);
  return normalizeApiAssetUrls(body.data);
}

const api = {
  get: (path) => request(path),
  post: (path, data) => request(path, { method: 'POST', body: JSON.stringify(data) }),
  uploadImage: (file) => request('/products/image', {
    method: 'POST', body: file,
    headers: { 'Content-Type': file.type || ({ png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' }[file.name.split('.').pop().toLowerCase()] || 'application/octet-stream') },
    signal: AbortSignal.timeout(60000),
  }),
  postEnvelope: (path, data) => requestEnvelope(path, { method: 'POST', body: JSON.stringify(data) }),
  put: (path, data) => request(path, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (path) => request(path, { method: 'DELETE' }),
};

export default api;
