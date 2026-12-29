/*
  DONNEES : brands.js — PHASE 12 (branche sur l'API reelle)
  ----------------------------------
  Meme principe que categories.js, applique aux marques
  (GET /api/brands).
*/

import api from '../services/api.js?v=3';

export async function fetchBrands() {
  return api.get('/brands');
}

export async function fetchBrandBySlug(slug) {
  try {
    return await api.get(`/brands/${encodeURIComponent(slug)}`);
  } catch (error) {
    if (error.status === 404) return null;
    throw error;
  }
}
