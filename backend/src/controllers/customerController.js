/*
  CONTROLLER : customerController.js
  ----------------------------------
  Lecture seule cote API : les clients sont crees automatiquement lors
  d'une commande (voir orderController.createOrder), jamais via une
  route dediee. Reserve au dashboard admin (Phase 11).
*/

const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const customerModel = require('../models/customerModel');
const customerMessageModel = require('../models/customerMessageModel');
const logAction = require('../utils/auditLog');

const getCustomers = asyncHandler(async (req, res) => {
  const customers = await customerModel.findAll();
  res.json({ success: true, data: customers });
});

const getCustomerById = asyncHandler(async (req, res) => {
  const customer = await customerModel.findById(req.params.id);
  if (!customer) throw new ApiError(404, 'Client introuvable.');
  res.json({ success: true, data: customer });
});

// Fiche client complete (Phase admin v2) : profil + historique de
// commandes + historique de messages, en une seule requete pour
// eviter 3 allers-retours separes depuis le frontend.
const getCustomerProfile = asyncHandler(async (req, res) => {
  const customer = await customerModel.findById(req.params.id);
  if (!customer) throw new ApiError(404, 'Client introuvable.');

  const [orders, messages] = await Promise.all([
    customerModel.getOrderHistory(req.params.id),
    customerMessageModel.findByCustomer(req.params.id),
  ]);

  res.json({ success: true, data: { customer, orders, messages } });
});

const updateCustomer = asyncHandler(async (req, res) => {
  const existing = await customerModel.findById(req.params.id);
  if (!existing) throw new ApiError(404, 'Client introuvable.');

  const customer = await customerModel.update(req.params.id, req.body);

  await logAction(req, {
    action: 'customer.update',
    entityType: 'customer',
    entityId: customer.id,
    details: { email: customer.email },
  });

  res.json({ success: true, data: customer });
});

module.exports = { getCustomers, getCustomerById, getCustomerProfile, updateCustomer };
