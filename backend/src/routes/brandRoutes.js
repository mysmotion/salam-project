const express = require('express');
const { body, param } = require('express-validator');
const brandController = require('../controllers/brandController');
const validate = require('../middleware/validate');
const { protect, adminOnly } = require('../middleware/authMiddleware');

const router = express.Router();

const brandRules = [
  body('slug').trim().isSlug().isLength({ max: 100 }).withMessage('Le slug est invalide.'),
  body('name').trim().isLength({ min: 2, max: 150 }).withMessage('Le nom de la marque est invalide.'),
  body('description').optional({ nullable: true }).trim().isLength({ max: 2000 }).withMessage('La description est trop longue.'),
];
const brandIdRule = param('id').isInt({ min: 1 }).withMessage('Identifiant marque invalide.').toInt();

router.get('/', brandController.getBrands);
router.get('/:slug', brandController.getBrandBySlug);

router.post('/', protect, adminOnly, brandRules, validate, brandController.createBrand);
router.put('/:id', protect, adminOnly, brandIdRule, brandRules, validate, brandController.updateBrand);
router.delete('/:id', protect, adminOnly, brandIdRule, validate, brandController.deleteBrand);

module.exports = router;
