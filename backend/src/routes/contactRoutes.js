const express = require('express');
const { body } = require('express-validator');
const contactController = require('../controllers/contactController');
const validate = require('../middleware/validate');
const { protect, adminOnly } = require('../middleware/authMiddleware');

const router = express.Router();

const messageRules = [
  body('nom').trim().isLength({ min: 2 }).withMessage('Le nom doit contenir au moins 2 caractères.'),
  body('email').isEmail().withMessage('Email invalide.'),
  body('sujet').trim().isLength({ min: 3 }).withMessage('Le sujet est requis.'),
  body('message').trim().isLength({ min: 10 }).withMessage('Le message doit contenir au moins 10 caractères.'),
];

// ---------- Route publique (formulaire de contact) ----------
router.post('/', messageRules, validate, contactController.createMessage);

// ---------- Routes admin (protegees) ----------
router.get('/', protect, adminOnly, contactController.getMessages);
router.put(
  '/:id/status',
  protect,
  adminOnly,
  body('status').isIn(['nouveau', 'lu', 'traite']).withMessage('Statut invalide.'),
  validate,
  contactController.updateMessageStatus
);
router.put('/:id/archive', protect, adminOnly, contactController.archiveMessage);
router.put('/:id/restore', protect, adminOnly, contactController.restoreMessage);
router.delete('/:id', protect, adminOnly, contactController.deleteMessage);

module.exports = router;
