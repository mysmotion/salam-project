const express = require('express');
const { body } = require('express-validator');
const categoryController = require('../controllers/categoryController');
const validate = require('../middleware/validate');
const { protect, adminOnly } = require('../middleware/authMiddleware');

const router = express.Router();

const categoryRules = [
  body('slug').trim().notEmpty().withMessage('Le slug est requis.'),
  body('label').trim().notEmpty().withMessage('Le nom de la catégorie est requis.'),
];

// ---------- Routes publiques ----------
router.get('/', categoryController.getCategories);
router.get('/:slug', categoryController.getCategoryBySlug);

// ---------- Routes admin (protegees) ----------
router.post('/', protect, adminOnly, categoryRules, validate, categoryController.createCategory);
router.put('/:id', protect, adminOnly, categoryRules, validate, categoryController.updateCategory);
router.delete('/:id', protect, adminOnly, categoryController.deleteCategory);

module.exports = router;
