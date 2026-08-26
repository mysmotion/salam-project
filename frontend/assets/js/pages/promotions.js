/*
  SCRIPT DE PAGE : promotions.js — PHASE 12
  ----------------------------------
  Affiche uniquement les produits en promotion (discount_percent > 0),
  deja tries par remise decroissante cote serveur
  (voir productModel.findDiscounted).
*/

import { fetchDiscountedProducts } from '../data/products.js';
import { renderProductCard } from '../components/productCard.js';
import { loadingState, errorState, bindPageRetry } from '../utils/states.js';

document.addEventListener('DOMContentLoaded', async () => {
  const grid = document.getElementById('promotionsGrid');
  grid.innerHTML = loadingState('Chargement des promotions…');
  try {
    const discounted = await fetchDiscountedProducts();

    document.getElementById('promotionsCount').textContent =
      `${discounted.length} produit${discounted.length > 1 ? 's' : ''} en promotion`;

    grid.innerHTML = discounted.length
      ? discounted.map((product) => renderProductCard(product, { basePath: '' })).join('')
      : '<p class="empty-state">Aucune promotion n’est disponible pour le moment.</p>';
  } catch (error) {
    document.getElementById('promotionsCount').textContent = '';
    grid.innerHTML = errorState('Impossible de charger les promotions pour le moment. Vérifiez votre connexion et réessayez.');
    bindPageRetry(grid);
  }
});
