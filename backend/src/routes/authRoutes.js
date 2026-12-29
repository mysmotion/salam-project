const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { body } = require('express-validator');
const authController = require('../controllers/authController');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

function positiveInteger(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function rateLimitHandler(req, res) {
  res.status(429).json({
    success: false,
    message: 'Trop de tentatives. Veuillez patienter avant de réessayer.',
  });
}

const loginLimiter = rateLimit({
  windowMs: positiveInteger(process.env.LOGIN_RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
  limit: positiveInteger(process.env.LOGIN_RATE_LIMIT_MAX, 10),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  handler: rateLimitHandler,
});

const passwordResetLimiter = rateLimit({
  windowMs: positiveInteger(process.env.RESET_RATE_LIMIT_WINDOW_MS, 60 * 60 * 1000),
  limit: positiveInteger(process.env.RESET_RATE_LIMIT_MAX, 5),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: rateLimitHandler,
});

router.post(
  '/login',
  loginLimiter,
  [
    body('email').trim().toLowerCase().isEmail().isLength({ max: 150 }).withMessage('Email invalide.'),
    body('password').isString().bail().isLength({ min: 1, max: 72 }).withMessage('Le mot de passe est requis.'),
  ],
  validate,
  authController.login
);

router.post('/logout', protect, authController.logout);
router.get('/me', protect, authController.me);

router.post(
  '/forgot-password',
  passwordResetLimiter,
  [body('email').isEmail().withMessage('Email invalide.')],
  validate,
  authController.forgotPassword
);

const strongPassword = body('password')
  .isString().bail()
  .isLength({ min: 8 }).withMessage('8 caractères minimum.')
  .custom(value => Buffer.byteLength(value, 'utf8') <= 72).withMessage('72 octets maximum.')
  .matches(/[A-Z]/).withMessage('Au moins une majuscule.')
  .matches(/[a-z]/).withMessage('Au moins une minuscule.')
  .matches(/[0-9]/).withMessage('Au moins un chiffre.')
  .matches(/[^A-Za-z0-9]/).withMessage('Au moins un caractère spécial.');

router.post(
  '/reset-password',
  passwordResetLimiter,
  [body('token').notEmpty().withMessage('Jeton manquant.'), strongPassword],
  validate,
  authController.resetPassword
);

module.exports = router;
