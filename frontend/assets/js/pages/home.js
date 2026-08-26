/*
  SCRIPT DE PAGE : home.js
  ----------------------------------
  Contrairement a main.js (comportements globaux presents sur TOUTES
  les pages : navbar, animations, panier...), ce fichier ne contient
  que la logique propre a la page d'accueil : injecter les categories
  et les produits vedettes dans le DOM.

  PHASE 12 : les donnees viennent maintenant de l'API (fetchCategories,
  fetchFeaturedProducts dans data/*.js) plutot que de tableaux
  statiques — d'ou les "await" et la fonction async ci-dessous.
*/

import { fetchCategories } from '../data/categories.js';
import { fetchBrands } from '../data/brands.js';
import { fetchFeaturedProducts, fetchDiscountedProducts, fetchProducts, getFinalPrice } from '../data/products.js';
import { renderProductCard } from '../components/productCard.js';
import { renderIcon } from '../utils/icons.js';
import { escapeHtml, safeUrl } from '../utils/escapeHtml.js';
import { loadingState, errorState, bindPageRetry } from '../utils/states.js';

const CATEGORY_IMAGES = {
  refrigerateurs: 'assets/images/products/refrigerateur-combine-no-frost-450l-polara.svg',
  'lave-linge': 'assets/images/products/lave-linge-hublot-8kg-1200trs-lumina.svg',
  climatiseurs: 'assets/images/products/climatiseur-split-inverter-12000btu-aeris.svg',
  televiseurs: 'assets/images/products/televiseur-oled-65-b5-webos-lg.webp',
  'micro-ondes': 'assets/images/products/micro-ondes-combine-32l-culina.svg',
  fours: 'assets/images/products/four-encastrable-chaleur-tournante-72l-culina.svg',
  aspirateurs: 'assets/images/products/aspirateur-robot-connecte-lumina.svg',
  'lave-vaisselle': 'assets/images/products/lave-vaisselle-encastrable-12-couverts-lumina.svg',
  'machines-a-cafe': 'assets/images/products/machine-a-cafe-expresso-automatique-culina.svg',
  ventilateurs: 'assets/images/products/ventilateur-colonne-3-vitesses-aeris.svg',
  'petit-electromenager': 'assets/images/products/blender-robot-multifonction-1200w-culina.svg',
  electronique: 'assets/images/products/enceinte-bluetooth-portable-novara.svg',
};

/* La premiere tuile (celle avec le plus de produits) occupe 2x2 dans
   la grille : une vraie categorie vedette plutot que 6 cases identiques. */
function renderCategoryTile(category, isFeatured, index) {
  const slug = encodeURIComponent(category.slug);
  const image = CATEGORY_IMAGES[category.slug];
  return `
    <a href="pages/produits.html?categorie=${slug}" class="category-tile${isFeatured ? ' category-tile--featured' : ''}" style="--tile-index:${index}">
      <span class="category-tile__visual">
        ${image ? `<img src="${image}" alt="" width="800" height="800" loading="lazy" />` : renderIcon(category.icon, { size: 38 })}
      </span>
      <span class="category-tile__content">
        <span class="category-tile__index">${String(index + 1).padStart(2, '0')}</span>
        <span class="category-tile__label">${escapeHtml(category.label)}</span>
        <span class="category-tile__count">${Number(category.product_count) || 0} produit${category.product_count > 1 ? 's' : ''}</span>
        <span class="category-tile__arrow" aria-hidden="true">↗</span>
      </span>
    </a>
  `;
}

async function initCategoriesShowcase() {
  const grid = document.getElementById('categoriesGrid');
  if (!grid) return;
  grid.innerHTML = loadingState('Chargement des catégories…');
  try {
    const categories = await fetchCategories();
    const sorted = [...categories].sort((a, b) => b.product_count - a.product_count);
    grid.innerHTML = sorted.map((cat, index) => renderCategoryTile(cat, index === 0, index)).join('');
  } catch (error) {
    // Sans ce filet, un backend injoignable laisserait cette section
    // silencieusement vide, sans aucune indication du probleme.
    grid.innerHTML = errorState('Impossible de charger les catégories pour le moment.');
    bindPageRetry(grid);
  }
}

