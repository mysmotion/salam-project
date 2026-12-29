const express = require('express');
const { body, param, query } = require('express-validator');
const orderController = require('../controllers/orderController');
const validate = require('../middleware/validate');
const { canonicalCity } = require('../config/moroccanCities');
const { protect, adminOnly } = require('../middleware/authMiddleware');

const router = express.Router();

const createOrderRules = [
  body('checkoutKey').optional().isString().bail().matches(/^[a-f0-9]{64}$/).withMessage('Identifiant de commande invalide.'),
  body().custom(value => {
    const forbidden = /^(card(number|cvv|expiry)?|cvv|cvc|pan|card_number|card_cvv)$/i;
    const containsCard = v => v && typeof v === 'object' && Object.entries(v).some(([k, item]) => forbidden.test(k) || containsCard(item));
    return !containsCard(value);
  }).withMessage('Ne transmettez aucune donnée de carte bancaire à Salam Vision.'),
  body('customer.nom').trim().isLength({ min: 2, max: 100 }).withMessage('Le nom est invalide.'),
  body('customer.prenom').trim().isLength({ min: 2, max: 100 }).withMessage('Le prénom est invalide.'),
  body('customer.email').trim().toLowerCase().isLength({ max: 150 }).isEmail().withMessage('Email invalide.'),
  body('customer.telephone').matches(/^(0|\+212)[5-7]\d{8}$/).withMessage('Numéro de téléphone invalide.'),
  body('customer.adresse').trim().isLength({ min: 5, max: 255 }).withMessage("L'adresse est invalide."),
  body('customer.ville').isString().withMessage('La ville est requise.').bail()
    .customSanitizer(value => canonicalCity(value) || value.trim())
    .custom(value => Boolean(canonicalCity(value))).withMessage('Choisissez une ville marocaine dans la liste.'),
  body('customer.codePostal').matches(/^\d{5}$/).withMessage('Code postal invalide (5 chiffres).'),
  body('paymentMethod').isIn(['livraison']).withMessage('Mode de paiement invalide.'),
  body('items').isArray({ min: 1, max: 100 }).withMessage('Le panier doit contenir entre 1 et 100 lignes.'),
  body('items.*.id').optional({ nullable: true }).isInt({ min: 1 }).toInt(),
  body('items.*').custom(line => line && (line.id || (typeof line.slug === 'string' && line.slug.trim()))).withMessage('Chaque produit doit avoir un identifiant valide.'),
  body('items.*.quantity').isInt({ min: 1, max: 99 }).withMessage('La quantité doit être comprise entre 1 et 99.').toInt(),
];

const orderIdRule = param('id').isInt({ min: 1 }).withMessage('Identifiant commande invalide.').toInt();

// ---------- Route publique (checkout) ----------
router.post('/', require('express-rate-limit').rateLimit({ windowMs: 60000, limit: 30, message: { success: false, message: 'Trop de demandes de commande. Veuillez patienter.' } }), require('../middleware/customerAuth').customerMutation, require('../middleware/customerAuth').optionalCustomer, createOrderRules, validate, require('../controllers/paymentController').create);

// ---------- Routes admin (protegees) ----------
router.get('/', protect, adminOnly, require('../middleware/queryValidation').pagination,
  query('statut').optional().isIn(['en_attente', 'confirmee', 'expediee', 'livree', 'annulee']),
  query('recherche').optional().isString().isLength({ max: 200 }),
  query('dateDebut').optional().isDate({ format: 'YYYY-MM-DD', strictMode: true }),
  query('dateFin').optional().isDate({ format: 'YYYY-MM-DD', strictMode: true }),
  validate, orderController.getOrders);
router.get('/:id', protect, adminOnly, orderIdRule, validate, orderController.getOrderById);
router.put(
  '/:id/status',
  protect,
  adminOnly,
  orderIdRule,
  body('status').isIn(['en_attente', 'confirmee', 'expediee', 'livree', 'annulee']).withMessage('Statut invalide.'),
  validate,
  orderController.updateOrderStatus
);
router.put('/:id/archive', protect, adminOnly, orderIdRule, body('reason').optional().trim().isLength({ max: 255 }), validate, orderController.archiveOrder);
router.put('/:id/restore', protect, adminOnly, orderIdRule, validate, orderController.restoreOrder);

router.delete('/:id', protect, adminOnly, orderIdRule, validate, require('../controllers/adminDeleteController').order);

module.exports = router;
