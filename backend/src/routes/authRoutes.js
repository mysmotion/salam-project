const express = require('express');
const { body } = require('express-validator');
const authController = require('../controllers/authController');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.post(
  '/login',
  [
    body('email').isEmail().withMessage('Email invalide.'),
    body('password').notEmpty().withMessage('Le mot de passe est requis.'),
  ],
  validate,
  authController.login
);

router.post('/logout', authController.logout);
router.get('/me', protect, authController.me);

router.post(
  '/forgot-password',
  [body('email').isEmail().withMessage('Email invalide.')],
  validate,
  authController.forgotPassword
);

const strongPassword = body('password')
  .isLength({ min: 8 }).withMessage('8 caractères minimum.')
  .matches(/[A-Z]/).withMessage('Au moins une majuscule.')
  .matches(/[a-z]/).withMessage('Au moins une minuscule.')
  .matches(/[0-9]/).withMessage('Au moins un chiffre.')
  .matches(/[^A-Za-z0-9]/).withMessage('Au moins un caractère spécial.');

router.post(
  '/reset-password',
  [body('token').notEmpty().withMessage('Jeton manquant.'), strongPassword],
  validate,
  authController.resetPassword
);

module.exports = router;
