/*
  SCRIPT DE PAGE : produit.js (fiche produit) — PHASE 12
  ----------------------------------
  Le HTML ne contient que la structure (containers vides avec des id) ;
  ce script la remplit a partir du produit renvoye par l'API pour le
  véritable identifiant MySQL présent dans l'URL (produit.html?id=...).
  L'API renvoie déjà
  la categorie, la marque ET les produits similaires en une seule
  requete (voir productController.getProductById), ce qui evite
  plusieurs allers-retours reseau.
*/

import { fetchProductById, resolveProductIdBySlug, getFinalPrice, getAvailability } from '../data/products.js?v=3';
import { renderProductCard } from '../components/productCard.js?v=3';
import { renderIcon } from '../utils/icons.js';
import { escapeHtml, safeUrl } from '../utils/escapeHtml.js';
import { loadingState, errorState, bindPageRetry } from '../utils/states.js';

function getIdFromUrl() {
  const rawId = new URLSearchParams(window.location.search).get('id');
  if (!rawId || !/^\d+$/.test(rawId)) return null;

  const id = Number(rawId);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function getLegacySlugFromUrl() {
  const params = new URLSearchParams(window.location.search);
  if (params.has('id')) return null;

  const slug = params.get('slug')?.trim();
  return slug || null;
}

function redirectToCanonicalProduct(id) {
  const canonicalUrl = new URL(window.location.href);
  canonicalUrl.search = '';
  canonicalUrl.searchParams.set('id', String(id));
  window.location.replace(canonicalUrl.href);
}

function renderStars(rating) {
  const fullStars = Math.round(rating);
  return Array.from({ length: 5 }, (_, i) => (i < fullStars ? '★' : '☆')).join('');
}

function renderNotFound() {
  document.getElementById('productDetailRoot').innerHTML = `
    <div class="section" style="text-align:center; padding-block: var(--space-9);">
      <h1>Produit introuvable</h1>
      <p>Ce produit n'existe plus ou l'adresse est incorrecte.</p>
      <a href="produits.html" class="btn btn--primary" style="margin-top: var(--space-5); display:inline-flex;">Retour au catalogue</a>
    </div>
  `;
}

function renderInvalidProductId() {
  document.getElementById('productDetailRoot').innerHTML = `
    <div class="section" style="text-align:center; padding-block: var(--space-9);">
      <h1>Adresse produit invalide</h1>
      <p>L’identifiant du produit doit être un nombre valide.</p>
      <a href="produits.html" class="btn btn--primary" style="margin-top: var(--space-5); display:inline-flex;">Retour au catalogue</a>
    </div>
  `;
}

function renderLoadError(error) {
  const root = document.getElementById('productDetailRoot');
  const message = error?.status >= 500
    ? 'Le serveur n’a pas pu charger ce produit. Réessayez dans quelques instants.'
    : 'Impossible de charger le produit. Vérifiez la connexion au serveur.';
  root.innerHTML = errorState(message);
  bindPageRetry(root);
}

function renderBreadcrumb(product) {
  document.getElementById('productBreadcrumb').innerHTML = `
    <a href="../index.html">Accueil</a> /
    <a href="produits.html">Produits</a> /
    <a href="produits.html?categorie=${encodeURIComponent(product.category_slug)}">${escapeHtml(product.category_label)}</a> /
    <span>${escapeHtml(product.name)}</span>
  `;
}

function renderGallery(product) {
  const imageUrl = safeUrl(product.image_url, '../assets/images/product-placeholder.svg');
  document.getElementById('galleryMain').innerHTML = `<img src="${imageUrl}" alt="${escapeHtml(product.name)}" id="galleryMainImage" />`;
  document.getElementById('galleryThumbs').innerHTML = '';
}

function renderInfo(product) {
  const finalPrice = getFinalPrice(product);
  const hasDiscount = product.discount_percent > 0;
  const availability = getAvailability(product.stock);
  const productName = escapeHtml(product.name);
  const productSlug = escapeHtml(product.slug);
  const productId = Number(product.id);
  const imageUrl = safeUrl(product.image_url, '../assets/images/product-placeholder.svg');

  document.getElementById('productInfo').innerHTML = `
    <span class="product-info__brand">${escapeHtml(product.brand_name)}</span>
    <h1>${productName}</h1>

    <div class="product-info__rating">
      <span class="stars">${renderStars(product.rating)}</span>
      <span>${Number(product.rating).toFixed(1)} · ${product.review_count} avis</span>
    </div>

    <div class="product-info__price-row">
      <span class="product-info__price">${finalPrice.toLocaleString('fr-FR')} DH</span>
      ${hasDiscount ? `
        <span class="product-info__price-old">${Number(product.price).toLocaleString('fr-FR')} DH</span>
        <span class="product-info__discount-badge">-${product.discount_percent}%</span>
      ` : ''}
    </div>

    <p class="product-info__availability product-info__availability--${availability.code}">${escapeHtml(availability.label)}</p>
    <p class="product-info__short-desc">${escapeHtml(product.short_description)}</p>

    <div class="product-info__purchase-row">
      <div class="quantity-selector">
        <button type="button" id="quantityDecrease" aria-label="Diminuer la quantité">−</button>
        <input type="number" id="productQuantity" value="1" min="1" max="${product.stock}" />
        <button type="button" id="quantityIncrease" aria-label="Augmenter la quantité">+</button>
      </div>

      <button
        class="btn btn--primary"
        data-add-to-cart="${productSlug}"
        data-product-id="${productId}"
        data-product-name="${productName}"
        data-product-price="${finalPrice}"
        data-product-image="${imageUrl}"
        data-product-stock="${Number(product.stock) || 0}"
        ${product.stock === 0 ? 'disabled' : ''}
      >
        ${product.stock === 0 ? 'Indisponible' : 'Ajouter au panier'}
      </button>
    </div>

    <div class="product-info__trust">
      <div class="trust-item">${renderIcon('check', { size: 20 })} Stock contrôlé à la commande</div>
      <div class="trust-item">${renderIcon('shield', { size: 20 })} Prix recalculé par le serveur</div>
      <div class="trust-item">${renderIcon('check', { size: 20 })} Paiement à la livraison</div>
    </div>
  `;

  document.getElementById('quantityDecrease').addEventListener('click', () => adjustQuantity(-1, product.stock));
  document.getElementById('quantityIncrease').addEventListener('click', () => adjustQuantity(1, product.stock));
}

function adjustQuantity(delta, maxStock) {
  const input = document.getElementById('productQuantity');
  const next = Math.min(maxStock, Math.max(1, (parseInt(input.value, 10) || 1) + delta));
  input.value = next;
}

function renderTabs(product) {
  document.getElementById('descriptionPanel').innerHTML = `<p>${escapeHtml(product.description)}</p>`;

  const officialDetails = Object.keys(product.specifications || {}).length
    ? Object.entries(product.specifications)
    : [
      ['Marque', product.brand_name],
      ['Catégorie', product.category_label],
      ['Stock disponible', `${Number(product.stock)} unité${Number(product.stock) > 1 ? 's' : ''}`],
    ];
  const specsRows = officialDetails
    .map(([label, value]) => `<tr><td>${escapeHtml(label)}</td><td>${escapeHtml(value)}</td></tr>`)
    .join('');
  document.getElementById('specsPanel').innerHTML = `<table class="spec-table"><tbody>${specsRows}</tbody></table>`;

  document.getElementById('reviewsPanel').innerHTML = `
    <div class="reviews-summary">
      <span class="reviews-summary__score">${Number(product.rating).toFixed(1)}</span>
      <div>
        <div class="stars" style="color:var(--accent-warm);">${renderStars(product.rating)}</div>
        <p>${Number(product.review_count) || 0} évaluations renseignées dans le catalogue</p>
      </div>
    </div>
    <p>La publication d'un nouvel avis n'est pas disponible sans compte client.</p>
  `;

  document.getElementById('productTabsNav').addEventListener('click', (event) => {
    const button = event.target.closest('button[data-tab]');
    if (!button) return;

    document.querySelectorAll('.product-tabs__nav button').forEach((btn) => btn.classList.remove('is-active'));
    document.querySelectorAll('.product-tabs__panel').forEach((panel) => panel.classList.remove('is-active'));

    button.classList.add('is-active');
    document.getElementById(button.dataset.tab).classList.add('is-active');
  });
}

function renderRelatedProducts(product) {
  const related = product.related || [];
  const container = document.getElementById('relatedProductsGrid');

  if (related.length === 0) {
    document.getElementById('relatedProductsSection').style.display = 'none';
    return;
  }
  container.innerHTML = related.map((entry) => renderProductCard(entry, { basePath: '' })).join('');
}

async function init() {
  const params = new URLSearchParams(window.location.search);
  const id = getIdFromUrl();
  document.getElementById('productDetailRoot').innerHTML = loadingState('Chargement du produit…');

  if (!id) {
    const legacySlug = getLegacySlugFromUrl();
    if (legacySlug) {
      try {
        const canonicalId = await resolveProductIdBySlug(legacySlug);
        if (canonicalId) {
          redirectToCanonicalProduct(canonicalId);
          return;
        }
      } catch (error) {
        renderLoadError(error);
        return;
      }
    }

    if (params.has('id') || !legacySlug) renderInvalidProductId();
    else renderNotFound();
    return;
  }

  let product;
  try {
    product = await fetchProductById(id);
  } catch (error) {
    renderLoadError(error);
    return;
  }

  if (!product) {
    renderNotFound();
    return;
  }

  document.title = `${product.name} | Salam Vision`;

  // Restore the static page structure after the temporary loading state.
  document.getElementById('productDetailRoot').innerHTML = `
    <nav class="shop-breadcrumb" id="productBreadcrumb" aria-label="Fil d'Ariane"></nav>
    <section class="product-detail">
      <div class="product-gallery">
        <div class="product-gallery__main" id="galleryMain"></div>
        <div class="product-gallery__thumbs" id="galleryThumbs"></div>
      </div>
      <div class="product-info" id="productInfo"></div>
    </section>
    <section class="product-tabs">
      <div class="product-tabs__nav" id="productTabsNav">
        <button class="is-active" data-tab="descriptionPanel">Description</button>
        <button data-tab="specsPanel">Spécifications</button>
        <button data-tab="reviewsPanel">Avis clients</button>
      </div>
      <div class="product-tabs__panel is-active" id="descriptionPanel"></div>
      <div class="product-tabs__panel" id="specsPanel"></div>
      <div class="product-tabs__panel" id="reviewsPanel"></div>
    </section>
    <section class="related-products" id="relatedProductsSection">
      <div class="section-header">
        <div class="section-header__text"><span class="eyebrow">À comparer</span><h2>Produits similaires</h2></div>
      </div>
      <div class="product-grid" id="relatedProductsGrid"></div>
    </section>
  `;

  renderBreadcrumb(product);
  renderGallery(product);
  renderInfo(product);
  renderTabs(product);
  renderRelatedProducts(product);
}

document.addEventListener('DOMContentLoaded', init);
