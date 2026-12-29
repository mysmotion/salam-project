/*
  CONTROLLER : settingsController.js
  ----------------------------------
  getSettings est public (le frontend en aura besoin en Phase 12 pour
  connaitre le seuil de livraison gratuite en temps reel, au lieu de la
  valeur codee en dur dans cart.js). updateSettings est reserve a l'admin.
*/

const asyncHandler = require('../utils/asyncHandler');
const settingsModel = require('../models/settingsModel');
const logAction = require('../utils/auditLog');
const { CITIES } = require('../config/moroccanCities');

const getSettings = asyncHandler(async (req, res) => {
  const settings = await settingsModel.get();
  res.json({ success: true, data: {
    ...settings,
    delivery_cities: CITIES,
    delivery_policy: { casablanca: 0, other_city: 50, currency: 'MAD' },
  } });
});

const updateSettings = asyncHandler(async (req, res) => {
  const settings = await settingsModel.update(req.body);
  await logAction(req, {
    action: 'settings.update',
    entityType: 'settings',
    entityId: settings.id,
    details: { siteName: settings.site_name },
  });
  res.json({ success: true, data: settings });
});

module.exports = { getSettings, updateSettings };
