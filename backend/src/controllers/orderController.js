/*
  CONTROLLER : orderController.js
  ----------------------------------
  createOrder est le controller le plus sensible de toute l'API : c'est
  ici que de l'argent (simule) change de main. Regle d'or du e-commerce
  cote serveur : NE JAMAIS FAIRE CONFIANCE AUX PRIX ENVOYES PAR LE CLIENT.

  Le frontend (checkout.js, Phase 5) envoie uniquement le slug et la
  quantite de chaque produit. Ce controller va lui-meme rechercher le
  prix et le stock REELS en base de donnees pour calculer le total.
  Sans cette precaution, n'importe qui pourrait modifier le prix dans
  les DevTools du navigateur avant de valider sa commande.
*/

const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const orderModel = require('../models/orderModel');
const customerModel = require('../models/customerModel');
const productModel = require('../models/productModel');
const settingsModel = require('../models/settingsModel');
const logAction = require('../utils/auditLog');

function computeFinalPrice(product) {
  if (!product.discount_percent) return Number(product.price);
  return Math.round(Number(product.price) * (1 - product.discount_percent / 100));
}

const createOrder = asyncHandler(async (req, res) => {
  const { customer, paymentMethod, items } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    throw new ApiError(422, 'Le panier est vide.');
  }

  // Fusionne les doublons avant de vérifier le stock : deux lignes du
  // même produit ne doivent jamais contourner la limite disponible.
  const quantityBySlug = new Map();
  for (const line of items) {
    const quantity = (quantityBySlug.get(line.slug) || 0) + line.quantity;
    if (quantity > 99) throw new ApiError(422, 'La quantité maximale par produit est de 99.');
    quantityBySlug.set(line.slug, quantity);
  }
  const normalizedItems = [...quantityBySlug].map(([slug, quantity]) => ({ slug, quantity }));

  // 1. Recalcule chaque ligne a partir des donnees REELLES en base.
  const resolvedItems = [];
  for (const line of normalizedItems) {
    const product = await productModel.findBySlug(line.slug);
    if (!product) throw new ApiError(422, `Produit introuvable : ${line.slug}`);
    if (product.stock < line.quantity) {
      throw new ApiError(422, `Stock insuffisant pour "${product.name}" (${product.stock} disponible(s)).`);
    }

    resolvedItems.push({
      productId: product.id,
      name: product.name,
      price: computeFinalPrice(product),
      quantity: line.quantity,
    });
  }

  const subtotal = resolvedItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const settings = await settingsModel.get();
  const shippingCost = subtotal >= settings.free_shipping_threshold ? 0 : Number(settings.flat_shipping_cost);
  const total = subtotal + shippingCost;

  // 2. Cree ou retrouve le client par email.
  const customerRecord = await customerModel.findOrCreate(customer);

  // 3. Cree la commande + ses lignes dans une transaction (voir orderModel).
  const order = await orderModel.create({
    customerId: customerRecord.id,
    paymentMethod,
    subtotal,
    shippingCost,
    total,
    items: resolvedItems,
  });

  res.status(201).json({ success: true, data: order });
});

const getOrders = asyncHandler(async (req, res) => {
  const { statut, recherche, dateDebut, dateFin, archivees, page, taille } = req.query;
  const result = await orderModel.findAll({
    status: statut,
    search: recherche,
    dateFrom: dateDebut,
    dateTo: dateFin,
    includeArchived: archivees === 'true',
    page: page || 1,
    pageSize: taille || 20,
  });
  res.json({ success: true, data: result });
});

const getOrderById = asyncHandler(async (req, res) => {
  const order = await orderModel.findById(req.params.id);
  if (!order) throw new ApiError(404, 'Commande introuvable.');
  res.json({ success: true, data: order });
});

const updateOrderStatus = asyncHandler(async (req, res) => {
  const existing = await orderModel.findById(req.params.id);
  if (!existing) throw new ApiError(404, 'Commande introuvable.');

  const order = await orderModel.updateStatus(req.params.id, req.body.status);

  await logAction(req, {
    action: 'order.status_update',
    entityType: 'order',
    entityId: order.id,
    details: { from: existing.status, to: order.status, orderNumber: order.order_number },
  });

  res.json({ success: true, data: order });
});

const archiveOrder = asyncHandler(async (req, res) => {
  const existing = await orderModel.findById(req.params.id);
  if (!existing) throw new ApiError(404, 'Commande introuvable.');

  const order = await orderModel.archive(req.params.id, req.body.reason);

  await logAction(req, {
    action: 'order.archive',
    entityType: 'order',
    entityId: order.id,
    details: { reason: req.body.reason || null, orderNumber: order.order_number },
  });

  res.json({ success: true, data: order });
});

const restoreOrder = asyncHandler(async (req, res) => {
  const existing = await orderModel.findById(req.params.id);
  if (!existing) throw new ApiError(404, 'Commande introuvable.');

  const order = await orderModel.restore(req.params.id);

  await logAction(req, {
    action: 'order.restore',
    entityType: 'order',
    entityId: order.id,
    details: { orderNumber: order.order_number },
  });

  res.json({ success: true, data: order });
});

module.exports = { createOrder, getOrders, getOrderById, updateOrderStatus, archiveOrder, restoreOrder };
