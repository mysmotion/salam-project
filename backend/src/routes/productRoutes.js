const express = require('express');
const { body, param } = require('express-validator');
const productController = require('../controllers/productController');
const validate = require('../middleware/validate');
const { protect, adminOnly } = require('../middleware/authMiddleware');

const router = express.Router();

const productRules = [
  body('name').trim().isLength({ min: 2, max: 200 }).withMessage('Le nom doit contenir entre 2 et 200 caractères.'),
  body('slug').optional({ checkFalsy: true }).trim().isSlug().isLength({ max: 220 }).withMessage('Le slug est invalide.'),
  body('categoryId').isInt({ min: 1 }).withMessage('La catégorie est requise.').toInt(),
  body('brandId').isInt({ min: 1 }).withMessage('La marque est requise.').toInt(),
  body('price').isFloat({ min: 0.01, max: 99999999.99 }).withMessage('Le prix doit être un nombre positif valide.').toFloat(),
  body('discountPercent').optional().isInt({ min: 0, max: 90 }).withMessage('La remise doit être comprise entre 0 et 90.').toInt(),
  body('stock').isInt({ min: 0, max: 100000 }).withMessage('Le stock doit être un entier positif valide.').toInt(),
  body('shortDescription').trim().isLength({ min: 10, max: 300 }).withMessage('La description courte doit contenir entre 10 et 300 caractères.'),
  body('description').trim().isLength({ min: 20, max: 10000 }).withMessage('La description complète doit contenir entre 20 et 10 000 caractères.'),
  body('specifications').custom((value) => (
    value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length > 0
  )).withMessage('Les spécifications doivent être un objet JSON non vide.'),
  body('imageUrl').if((value, { req }) => req.method !== 'PUT' || value !== undefined).trim().custom((value) => {
    if (/^\/images\/products\/[A-Za-z0-9._~!$&'()*+,;=:@%/-]+$/.test(value)) return true;
    try {
      const url = new URL(value);
      return ['http:', 'https:'].includes(url.protocol);
    } catch {
      return false;
    }
  }).withMessage("L'URL de l'image doit être une URL HTTP(S) ou un chemin produit valide."),
];

const productIdRule = param('id').isInt({ min: 1 }).withMessage('Identifiant produit invalide.').toInt();

// ---------- Routes publiques ----------
// IMPORTANT : les routes specifiques ("/featured", "/discounted") doivent
// etre declarees AVANT la route generique "/:slug", sinon Express
// interpreterait "featured" comme une valeur de :slug.
router.get('/', require('../middleware/queryValidation').catalog, productController.getProducts);
router.get('/featured', productController.getFeaturedProducts);
router.get('/discounted', productController.getDiscountedProducts);
router.get('/id/:id', param('id').isInt({ min: 1 }), validate, productController.getProductById);
router.get('/:slug', productController.getProductBySlug);

// ---------- Routes admin (protegees) ----------
router.post('/image', protect, adminOnly,
  require('../controllers/productImageController').receiveImage,
  require('../controllers/productImageController').uploadImage);
router.post('/', protect, adminOnly, productRules, validate, productController.createProduct);
router.put('/:id', protect, adminOnly, productIdRule, productRules, validate, productController.updateProduct);
router.delete('/:id', protect, adminOnly, productIdRule, validate, require('../controllers/adminDeleteController').product);

module.exports = router;
