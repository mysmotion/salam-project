/*
  MODULE : cart.js
  ----------------------------------
  Gere le panier d'achat cote client, stocke dans le localStorage du
  navigateur (persiste entre les pages et les rechargements, sans
  backend). En Phase 12, on pourra synchroniser ce panier avec une
  table "cart" cote serveur pour les utilisateurs connectes, mais la
  logique metier (add/remove/update) restera la meme.

  Forme d'une ligne de panier : { id, slug, name, price, image, quantity }
  On ne stocke QUE ce qui est necessaire a l'affichage du panier, pas
  tout l'objet produit (evite la duplication et les incoherences si
  le catalogue change).
*/

const CART_STORAGE_KEY = 'salamvision_cart';

function readCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.slug === 'string' && item.slug.trim())
      .map((item) => ({
        id: Number.isSafeInteger(Number(item.id)) && Number(item.id) > 0 ? Number(item.id) : null,
        slug: item.slug.trim(),
        name: String(item.name || ''),
        price: Math.max(0, Number(item.price) || 0),
        image: String(item.image || ''),
        stock: Math.min(99, Math.max(0, Number.parseInt(item.stock ?? 99, 10) || 0)),
        quantity: Math.min(
          Math.min(99, Math.max(1, Number.parseInt(item.stock, 10) || 99)),
          Math.max(1, Number.parseInt(item.quantity, 10) || 1)
        ),
      }));
  } catch (error) {
    console.error('Panier illisible, reinitialisation.', error);
    return [];
  }
}

function writeCart(items) {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  // Permet a d'autres parties de la page (badge navbar, mini-panier) de
  // reagir immediatement a un changement de panier sans recharger la page.
  window.dispatchEvent(new CustomEvent('cart:updated', { detail: { items } }));
}

export function getCart() {
  return readCart();
}

export function addToCart(product, quantity = 1) {
  const items = readCart();
  const available = Math.min(99, Math.max(0, Number.parseInt(product.stock ?? 99, 10) || 0));
  if (!available) return items;
  quantity = Math.min(available, Math.max(1, Number.parseInt(quantity, 10) || 1));
  const productId = Number(product.id);
  const existing = items.find((item) => (
    Number.isSafeInteger(productId) && productId > 0
      ? item.id === productId
      : item.slug === product.slug
  ));
  const maximum = available;

  if (existing) {
    existing.stock = maximum;
    existing.quantity = Math.min(maximum, existing.quantity + quantity);
  } else {
    items.push({
      id: Number.isSafeInteger(productId) && productId > 0 ? productId : null,
      slug: product.slug,
      name: product.name,
      price: product.price,
      image: product.images?.[0] ?? '',
      stock: maximum,
      quantity: Math.min(maximum, quantity),
    });
  }

  writeCart(items);
  return items;
}

export function removeFromCart(slug) {
  const items = readCart().filter((item) => item.slug !== slug);
  writeCart(items);
  return items;
}

export function updateQuantity(slug, quantity) {
  const items = readCart();
  const item = items.find((entry) => entry.slug === slug);
  if (!item) return items;

  if (quantity <= 0) {
    return removeFromCart(slug);
  }

  const maximum = Math.min(99, Math.max(1, Number.parseInt(item.stock, 10) || 99));
  item.quantity = Math.min(maximum, Math.max(1, Number.parseInt(quantity, 10) || 1));
  writeCart(items);
  return items;
}

export function clearCart() {
  writeCart([]);
}

export function replaceCart(items) {
  const normalized = Array.isArray(items) ? items : [];
  writeCart(normalized);
  return readCart();
}

export function getCartCount() {
  return readCart().reduce((total, item) => total + item.quantity, 0);
}

export function getCartTotal() {
  return readCart().reduce((total, item) => total + item.price * item.quantity, 0);
}

const FREE_SHIPPING_THRESHOLD = 500;
const FLAT_SHIPPING_COST = 39;

/** Livraison gratuite au-dela d'un certain montant, sinon frais fixes. */
export function getShippingCost(subtotal) {
  if (subtotal === 0) return 0;
  return subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : FLAT_SHIPPING_COST;
}

export function getCartGrandTotal() {
  const subtotal = getCartTotal();
  return subtotal + getShippingCost(subtotal);
}
