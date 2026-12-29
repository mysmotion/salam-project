/*
  ROUTES : index.js
  ----------------------------------
  Point d'entree unique pour toutes les routes de l'API. app.js monte
  ce routeur sous le prefixe "/api" : ainsi "router.use('/products', ...)"
  ci-dessous devient concretement "/api/products" cote client.

  Centraliser le montage ici (plutot que dans app.js directement)
  garde app.js court et fait de ce fichier la "carte" complete de l'API.
*/

const express = require('express');

const authRoutes = require('./authRoutes');
const productRoutes = require('./productRoutes');
const categoryRoutes = require('./categoryRoutes');
const brandRoutes = require('./brandRoutes');
const orderRoutes = require('./orderRoutes');
const customerRoutes = require('./customerRoutes');
const contactRoutes = require('./contactRoutes');
const settingsRoutes = require('./settingsRoutes');
const cartRoutes = require('./cartRoutes');
const userRoutes = require('./userRoutes');
const statsRoutes = require('./statsRoutes');
const customerMessageRoutes = require('./customerMessageRoutes');
const auditLogRoutes = require('./auditLogRoutes');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/account', require('./accountRoutes'));
router.use('/products', productRoutes);
router.use('/categories', categoryRoutes);
router.use('/brands', brandRoutes);
router.use('/orders', orderRoutes);
router.use('/payments', require('./paymentRoutes'));
router.use('/customers', customerRoutes);
router.use('/contact', contactRoutes);
router.use('/settings', settingsRoutes);
router.use('/cart', cartRoutes);
router.use('/users', userRoutes);
router.use('/stats', statsRoutes);
router.use('/customer-messages', customerMessageRoutes);
router.use('/audit-logs', auditLogRoutes);

module.exports = router;
