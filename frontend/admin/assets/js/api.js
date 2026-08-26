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

const isLocalFrontend = ['localhost', '127.0.0.1'].includes(window.location.hostname);
const localApiHost = window.location.hostname || 'localhost';
const API_BASE_URL = window.SALAM_API_BASE_URL
  || (isLocalFrontend || window.location.protocol === 'file:'
    ? `http://${localApiHost}:5050/api`
    : '/api');

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });

  const body = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/auth')) {
      window.location.href = 'login.html';
    }
    throw new Error(body.message || `Erreur ${response.status}`);
  }

  return body.data;
}

const api = {
  get: (path) => request(path),
  post: (path, data) => request(path, { method: 'POST', body: JSON.stringify(data) }),
  put: (path, data) => request(path, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (path) => request(path, { method: 'DELETE' }),
};

export default api;
