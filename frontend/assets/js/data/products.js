/*
  DONNEES : products.js — PHASE 12 (branche sur l'API reelle)
  ----------------------------------
  Jusqu'a la Phase 11, ce fichier exportait un tableau statique de 31
  produits codes en dur (voir l'historique Git). Il expose maintenant
  des fonctions qui appellent l'API Express (routes/productRoutes.js),
  laquelle lit les VRAIES donnees dans MySQL.

  Les pages qui consomment ces fonctions (pages/home.js, produits.js et
  produit.js) ont ete adaptees pour les appeler avec
  "await" au lieu de lire un tableau synchrone — c'est la seule
  difference structurelle qu'impose le passage au backend.

  getFinalPrice() et getAvailability() restent des fonctions PURES
  (aucun appel reseau) : elles savent juste calculer un prix remise ou
  un libelle de stock a partir d'un objet produit deja recupere.
*/

import api from '../services/api.js?v=3';

export function getFinalPrice(product) {
  const price = Number(product.price);
  if (!product.discount_percent) return price;
  return Math.round(price * (1 - product.discount_percent / 100));
}

export function getAvailability(stock) {
  if (stock <= 0) return { code: 'rupture', label: 'Rupture de stock' };
  if (stock <= 4) return { code: 'stock_faible', label: `Plus que ${stock} en stock` };
  if (stock <= 10) return { code: 'en_stock', label: 'En stock' };
  return { code: 'stock_abondant', label: 'Plus de 10 en stock' };
}

/**
 * Recupere une page de produits filtres/tries.
 * @param {object} filters { categorie, marque, recherche, prixMin, prixMax, enStock, tri, page, taille }
 */
export async function fetchProducts(filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== null && value !== undefined && value !== '') params.set(key, value);
  });
  return api.get(`/products?${params.toString()}`);
}

export async function fetchFeaturedProducts() {
  return api.get('/products/featured');
}

export async function fetchDiscountedProducts() {
  return api.get('/products/discounted');
}

/** Renvoie un produit officiel à partir de son identifiant MySQL réel. */
export async function fetchProductById(id) {
  try {
    return await api.get(`/products/id/${encodeURIComponent(id)}`);
  } catch (error) {
    if (error.code === 'NOT_FOUND') return null;
    throw error;
  }
}

/**
 * Resolves a legacy `?slug=...` URL to its canonical MySQL ID. The returned
 * product is deliberately not used for rendering: the detail page redirects
 * to `?id=...` and fetches the row again through the ID endpoint.
 */
export async function resolveProductIdBySlug(slug) {
  try {
    const product = await api.get(`/products/${encodeURIComponent(slug)}`);
    const id = Number(product?.id);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  } catch (error) {
    if (error.code === 'NOT_FOUND') return null;
    throw error;
  }
}