function setMetric(id, value) {
  const element = document.getElementById(id);
  if (!element) return;
  element.dataset.count = String(Number(value) || 0);
  element.textContent = '0';
}

async function initHomeMetrics() {
  try {
    const [products, categories, brands, featured] = await Promise.all([
      fetchProducts({ taille: 1 }),
      fetchCategories(),
      fetchBrands(),
      fetchFeaturedProducts(),
    ]);

    setMetric('heroProductCount', products.total);
    setMetric('heroVisualCount', products.total);
    setMetric('homeStatProducts', products.total);
    setMetric('homeStatCategories', categories.length);
    setMetric('homeStatBrands', brands.length);
    setMetric('homeStatFeatured', featured.length);
  } catch {
    ['heroProductCount', 'heroVisualCount', 'homeStatProducts', 'homeStatCategories', 'homeStatBrands', 'homeStatFeatured']
      .forEach((id) => {
        const element = document.getElementById(id);
        if (element) element.textContent = '—';
      });
  }
}

async function initHomePromotion() {
  const section = document.getElementById('homePromotion');
  if (!section) return;

  try {
    const products = await fetchDiscountedProducts();
    const product = products[0];
    if (!product) {
      section.hidden = true;
      return;
    }

    const finalPrice = getFinalPrice(product);
    const productName = escapeHtml(product.name);
    const image = safeUrl(product.image_url, 'assets/images/favicon.svg');
    section.innerHTML = `
      <div class="promo-stage__content">
        <span class="promo-stage__eyebrow">Offre active · -${Number(product.discount_percent)}%</span>
        <h2>${productName}</h2>
        <p>${escapeHtml(product.short_description || 'Une offre issue du catalogue Salam Vision, dans la limite du stock disponible.')}</p>
        <div class="promo-stage__price">
          <strong>${finalPrice.toLocaleString('fr-FR')} DH</strong>
          <span>${Number(product.price).toLocaleString('fr-FR')} DH</span>
        </div>
        <a href="pages/produit.html?slug=${encodeURIComponent(product.slug)}" class="btn btn--primary">Voir l'offre <span aria-hidden="true">↗</span></a>
      </div>
      <div class="promo-stage__visual">
        <span class="promo-stage__discount">-${Number(product.discount_percent)}%</span>
        <span class="promo-stage__ring"></span>
        <img src="${image}" alt="${productName}" width="800" height="800" loading="lazy" />
      </div>
    `;
  } catch {
    section.innerHTML = errorState('Impossible de charger l’offre du moment pour l’instant.');
  }
}

/* ---------- Pilules "Most popular / New in stock / Top rated" :
   un seul tri/filtre applique cote client sur la liste deja recuperee
   (pas de nouvel appel reseau par pilule, la liste "vedette" est courte). ---------- */
const SORTERS = {
  popular: (list) => [...list].sort((a, b) => b.review_count - a.review_count),
  new: (list) => [...list].filter((p) => p.is_new),
  top: (list) => [...list].sort((a, b) => Number(b.rating) - Number(a.rating)),
};

async function initFeaturedProducts() {
  const grid = document.getElementById('featuredProductsGrid');
  const pills = document.querySelectorAll('[data-product-filter]');
  if (!grid) return;
  grid.innerHTML = loadingState('Chargement de la sélection…');

  let featured = [];

  const render = (list) => {
    grid.innerHTML = list.length
      ? list.map((product) => renderProductCard(product, { basePath: 'pages/' })).join('')
      : '<p class="fetch-error">Aucun produit ne correspond à ce filtre pour le moment.</p>';
  };

  try {
    featured = await fetchFeaturedProducts();
    render(SORTERS.popular(featured));
  } catch (error) {
    grid.innerHTML = errorState('Impossible de charger les produits pour le moment. Vérifiez votre connexion et réessayez.');
    bindPageRetry(grid);
    return;
  }

  pills.forEach((pill) => {
    pill.addEventListener('click', () => {
      pills.forEach((p) => p.classList.remove('is-active'));
      pill.classList.add('is-active');
      const sorter = SORTERS[pill.dataset.productFilter] || SORTERS.popular;
      render(sorter(featured));
    });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initCategoriesShowcase();
  initFeaturedProducts();
  initHomeMetrics();
  initHomePromotion();
});
