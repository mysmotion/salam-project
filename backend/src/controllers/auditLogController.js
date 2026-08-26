/*
  CONTROLLER : auditLogController.js
  ----------------------------------
  Lecture seule : le journal d'audit ne peut pas etre modifie ou
  supprime depuis l'API, sinon il perdrait tout son interet (une
  trace qu'on peut effacer n'est plus une preuve fiable).
*/

const asyncHandler = require('../utils/asyncHandler');
const auditLogModel = require('../models/auditLogModel');

const getAuditLogs = asyncHandler(async (req, res) => {
  const { page, taille } = req.query;
  const result = await auditLogModel.findAll({ page: page || 1, pageSize: taille || 30 });
  res.json({ success: true, data: result });
});

module.exports = { getAuditLogs };
