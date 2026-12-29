/*
  DONNEES : categories.js — PHASE 12 (branche sur l'API reelle)
  ----------------------------------
  Remplace le tableau statique par un appel a GET /api/categories, qui
  renvoie desormais aussi "product_count" (calcule cote SQL par une
  jointure — voir categoryModel.findAll), affiche sur la page
  categories.html.
*/

import api from '../services/api.js?v=3';

export async function fetchCategories() {
  return api.get('/categories');
}

export async function fetchCategoryBySlug(slug) {
  try {
    return await api.get(`/categories/${encodeURIComponent(slug)}`);
  } catch (error) {
    if (error.status === 404) return null;
    throw error;
  }
}
