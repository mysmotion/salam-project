/*
  MODELE : auditLogModel.js
  ----------------------------------
  Journal des actions sensibles effectuees dans le dashboard admin
  (confirmation/archivage de commande, envoi de message, changement
  de statut...). "details" est stocke en JSON pour rester flexible :
  chaque type d'action peut y mettre des informations differentes
  sans avoir a modifier le schema de la table a chaque fois.
*/

const { pool } = require('../config/db');

async function record({ adminId, adminName, action, entityType, entityId, details }) {
  await pool.query(
    `INSERT INTO audit_logs (admin_id, admin_name, action, entity_type, entity_id, details)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [adminId || null, adminName || null, action, entityType, entityId || null, details ? JSON.stringify(details) : null]
  );
}

async function findAll({ page = 1, pageSize = 30 } = {}) {
  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM audit_logs');

  const offset = (Number(page) - 1) * Number(pageSize);
  const [rows] = await pool.query(
    'SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ? OFFSET ?',
    [Number(pageSize), offset]
  );

  return { items: rows, total, page: Number(page), pageSize: Number(pageSize), totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

module.exports = { record, findAll };
