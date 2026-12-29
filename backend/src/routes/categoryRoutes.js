const express = require('express');
const { body, param } = require('express-validator');
const categoryController = require('../controllers/categoryController');
const validate = require('../middleware/validate');
const { protect, adminOnly } = require('../middleware/authMiddleware');

const router = express.Router();

const categoryRules = [
  body('slug').trim().isSlug().isLength({ max: 100 }).withMessage('Le slug est invalide.'),
  body('label').trim().isLength({ min: 2, max: 150 }).withMessage('Le nom de la catégorie est invalide.'),
  body('description').optional({ nullable: true }).trim().isLength({ max: 2000 }).withMessage('La description est trop longue.'),
  body('icon').optional({ nullable: true }).trim().isLength({ max: 50 }).withMessage("L'icône est invalide."),
];
const categoryIdRule = param('id').isInt({ min: 1 }).withMessage('Identifiant catégorie invalide.').toInt();

// ---------- Routes publiques ----------
router.get('/', categoryController.getCategories);
router.get('/:slug', categoryController.getCategoryBySlug);

// ---------- Routes admin (protegees) ----------
router.post('/', protect, adminOnly, categoryRules, validate, categoryController.createCategory);
router.put('/:id', protect, adminOnly, categoryIdRule, categoryRules, validate, categoryController.updateCategory);
router.delete('/:id', protect, adminOnly, categoryIdRule, validate, categoryController.deleteCategory);

module.exports = router;
