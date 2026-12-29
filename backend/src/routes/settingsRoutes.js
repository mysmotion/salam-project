const express = require('express');
const { body } = require('express-validator');
const settingsController = require('../controllers/settingsController');
const validate = require('../middleware/validate');
const { protect, adminOnly } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', settingsController.getSettings);
router.put(
  '/',
  protect,
  adminOnly,
  [
    body('siteName').trim().isLength({ min: 2, max: 150 }).withMessage('Le nom du site est invalide.'),
    body('contactEmail').normalizeEmail().isEmail().withMessage("L'email de contact est invalide."),
    body('contactPhone').trim().isLength({ min: 8, max: 20 }).withMessage('Le téléphone de contact est invalide.'),
    body('address').trim().isLength({ min: 5, max: 255 }).withMessage("L'adresse est invalide."),
    body('freeShippingThreshold').isFloat({ min: 0, max: 0 }).withMessage('La livraison à Casablanca doit rester gratuite.').toFloat(),
    body('flatShippingCost').isFloat({ min: 50, max: 50 }).withMessage('Les frais hors Casablanca doivent rester à 50 DH.').toFloat(),
  ],
  validate,
  settingsController.updateSettings,
);

module.exports = router;
