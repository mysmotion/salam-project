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
const settingsModel = require('../models/settingsModel');

function computeFinalPrice(product) {
  if (!product.discount_percent) return Number(product.price);
  return Math.round(Number(product.price) * (1 - product.discount_percent / 100));
}

const validateCart = asyncHandler(async (req, res) => {
  const { items } = req.body;
  const settings = await settingsModel.get();

  const validatedItems = [];
  for (const line of items || []) {
    const product = await productModel.findBySlug(line.slug);

    if (!product) {
      validatedItems.push({ slug: line.slug, valid: false, reason: 'Produit introuvable.' });
      continue;
    }

    const currentPrice = computeFinalPrice(product);
    const availableQuantity = Math.min(line.quantity, product.stock);

    validatedItems.push({
      slug: line.slug,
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
  const shippingCost = subtotal >= settings.free_shipping_threshold ? 0 : Number(settings.flat_shipping_cost);

  res.json({
    success: true,
    data: {
      items: validatedItems,
      subtotal,
      shippingCost,
      total: subtotal + shippingCost,
    },
  });
});

module.exports = { validateCart };
