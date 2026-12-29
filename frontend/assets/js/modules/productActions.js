/*
  MODULE : productActions.js
  ----------------------------------
  Gere les actions produit communes a toutes les pages (accueil,
  catalogue, categorie, marque, detail...) : ajout au panier et
  favoris (wishlist visuelle).

  Technique cle : la DELEGATION D'EVENEMENTS. Plutot que d'attacher un
  addEventListener a chaque bouton "Ajouter au panier" (il peut y en
  avoir des dizaines, et certains sont ajoutes dynamiquement apres coup
  via renderProductCard), on ecoute les clics sur tout le document et on
  verifie, a chaque clic, si l'element clique correspond a un bouton
  d'action grace a closest(). Un seul listener suffit pour toute la page.

  PHASE 12 : ce module ne cherche plus le produit dans un tableau
  global (qui n'existe plus, les donnees venant desormais de l'API) —
  toutes les infos necessaires (nom, prix final, image) sont deja
  presentes en attributs data-* sur le bouton lui-meme, ecrits par
  productCard.js ou pages/produit.js au moment du rendu.
*/

import { addToCart } from './cart.js?v=3';
import { showToast } from './toast.js';

const FAVORITES_STORAGE_KEY = 'salamvision_favorites';

function readFavorites() {
  try {
    const stored = JSON.parse(localStorage.getItem(FAVORITES_STORAGE_KEY) || '[]');
    return new Set(Array.isArray(stored) ? stored : []);
  } catch {
    return new Set();
  }
}

export function isFavorite(slug) {
  return readFavorites().has(slug);
}

function toggleFavorite(button) {
  const slug = button.dataset.wishlistBtn;
  if (!slug) return;

  const favorites = readFavorites();
  const isActive = !favorites.has(slug);
  isActive ? favorites.add(slug) : favorites.delete(slug);

  try {
    localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify([...favorites]));
  } catch {
    // The visual state remains useful when storage is unavailable.
  }

  button.classList.toggle('is-active', isActive);
  button.setAttribute('aria-pressed', String(isActive));
  button.setAttribute('aria-label', isActive ? 'Retirer des favoris' : 'Ajouter aux favoris');
  showToast(isActive ? 'Produit ajouté aux favoris.' : 'Produit retiré des favoris.');
}

export function initProductActions() {
  document.addEventListener('click', (event) => {
    const addToCartBtn = event.target.closest('[data-add-to-cart]');
    if (addToCartBtn) {
      event.preventDefault();
      handleAddToCart(addToCartBtn);
      return;
    }

    const wishlistBtn = event.target.closest('[data-wishlist-btn]');
    if (wishlistBtn) {
      event.preventDefault();
      toggleFavorite(wishlistBtn);
    }
  });
}

function handleAddToCart(button) {
  const { addToCart: slug, productId, productName, productPrice, productImage, productStock } = button.dataset;
  const id = Number(productId);
  if (!slug || !Number.isSafeInteger(id) || id < 1) return;

  const quantityInput = button.closest('.product-info')?.querySelector('#productQuantity');
  const requestedQuantity = quantityInput ? Math.max(1, parseInt(quantityInput.value, 10) || 1) : 1;
  const stock = Math.max(0, Number(productStock ?? 0) || 0);
  const quantity = Math.min(requestedQuantity, stock);

  if (quantity <= 0) {
    showToast('Ce produit est actuellement indisponible.');
    return;
  }

  if (quantityInput && quantity !== requestedQuantity) {
    quantityInput.value = quantity;
    showToast(`Quantité ajustée au stock disponible (${quantity}).`);
  }

  try {
    addToCart({ id, slug, name: productName, price: Number(productPrice), images: [productImage], stock }, quantity);
  } catch {
    showToast('Impossible de sauvegarder le panier. Autorisez le stockage du navigateur puis réessayez.');
    return;
  }
  showToast(`${productName} ajouté au panier`);

  button.classList.add('is-added');
  setTimeout(() => button.classList.remove('is-added'), 900);
}
