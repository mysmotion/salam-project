/*
  CONTROLLER : cartController.js
  ----------------------------------
  Le panier reste gere cote client (localStorage, voir frontend
  assets/js/modules/cart.js) : pas de session panier stockee en base.
  Cette route sert a REVALIDER un panier client par rapport aux
  donnees reelles de la base (prix et stock a jour), avant d'afficher
  le panier ou de passer au paiement — utile si un produit a change de
  prix ou de stock depuis que le client l'a ajoute a son panier.
*/

const asyncHandler = require('../utils/asyncHandler');
const productModel = require('../models/productModel');

function computeFinalPrice(product) {
  if (!product.discount_percent) return Number(product.price);
  return Math.round(Number(product.price) * (1 - product.discount_percent / 100));
}

const validateCart = asyncHandler(async (req, res) => {
  const { items } = req.body;

  const validatedItems = [];
  for (const line of items || []) {
    // New cart entries carry the stable MySQL ID. Slug lookup is retained
    // only to migrate carts saved before the ID-based product-detail flow.
    const product = line.id
      ? await productModel.findById(line.id)
      : await productModel.findBySlug(line.slug);

    if (!product) {
      validatedItems.push({ id: line.id || null, slug: line.slug, valid: false, reason: 'Produit introuvable.' });
      continue;
    }

    const currentPrice = computeFinalPrice(product);
    const availableQuantity = Math.min(line.quantity, product.stock);

    validatedItems.push({
      id: product.id,
      slug: product.slug,
      name: product.name,
      image: product.image_url,
      valid: product.stock > 0,
      priceChanged: currentPrice !== line.price,
      requestedQuantity: line.quantity,
      availableQuantity,
      price: currentPrice,
      stock: product.stock,
      lineTotal: currentPrice * availableQuantity,
    });
  }

  const subtotal = validatedItems.reduce((sum, item) => sum + (item.lineTotal || 0), 0);
  const shippingCost = null;

  res.json({
    success: true,
    data: {
      items: validatedItems,
      subtotal,
      shippingCost,
      total: subtotal,
      deliveryPolicy: { Casablanca: 0, autresVilles: 50, currency: 'MAD' },
    },
  });
});

module.exports = { validateCart };
