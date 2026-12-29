/*
  SCRIPT DE PAGE : panier.js — PHASE 12
  ----------------------------------
  Affiche le contenu du panier (localStorage, voir modules/cart.js),
  permet de modifier les quantites, de retirer un produit, et calcule
  le sous-total, les frais de livraison et le total general.

  Les frais de livraison utilisent desormais les parametres reels du
  site (GET /api/settings), modifiables par l'admin (Phase 11) — plutot
  que le seuil fixe utilise jusqu'a la Phase 5.

  A chaque modification, on ré-affiche entierement le panier a partir
  des donnees a jour (source de verite = localStorage). C'est plus
  simple et plus fiable que d'essayer de mettre a jour manuellement
  chaque ligne du DOM une par une.
*/

import { getCart, updateQuantity, removeFromCart, getCartTotal, replaceCart } from '../modules/cart.js?v=3';
import { renderIcon } from '../utils/icons.js';
import api from '../services/api.js?v=3';
import { escapeHtml, safeUrl } from '../utils/escapeHtml.js';


function formatPrice(value) {
  return `${value.toLocaleString('fr-FR')} DH`;
}

function renderCartItem(item) {
  const slug = escapeHtml(item.slug);
  const name = escapeHtml(item.name);
  const image = safeUrl(item.image, '../assets/images/product-placeholder.svg');
  const detailUrl = item.id
    ? `produit.html?id=${encodeURIComponent(item.id)}`
    : 'produits.html';
  return `
    <div class="cart-item" data-slug="${slug}">
      <div class="cart-item__image"><img src="${image}" alt="${name}" /></div>

      <div class="cart-item__info">
        <a href="${detailUrl}">${name}</a>
        <span class="cart-item__unit-price">${formatPrice(item.price)} / unité</span>
      </div>

      <div class="quantity-selector quantity-selector--small">
        <button type="button" data-decrease="${slug}" aria-label="Diminuer la quantité">−</button>
        <input type="number" value="${item.quantity}" min="1" max="${item.stock || 99}" data-quantity-input="${slug}" aria-label="Quantité pour ${name}" />
        <button type="button" data-increase="${slug}" aria-label="Augmenter la quantité">+</button>
      </div>

      <span class="cart-item__line-total">${formatPrice(item.price * item.quantity)}</span>

      <button class="cart-item__remove" data-remove="${slug}" aria-label="Retirer ${name} du panier">
        ${renderIcon('trash', { size: 18 })}
      </button>
    </div>
  `;
}

function showCartStatus(message, type = 'warning') {
  let status = document.getElementById('cartStatus');
  if (!status) {
    status = document.createElement('p');
    status.id = 'cartStatus';
    status.className = 'cart-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    document.querySelector('.shop-title-block').insertAdjacentElement('afterend', status);
  }
  status.classList.toggle('cart-status--success', type === 'success');
  status.textContent = message;
}

async function validateStoredCart() {
  const currentItems = getCart();
  if (!currentItems.length) return;

  try {
    const result = await api.post('/cart/validate', { items: currentItems });
    const refreshed = currentItems
      .map((item, index) => ({ item, validated: result.items[index] }))
      .filter(({ validated }) => validated?.valid)
      .map(({ validated }) => {
        return {
          id: validated.id,
          slug: validated.slug,
          name: validated.name,
          image: validated.image,
          price: validated.price,
          stock: validated.stock,
          quantity: Math.max(1, validated.availableQuantity),
        };
      });

    const changed = refreshed.length !== currentItems.length
      || refreshed.some((item, index) => item.price !== currentItems[index]?.price || item.quantity !== currentItems[index]?.quantity);
    const removedCount = currentItems.length - refreshed.length;
    replaceCart(refreshed);
    if (removedCount > 0) {
      showCartStatus(
        `${removedCount} produit${removedCount > 1 ? 's ont' : ' a'} été retiré${removedCount > 1 ? 's' : ''} du panier car ${removedCount > 1 ? 'ils ne sont' : 'il n’est'} plus disponible${removedCount > 1 ? 's' : ''}.`,
      );
    } else if (changed) {
      showCartStatus('Le panier a été mis à jour avec les prix et stocks actuels.', 'success');
    }
  } catch {
    showCartStatus('Vérification du stock indisponible. Le panier sera contrôlé de nouveau à la commande.');
  }
}

function render() {
  const items = getCart();
  const cartLayout = document.getElementById('cartLayout');
  const emptyState = document.getElementById('cartEmptyState');

  if (items.length === 0) {
    cartLayout.hidden = true;
    emptyState.hidden = false;
    return;
  }

  cartLayout.hidden = false;
  emptyState.hidden = true;

  document.getElementById('cartItemsList').innerHTML = items.map(renderCartItem).join('');

  const subtotal = getCartTotal();
  document.getElementById('cartSubtotal').textContent = formatPrice(subtotal);
  document.getElementById('cartShipping').textContent = 'Selon la ville';
  document.getElementById('cartTotal').textContent = formatPrice(subtotal);

  const shippingHint = document.getElementById('shippingHint');
  shippingHint.textContent = 'Livraison gratuite à Casablanca ; 50 DH dans les autres villes marocaines.';
  shippingHint.hidden = false;
}

function bindEvents() {
  const list = document.getElementById('cartItemsList');

  list.addEventListener('click', (event) => {
    const decreaseBtn = event.target.closest('[data-decrease]');
    const increaseBtn = event.target.closest('[data-increase]');
    const removeBtn = event.target.closest('[data-remove]');

    if (decreaseBtn) {
      const input = list.querySelector(`[data-quantity-input="${decreaseBtn.dataset.decrease}"]`);
      updateQuantity(decreaseBtn.dataset.decrease, Math.max(1, Number(input.value) - 1));
      render();
    }

    if (increaseBtn) {
      const input = list.querySelector(`[data-quantity-input="${increaseBtn.dataset.increase}"]`);
      updateQuantity(increaseBtn.dataset.increase, Number(input.value) + 1);
      render();
    }

    if (removeBtn) {
      removeFromCart(removeBtn.dataset.remove);
      render();
    }
  });

  list.addEventListener('change', (event) => {
    const input = event.target.closest('[data-quantity-input]');
    if (!input) return;
    const quantity = Math.max(1, parseInt(input.value, 10) || 1);
    updateQuantity(input.dataset.quantityInput, quantity);
    render();
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  await validateStoredCart();
  try {
    // Les frais exacts sont calculés au checkout après le choix de la ville.
  } catch (error) {
    showCartStatus('Impossible de charger les frais de livraison. Rechargez la page pour réessayer.');
  }
  render();
  bindEvents();
});
