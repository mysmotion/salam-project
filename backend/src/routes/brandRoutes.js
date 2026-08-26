const express = require('express');
const { body } = require('express-validator');
const brandController = require('../controllers/brandController');
const validate = require('../middleware/validate');
const { protect, adminOnly } = require('../middleware/authMiddleware');

const router = express.Router();

const brandRules = [
  body('slug').trim().notEmpty().withMessage('Le slug est requis.'),
  body('name').trim().notEmpty().withMessage('Le nom de la marque est requis.'),
];

router.get('/', brandController.getBrands);
router.get('/:slug', brandController.getBrandBySlug);

router.post('/', protect, adminOnly, brandRules, validate, brandController.createBrand);
router.put('/:id', protect, adminOnly, brandRules, validate, brandController.updateBrand);
router.delete('/:id', protect, adminOnly, brandController.deleteBrand);

module.exports = router;
