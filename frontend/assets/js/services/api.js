/*
  SERVICE : api.js
  ----------------------------------
  Client HTTP unique pour tout le site public, utilise a partir de la
  Phase 12 a la place des tableaux statiques de data/products.js,
  categories.js et brands.js. Meme principe que admin/assets/js/api.js :
  centraliser l'URL de base et la gestion des erreurs pour ne pas les
  repeter dans chaque page.
*/

const isLocalFrontend = ['localhost', '127.0.0.1'].includes(window.location.hostname);
const localApiHost = window.location.hostname || 'localhost';
const API_BASE_URL = window.SALAM_API_BASE_URL
  || (isLocalFrontend || window.location.protocol === 'file:'
    ? `http://${localApiHost}:5050/api`
    : '/api');

export class ApiRequestError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
  }
}

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });

  const body = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new ApiRequestError(body.message || `Erreur ${response.status}`, response.status);
  }

  return body.data;
}

const api = {
  get: (path) => request(path),
  post: (path, data) => request(path, { method: 'POST', body: JSON.stringify(data) }),
};

export default api;
