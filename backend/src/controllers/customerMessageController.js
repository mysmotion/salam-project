/*
  CONTROLLER : customerMessageController.js
  ----------------------------------
  Gere l'envoi de messages admin -> client (voir customerMessageModel
  pour la remarque sur l'absence d'envoi email reel dans ce projet)
  et les modeles de reponses-types.
*/

const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const customerMessageModel = require('../models/customerMessageModel');
const messageTemplateModel = require('../models/messageTemplateModel');
const customerModel = require('../models/customerModel');
const logAction = require('../utils/auditLog');

const sendMessage = asyncHandler(async (req, res) => {
  const { customerId, orderId, subject, body, attachmentName } = req.body;

  const customer = await customerModel.findById(customerId);
  if (!customer) throw new ApiError(404, 'Client introuvable.');

  if (orderId) {
    const order = await require('../models/orderModel').findById(orderId);
    if (!order || Number(order.customer_id) !== Number(customerId)) throw new ApiError(422, 'La commande ne correspond pas au client.');
  }
  const message = await customerMessageModel.create({
    customerId,
    orderId,
    adminId: req.user.id,
    subject,
    body,
    attachmentName,
  });

  await logAction(req, {
    action: 'message.send',
    entityType: 'customer',
    entityId: Number(customerId),
    details: { subject, orderId: orderId || null },
  });

  res.status(201).json({ success: true, data: message });
});

const getMessagesForCustomer = asyncHandler(async (req, res) => {
  const customer = await customerModel.findById(req.params.customerId);
  if (!customer) throw new ApiError(404, 'Client introuvable.');

  const messages = await customerMessageModel.findByCustomer(req.params.customerId);
  res.json({ success: true, data: messages });
});

const markMessageRead = asyncHandler(async (req, res) => {
  const message = await customerMessageModel.markRead(req.params.id);
  res.json({ success: true, data: message });
});

const getTemplates = asyncHandler(async (req, res) => {
  const templates = await messageTemplateModel.findAll();
  res.json({ success: true, data: templates });
});

const createTemplate = asyncHandler(async (req, res) => {
  const template = await messageTemplateModel.create(req.body);
  res.status(201).json({ success: true, data: template });
});

const updateTemplate = asyncHandler(async (req, res) => {
  const existing = await messageTemplateModel.findById(req.params.id);
  if (!existing) throw new ApiError(404, 'Modèle introuvable.');

  const template = await messageTemplateModel.update(req.params.id, req.body);
  res.json({ success: true, data: template });
});

const deleteTemplate = asyncHandler(async (req, res) => {
  const existing = await messageTemplateModel.findById(req.params.id);
  if (!existing) throw new ApiError(404, 'Modèle introuvable.');

  await messageTemplateModel.remove(req.params.id);
  res.json({ success: true, message: 'Modèle supprimé.' });
});

module.exports = {
  sendMessage,
  getMessagesForCustomer,
  markMessageRead,
  getTemplates,
  createTemplate,
  updateTemplate,
  deleteTemplate,
};
