/*
  COMPOSANT : productCard.js
  ----------------------------------
  Fabrique le HTML d'une carte produit. C'est LE composant le plus
  reutilise du site : page d'accueil (produits vedettes), catalogue,
  page categorie, page marque et resultats de recherche.

  Centraliser ce rendu ici garantit que toutes les cartes produits du
  site sont strictement identiques (memes classes CSS, meme structure)
  et evite de dupliquer ce HTML dans 6 fichiers differents.

  "basePath" permet de reutiliser ce composant depuis des pages situees
  a des profondeurs differentes dans l'arborescence :
  - depuis frontend/index.html         -> basePath = 'pages/'
  - depuis frontend/pages/produits.html -> basePath = ''

  PHASE 12 : le produit recu ici vient directement de l'API (voir
  data/products.js) et utilise donc les noms de colonnes SQL
  (image_url, discount_percent, review_count, is_new, brand_name...)
  plutot que les noms camelCase du precedent tableau statique. Le prix,
  le nom et l'image sont aussi recopies en attributs data-* sur le
  bouton "Ajouter au panier" : ca evite a productActions.js d'avoir a
  re-interroger l'API pour savoir quoi ajouter au panier.
*/

import { getFinalPrice, getAvailability } from '../data/products.js?v=3';
import { renderIcon } from '../utils/icons.js';
import { escapeHtml, safeUrl } from '../utils/escapeHtml.js';
import { isFavorite } from '../modules/productActions.js?v=3';

export function renderProductCard(product, { basePath = '' } = {}) {
  const productId = Number(product.id);
  const hasValidId = Number.isSafeInteger(productId) && productId > 0;
  const finalPrice = getFinalPrice(product);
  const hasDiscount = product.discount_percent > 0;
  const availability = getAvailability(product.stock);
  const detailUrl = hasValidId
    ? `${basePath}produit.html?id=${encodeURIComponent(String(productId))}`
    : `${basePath}produits.html`;
  const isOutOfStock = product.stock === 0;
  const favorite = isFavorite(product.slug);
  const imageUrl = safeUrl(product.image_url, `${basePath}../assets/images/product-placeholder.svg`);
  const productName = escapeHtml(product.name);
  const productSlug = escapeHtml(product.slug);
  const brandName = escapeHtml(product.brand_name || 'Salam Vision');
  const categoryName = escapeHtml(product.category_label || 'Électroménager');
  const specifications = product.specifications && typeof product.specifications === 'object'
    ? Object.entries(product.specifications).slice(0, 2)
    : [];

  return `
    <article class="product-card" data-product-id="${productId}" data-product-slug="${productSlug}">
      <a href="${detailUrl}" class="product-card__media">
        ${product.is_new ? '<span class="product-card__tag product-card__tag--new">Nouveau</span>' : ''}
        ${hasDiscount ? `<span class="product-card__tag product-card__tag--discount">-${product.discount_percent}%</span>` : ''}
        <img src="${imageUrl}" alt="${productName}" loading="lazy" width="700" height="700" />
      </a>

      <button class="product-card__wishlist${favorite ? ' is-active' : ''}" aria-label="${favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}" aria-pressed="${favorite}" data-wishlist-btn="${productSlug}">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.6l-1-1a5.5 5.5 0 00-7.8 7.8l1 1L12 21l7.8-7.8 1-1a5.5 5.5 0 000-7.8z"/></svg>
      </button>

      <div class="product-card__body">
        <span class="product-card__brand">${categoryName} · ${brandName}</span>
        <a href="${detailUrl}" class="product-card__name">${productName}</a>

        ${specifications.length ? `
          <ul class="product-card__specs" aria-label="Caractéristiques principales">
            ${specifications.map(([label, value]) => `<li><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></li>`).join('')}
          </ul>
        ` : ''}

        <div class="product-card__meta">
          <div class="product-card__rating" aria-label="Note ${Number(product.rating).toFixed(1)} sur 5">
            ${renderIcon('star', { size: 14, className: 'product-card__star' })}
            <span>${Number(product.rating).toFixed(1)}</span>
            <span class="product-card__reviews">(${Number(product.review_count) || 0})</span>
          </div>
          <span class="product-card__availability product-card__availability--${availability.code}">${escapeHtml(availability.label)}</span>
        </div>

        <div class="product-card__purchase">
          <span>
            <span class="product-card__price">${finalPrice.toLocaleString('fr-FR')} DH</span>
            ${hasDiscount ? `<span class="product-card__price-old">${Number(product.price).toLocaleString('fr-FR')} DH</span>` : ''}
          </span>
          <button
            class="btn btn--primary product-card__add-btn"
            data-add-to-cart="${productSlug}"
            data-product-id="${hasValidId ? productId : ''}"
            data-product-name="${productName}"
            data-product-price="${finalPrice}"
            data-product-image="${imageUrl}"
            data-product-stock="${Number(product.stock) || 0}"
            ${isOutOfStock || !hasValidId ? 'disabled' : ''}
          >
            ${renderIcon('cart', { size: 15 })}
            ${isOutOfStock ? 'Indisponible' : 'Ajouter'}
          </button>
        </div>
      </div>
    </article>
  `;
}
