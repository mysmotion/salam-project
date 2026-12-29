const express = require('express');
const { body } = require('express-validator');
const controller = require('../controllers/customerMessageController');
const validate = require('../middleware/validate');
const { protect, adminOnly } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect, adminOnly);

const sendMessageRules = [
  body('customerId').isInt().withMessage('Client invalide.'),
  body('orderId').optional({ nullable: true }).isInt({ min: 1 }),
  body('subject').trim().isLength({ min: 3, max: 200 }).withMessage('Le sujet est requis (3 caractères minimum).'),
  body('body').trim().isLength({ min: 5, max: 10000 }).withMessage('Le message est requis (5 caractères minimum).'),
];

const templateRules = [
  body('name').trim().notEmpty().withMessage('Le nom du modèle est requis.'),
  body('subject').trim().notEmpty().withMessage('Le sujet est requis.'),
  body('body').trim().notEmpty().withMessage('Le corps du message est requis.'),
];

router.post('/', sendMessageRules, validate, controller.sendMessage);
router.get('/customer/:customerId', controller.getMessagesForCustomer);

router.get('/templates', controller.getTemplates);
router.post('/templates', templateRules, validate, controller.createTemplate);
router.put('/templates/:id', templateRules, validate, controller.updateTemplate);
router.delete('/templates/:id', controller.deleteTemplate);

router.delete('/:id', require('express-validator').param('id').isInt({ min: 1 }).toInt(), validate, require('../controllers/adminDeleteController').message);

module.exports = router;
