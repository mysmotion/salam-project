/*
  SCRIPT DE PAGE : marques.js — PHASE 12
  ----------------------------------
  Liste toutes les marques distribuees, avec un lien vers le catalogue
  filtre sur cette marque. Le nombre de produits est calcule cote SQL
  (voir brandModel.findAll).
*/

import { fetchBrands } from '../data/brands.js?v=3';
import { escapeHtml } from '../utils/escapeHtml.js';
import { loadingState, errorState, bindPageRetry } from '../utils/states.js';

function renderBrandCard(brand, index) {
  const initials = brand.name.slice(0, 2).toUpperCase();

  return `
    <article class="brand-card" data-index="${String(index + 1).padStart(2, '0')}">
      <span class="brand-card__logo">${escapeHtml(initials)}</span>
      <h3 class="brand-card__name">${escapeHtml(brand.name)}</h3>
      <p>${escapeHtml(brand.description)}</p>
      <span class="filter-checkbox__count">${Number(brand.product_count) || 0} produit${brand.product_count > 1 ? 's' : ''}</span>
      <a href="produits.html?marque=${encodeURIComponent(brand.slug)}" class="brand-card__link">Voir les produits →</a>
    </article>
  `;
}

document.addEventListener('DOMContentLoaded', async () => {
  const grid = document.getElementById('brandsGrid');
  grid.innerHTML = loadingState('Chargement des marques…');
  try {
    const brands = await fetchBrands();
    grid.innerHTML = brands.length
      ? brands.map(renderBrandCard).join('')
      : '<p class="empty-state">Aucune marque n’est disponible pour le moment.</p>';
  } catch (error) {
    grid.innerHTML = errorState('Impossible de charger les marques pour le moment. Vérifiez votre connexion et réessayez.');
    bindPageRetry(grid);
  }
});
