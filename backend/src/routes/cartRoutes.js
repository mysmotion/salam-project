const express = require('express');
const { body } = require('express-validator');
const cartController = require('../controllers/cartController');
const validate = require('../middleware/validate');

const router = express.Router();

router.post(
  '/validate',
  [
    body('items').isArray({ min: 1 }).withMessage('Le panier ne peut pas être vide.'),
    body('items.*.id').optional({ nullable: true }).isInt({ min: 1 }).withMessage('Identifiant produit invalide.').toInt(),
    body('items.*.slug').trim().notEmpty().withMessage('Produit invalide.'),
    body('items.*.quantity').isInt({ min: 1, max: 99 }).withMessage('Quantité invalide.').toInt(),
  ],
  validate,
  cartController.validateCart
);

module.exports = router;
