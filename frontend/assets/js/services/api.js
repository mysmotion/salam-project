/*
  SERVICE : api.js
  ----------------------------------
  Client HTTP unique pour tout le site public, utilise a partir de la
  Phase 12 a la place des tableaux statiques de data/products.js,
  categories.js et brands.js. Meme principe que admin/assets/js/api.js :
  centraliser l'URL de base et la gestion des erreurs pour ne pas les
  repeter dans chaque page.
*/

import { API_BASE_URL, normalizeApiAssetUrls } from '../config/apiBase.js?v=4';

export class ApiRequestError extends Error {
  constructor(message, status = 0, code = 'API_ERROR', requestUrl = '') {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
    this.requestUrl = requestUrl;
  }
}

async function request(path, options = {}) {
  const requestUrl = `${API_BASE_URL}${path}`;
  let response;
  try {
    response = await fetch(requestUrl, {
      signal: AbortSignal.timeout(15000),
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...options.headers },
      ...options,
    });
  } catch (error) {
    throw new ApiRequestError(
      'Impossible de joindre le serveur.',
      0,
      'NETWORK_ERROR',
      requestUrl,
    );
  }

  const isJsonResponse = response.headers.get('content-type')?.includes('application/json');
  const body = isJsonResponse ? await response.json().catch(() => ({})) : {};

  if (response.ok && (!isJsonResponse || body.success !== true)) {
    throw new ApiRequestError('Réponse du serveur invalide.', response.status, 'INVALID_RESPONSE', requestUrl);
  }

  if (!response.ok) {
    const isRealApiNotFound = response.status === 404
      && isJsonResponse
      && body.success === false;
    throw new ApiRequestError(
      body.message || `Erreur ${response.status}`,
      response.status,
      isRealApiNotFound ? 'NOT_FOUND' : 'HTTP_ERROR',
      requestUrl,
    );
  }

  return normalizeApiAssetUrls(body.data);
}

const api = {
  get: (path) => request(path),
  put: (path, data) => request(path, { method: 'PUT', body: JSON.stringify(data) }),
  post: (path, data) => request(path, { method: 'POST', body: JSON.stringify(data) }),
};

export default api;
