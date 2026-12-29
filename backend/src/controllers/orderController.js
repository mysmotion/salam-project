// Admin operations; checkout delegates to the transactional payment service.
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const orderModel = require('../models/orderModel');
const logAction = require('../utils/auditLog');
const createOrder = require('./paymentController').create;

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
