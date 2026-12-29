const router = require('express').Router();
const { body } = require('express-validator');
const { rateLimit } = require('express-rate-limit');
const c = require('../controllers/paymentController');
const { customerMutation, optionalCustomer } = require('../middleware/customerAuth');
const validate = require('../middleware/validate');

router.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
router.get('/availability', c.availability);
router.use(rateLimit({ windowMs: 60000, limit: 60, message: { success: false, message: 'Patientez avant de vérifier à nouveau le paiement.' } }));
router.use(customerMutation, optionalCustomer);
const key = () => body('checkoutKey').isString().bail().matches(/^[a-f0-9]{64}$/);
router.post('/status', key(), validate, c.status);
module.exports = router;
