/*
  UTILITAIRE : auditLog.js
  ----------------------------------
  Petite fonction d'aide appelee depuis les controllers pour tracer une
  action admin. Volontairement "best effort" : si l'ecriture du journal
  echoue (base indisponible...), on ne veut surtout pas faire echouer
  l'action metier elle-meme (confirmer une commande doit reussir meme
  si le journal d'audit a un probleme).
*/

const auditLogModel = require('../models/auditLogModel');

async function logAction(req, { action, entityType, entityId, details }) {
  try {
    await auditLogModel.record({
      adminId: req.user?.id,
      adminName: req.user?.name,
      action,
      entityType,
      entityId,
      details,
    });
  } catch (error) {
    console.error('Échec de l\'écriture du journal d\'audit :', error.message);
  }
}

module.exports = logAction;
