import { fetchProducts } from '../data/products.js?v=3';
import { fetchCategories } from '../data/categories.js?v=3';
import { escapeHtml } from '../utils/escapeHtml.js';

const CATEGORY_FEATURES = [
  { slug: 'television', label: 'Télévision', eyebrow: 'Image & cinéma', image: 'assets/images/categories/home-television.png', imageAlt: 'Téléviseur Salam Vision' },
  { slug: 'refrigerateur', label: 'Réfrigérateur', eyebrow: 'Fraîcheur au quotidien', image: 'assets/images/categories/home-refrigerateur.png', imageAlt: 'Réfrigérateur Salam Vision' },
  { slug: 'lave-linge', label: 'Lave-linge', eyebrow: 'Entretien du linge', image: 'assets/images/categories/home-lave-linge.png', imageAlt: 'Lave-linge Salam Vision' },
  { slug: 'four', label: 'Cuisine', eyebrow: 'Cuisson & précision', image: 'assets/images/categories/home-cuisine.png', imageAlt: 'Four encastrable Salam Vision' },
];

function formatNumber(value) {
  return Number(value || 0).toLocaleString('fr-FR');
}

function renderCategoryCards(products, categories) {
  const container = document.getElementById('homeCategoryCards');
  if (!container) return;

  const categoryBySlug = new Map(categories.map((category) => [category.slug, category]));
  container.innerHTML = CATEGORY_FEATURES.map((feature) => {
    const category = categoryBySlug.get(feature.slug);
    const count = Number(category?.product_count) || products.filter((item) => item.category_slug === feature.slug).length;

    return `
      <a class="sv-home-category-card" href="pages/produits.html?categorie=${encodeURIComponent(feature.slug)}">
        <span class="sv-home-category-card__media">
          <img src="${feature.image}" alt="${escapeHtml(feature.imageAlt)}" loading="lazy" decoding="async" />
        </span>
        <span class="sv-home-category-card__copy">
          <span>
            <small>${escapeHtml(feature.eyebrow)} · ${formatNumber(count)} produit${count > 1 ? 's' : ''}</small>
            <strong>${escapeHtml(feature.label)}</strong>
          </span>
          <span class="sv-home-category-card__arrow" aria-hidden="true">↗</span>
        </span>
      </a>
    `;
  }).join('');
}

function updateHeroMetrics(products, total) {
  const rated = products.filter((product) => Number(product.rating) > 0 && Number(product.review_count) > 0);
  const reviewCount = rated.reduce((sum, product) => sum + Number(product.review_count), 0);
  const weightedRating = reviewCount
    ? rated.reduce((sum, product) => sum + Number(product.rating) * Number(product.review_count), 0) / reviewCount
    : 0;
  const realImageCount = products.filter((product) => product.image_url).length;

  const productCount = document.getElementById('heroProductCount');
  const rating = document.getElementById('heroRating');
  const reviews = document.getElementById('heroReviewCount');
  if (productCount) productCount.textContent = formatNumber(realImageCount || total);
  if (rating) rating.textContent = weightedRating ? weightedRating.toFixed(1) : '—';
  if (reviews) reviews.textContent = reviewCount ? formatNumber(reviewCount) : '—';
}

async function initHomepageData() {
  try {
    const [catalogue, categories] = await Promise.all([
      fetchProducts({ taille: 200, tri: 'popularite' }),
      fetchCategories(),
    ]);
    const products = catalogue.items || [];
    updateHeroMetrics(products, catalogue.total);
    renderCategoryCards(products, categories || []);
  } catch (error) {
    console.error('Impossible de charger les données de la page d’accueil.', error);
    const container = document.getElementById('homeCategoryCards');
    if (container) {
      container.innerHTML = '<p class="fetch-error">La sélection est momentanément indisponible. Le catalogue complet reste accessible.</p>';
    }
  }
}

initHomepageData();
