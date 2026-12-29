const express = require('express');
const { body, param } = require('express-validator');
const contactController = require('../controllers/contactController');
const validate = require('../middleware/validate');
const { protect, adminOnly } = require('../middleware/authMiddleware');

const router = express.Router();

const messageRules = [
  body('nom').trim().isLength({ min: 2, max: 100 }).withMessage('Le nom doit contenir entre 2 et 100 caractères.'),
  body('email').normalizeEmail().isEmail().withMessage('Email invalide.'),
  body('sujet').trim().isLength({ min: 3, max: 200 }).withMessage('Le sujet est invalide.'),
  body('message').trim().isLength({ min: 10, max: 10000 }).withMessage('Le message doit contenir entre 10 et 10 000 caractères.'),
];
const messageIdRule = param('id').isInt({ min: 1 }).withMessage('Identifiant message invalide.').toInt();

// ---------- Route publique (formulaire de contact) ----------
router.post('/', messageRules, validate, contactController.createMessage);

// ---------- Routes admin (protegees) ----------
router.get('/', protect, adminOnly, contactController.getMessages);
router.put(
  '/:id/status',
  protect,
  adminOnly,
  messageIdRule,
  body('status').isIn(['nouveau', 'lu', 'traite']).withMessage('Statut invalide.'),
  validate,
  contactController.updateMessageStatus
);
router.put('/:id/archive', protect, adminOnly, messageIdRule, body('reason').optional().trim().isLength({ max: 255 }), validate, contactController.archiveMessage);
router.put('/:id/restore', protect, adminOnly, messageIdRule, validate, contactController.restoreMessage);
router.delete('/:id', protect, adminOnly, messageIdRule, validate, contactController.deleteMessage);

module.exports = router;
