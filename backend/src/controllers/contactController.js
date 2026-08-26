/*
  CONTROLLER : contactController.js
  ----------------------------------
  createMessage est public (formulaire de contact, Phase 6). Le reste
  (lister/traiter les messages) est reserve au dashboard admin (Phase 11).
*/

const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const contactMessageModel = require('../models/contactMessageModel');
const logAction = require('../utils/auditLog');

const createMessage = asyncHandler(async (req, res) => {
  const { nom, email, sujet, message } = req.body;
  const entry = await contactMessageModel.create({ nom, email, sujet, message });
  res.status(201).json({ success: true, data: entry });
});

const getMessages = asyncHandler(async (req, res) => {
  const { statut, recherche, dateDebut, dateFin, archivees } = req.query;
  const messages = await contactMessageModel.findAll({
    status: statut,
    search: recherche,
    dateFrom: dateDebut,
    dateTo: dateFin,
    includeArchived: archivees === 'true',
  });
  res.json({ success: true, data: messages });
});

const updateMessageStatus = asyncHandler(async (req, res) => {
  const existing = await contactMessageModel.findById(req.params.id);
  if (!existing) throw new ApiError(404, 'Message introuvable.');

  const message = await contactMessageModel.updateStatus(req.params.id, req.body.status);
  res.json({ success: true, data: message });
});

const archiveMessage = asyncHandler(async (req, res) => {
  const existing = await contactMessageModel.findById(req.params.id);
  if (!existing) throw new ApiError(404, 'Message introuvable.');

  const message = await contactMessageModel.archive(req.params.id, req.body.reason);

  await logAction(req, {
    action: 'contact_message.archive',
    entityType: 'contact_message',
    entityId: message.id,
    details: { reason: req.body.reason || null },
  });

  res.json({ success: true, data: message });
});

const restoreMessage = asyncHandler(async (req, res) => {
  const existing = await contactMessageModel.findById(req.params.id);
  if (!existing) throw new ApiError(404, 'Message introuvable.');

  const message = await contactMessageModel.restore(req.params.id);
  res.json({ success: true, data: message });
});

const deleteMessage = asyncHandler(async (req, res) => {
  const existing = await contactMessageModel.findById(req.params.id);
  if (!existing) throw new ApiError(404, 'Message introuvable.');

  await contactMessageModel.remove(req.params.id);

  await logAction(req, {
    action: 'contact_message.delete',
    entityType: 'contact_message',
    entityId: existing.id,
    details: { sujet: existing.sujet, email: existing.email },
  });

  res.json({ success: true, message: 'Message supprimé.' });
});

module.exports = { createMessage, getMessages, updateMessageStatus, archiveMessage, restoreMessage, deleteMessage };
