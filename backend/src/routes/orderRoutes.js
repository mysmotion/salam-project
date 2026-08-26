const express = require('express');
const { body } = require('express-validator');
const orderController = require('../controllers/orderController');
const validate = require('../middleware/validate');
const { protect, adminOnly } = require('../middleware/authMiddleware');

const router = express.Router();

const createOrderRules = [
  body('customer.nom').trim().notEmpty().withMessage('Le nom est requis.'),
  body('customer.prenom').trim().notEmpty().withMessage('Le prénom est requis.'),
  body('customer.email').isEmail().withMessage('Email invalide.'),
  body('customer.telephone').matches(/^(0|\+212)[5-7]\d{8}$/).withMessage('Numéro de téléphone invalide.'),
  body('customer.adresse').trim().notEmpty().withMessage("L'adresse est requise."),
  body('customer.ville').trim().notEmpty().withMessage('La ville est requise.'),
  body('customer.codePostal').matches(/^\d{5}$/).withMessage('Code postal invalide (5 chiffres).'),
  body('paymentMethod').isIn(['livraison', 'carte']).withMessage('Mode de paiement invalide.'),
  body('items').isArray({ min: 1 }).withMessage('Le panier ne peut pas être vide.'),
  body('items.*.slug').trim().notEmpty().withMessage('Chaque produit doit avoir un identifiant valide.'),
  body('items.*.quantity').isInt({ min: 1, max: 99 }).withMessage('La quantité doit être comprise entre 1 et 99.').toInt(),
];

// ---------- Route publique (checkout) ----------
router.post('/', createOrderRules, validate, orderController.createOrder);

// ---------- Routes admin (protegees) ----------
router.get('/', protect, adminOnly, orderController.getOrders);
router.get('/:id', protect, adminOnly, orderController.getOrderById);
router.put(
  '/:id/status',
  protect,
  adminOnly,
  body('status').isIn(['en_attente', 'confirmee', 'expediee', 'livree', 'annulee']).withMessage('Statut invalide.'),
  validate,
  orderController.updateOrderStatus
);
router.put('/:id/archive', protect, adminOnly, orderController.archiveOrder);
router.put('/:id/restore', protect, adminOnly, orderController.restoreOrder);

module.exports = router;
