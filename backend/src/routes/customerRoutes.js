const express = require('express');
const { body } = require('express-validator');
const customerController = require('../controllers/customerController');
const validate = require('../middleware/validate');
const { protect, adminOnly } = require('../middleware/authMiddleware');

const router = express.Router();

// Toutes les routes clients sont reservees au dashboard admin.
router.get('/', protect, adminOnly, customerController.getCustomers);
router.get('/:id', protect, adminOnly, customerController.getCustomerById);
router.get('/:id/profile', protect, adminOnly, customerController.getCustomerProfile);
router.get('/:id/deletion-impact', protect, adminOnly, require('express-validator').param('id').isInt({ min: 1 }).toInt(), validate, require('../controllers/adminDeleteController').customerImpact);
router.put(
  '/:id',
  protect,
  adminOnly,
  [
    body('nom').trim().notEmpty().withMessage('Le nom est requis.'),
    body('prenom').trim().notEmpty().withMessage('Le prénom est requis.'),
    body('telephone').trim().notEmpty().withMessage('Le téléphone est requis.'),
    body('adresse').trim().notEmpty().withMessage("L'adresse est requise."),
    body('ville').trim().notEmpty().withMessage('La ville est requise.'),
    body('codePostal').trim().notEmpty().withMessage('Le code postal est requis.'),
  ],
  validate,
  customerController.updateCustomer
);

router.delete('/:id', protect, adminOnly, require('express-validator').param('id').isInt({ min: 1 }).toInt(), validate, require('../controllers/adminDeleteController').customer);

module.exports = router;
