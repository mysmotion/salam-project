/*
  MODELE : settingsModel.js
  ----------------------------------
  Table a une seule ligne (id=1) qui centralise les reglages
  modifiables depuis le dashboard admin (Phase 11) : nom du site,
  coordonnees de contact, seuils de livraison...
*/

const { pool } = require('../config/db');

async function get() {
  const [rows] = await pool.query('SELECT * FROM settings WHERE id = 1');
  return rows[0] || null;
}

async function update(data) {
  await pool.query(
    `UPDATE settings SET
      site_name = ?, contact_email = ?, contact_phone = ?, address = ?,
      free_shipping_threshold = ?, flat_shipping_cost = ?
     WHERE id = 1`,
    [
      data.siteName, data.contactEmail, data.contactPhone, data.address,
      data.freeShippingThreshold, data.flatShippingCost,
    ]
  );
  return get();
}

module.exports = { get, update };
