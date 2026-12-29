const router = require('express').Router();
const { body, param } = require('express-validator');
const { rateLimit } = require('express-rate-limit');
const c = require('../controllers/accountController');
const validate = require('../middleware/validate');
const { optionalCustomer, requireCustomer, customerMutation } = require('../middleware/customerAuth');
const limiter = () => rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false,
  message: { success: false, message: 'Trop de tentatives. Réessayez dans 15 minutes.' } });
const email = () => body('email').isString().withMessage('L’adresse email est obligatoire.').bail().trim().toLowerCase().notEmpty().withMessage('L’adresse email est obligatoire.').bail().isEmail().withMessage('Indiquez une adresse email valide.').bail().isLength({ max: 150 }).withMessage('L’adresse email ne doit pas dépasser 150 caractères.');
const name = () => body('fullName').isString().withMessage('Le prénom et le nom sont obligatoires.').bail().trim().matches(/^\S+\s+\S/).withMessage('Indiquez votre prénom et votre nom.').bail().isLength({ min: 3, max: 100 }).withMessage('Indiquez votre prénom et votre nom (100 caractères maximum).');
const phone = () => body('telephone').optional({ values: 'falsy' }).isString().withMessage('Téléphone marocain invalide.').bail().trim().customSanitizer(value => value.replace(/[\s().-]/g, '')).matches(/^(0|\+212)[5-7]\d{8}$/).withMessage('Téléphone marocain invalide.');
const id = () => param('id').isInt({ min: 1 }).toInt();
router.use(customerMutation, (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
router.post('/register', limiter(), name(), email(), phone(),
  body('password').isString().withMessage('Le mot de passe est obligatoire.').bail().isLength({ min: 12 }).withMessage('Le mot de passe doit contenir au moins 12 caractères.').bail().custom(v => Buffer.byteLength(v, 'utf8') <= 72).withMessage('Mot de passe : au moins 12 caractères et au maximum 72 octets.'),
  body('confirmPassword').custom((v, { req }) => typeof v === 'string' && v === req.body.password).withMessage('Les mots de passe ne correspondent pas.'), validate, c.register);
router.post('/login', limiter(), email(), body('password').isString().bail().isLength({ min: 1, max: 72 }), validate, c.login);
router.get('/session', optionalCustomer, (req, res) => res.json({ success: true, data: { authenticated: Boolean(req.customer) } }));
router.use(optionalCustomer, requireCustomer);
router.post('/logout', c.logout);
router.get('/profile', c.profile);
router.put('/profile', name(), phone(), validate, c.updateProfile);
router.get('/orders', c.orders);
router.get('/orders/:id', id(), validate, c.order);
router.get('/messages', c.messages);
router.get('/messages/:id', id(), validate, c.message);
router.put('/messages/:id/read', id(), validate, c.readMessage);
module.exports = router;
