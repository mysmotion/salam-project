const express = require('express');
const { body } = require('express-validator');
const productController = require('../controllers/productController');
const validate = require('../middleware/validate');
const { protect, adminOnly } = require('../middleware/authMiddleware');

const router = express.Router();

const productRules = [
  body('name').trim().notEmpty().withMessage('Le nom du produit est requis.'),
  body('categoryId').isInt().withMessage('La catégorie est requise.'),
  body('brandId').isInt().withMessage('La marque est requise.'),
  body('price').isFloat({ min: 0 }).withMessage('Le prix doit être un nombre positif.'),
  body('discountPercent').optional().isInt({ min: 0, max: 90 }).withMessage('La remise doit être comprise entre 0 et 90.'),
  body('stock').isInt({ min: 0 }).withMessage('Le stock doit être un entier positif.'),
];

// ---------- Routes publiques ----------
// IMPORTANT : les routes specifiques ("/featured", "/discounted") doivent
// etre declarees AVANT la route generique "/:slug", sinon Express
// interpreterait "featured" comme une valeur de :slug.
router.get('/', productController.getProducts);
router.get('/featured', productController.getFeaturedProducts);
router.get('/discounted', productController.getDiscountedProducts);
router.get('/:slug', productController.getProductBySlug);

// ---------- Routes admin (protegees) ----------
router.post('/', protect, adminOnly, productRules, validate, productController.createProduct);
router.put('/:id', protect, adminOnly, productRules, validate, productController.updateProduct);
router.delete('/:id', protect, adminOnly, productController.deleteProduct);

module.exports = router;
