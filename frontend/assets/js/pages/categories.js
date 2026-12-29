/*
  SCRIPT DE PAGE : categories.js — PHASE 12
  ----------------------------------
  Affiche toutes les categories avec leur description et le nombre de
  produits disponibles (compte calcule cote SQL, voir
  categoryModel.findAll), chaque carte menant au catalogue filtre.
*/

import { fetchCategories } from '../data/categories.js?v=3';
import { renderIcon } from '../utils/icons.js';
import { escapeHtml } from '../utils/escapeHtml.js';
import { loadingState, errorState, bindPageRetry } from '../utils/states.js';

function renderCategoryCard(category, index) {
  return `
    <a href="produits.html?categorie=${encodeURIComponent(category.slug)}" class="category-card" data-index="${String(index + 1).padStart(2, '0')}">
      <span class="category-card__icon">${renderIcon(category.icon, { size: 28 })}</span>
      <span class="category-card__label">${escapeHtml(category.label)}</span>
      <span class="category-card__desc">${escapeHtml(category.description)}</span>
      <span class="filter-checkbox__count">${Number(category.product_count) || 0} produit${category.product_count > 1 ? 's' : ''}</span>
    </a>
  `;
}

document.addEventListener('DOMContentLoaded', async () => {
  const grid = document.getElementById('categoriesFullGrid');
  grid.innerHTML = loadingState('Chargement des catégories…');
  try {
    const categories = await fetchCategories();
    grid.innerHTML = categories.length
      ? categories.map(renderCategoryCard).join('')
      : '<p class="empty-state">Aucune catégorie n’est disponible pour le moment.</p>';
  } catch (error) {
    grid.innerHTML = errorState('Impossible de charger les catégories pour le moment. Vérifiez votre connexion et réessayez.');
    bindPageRetry(grid);
  }
});
