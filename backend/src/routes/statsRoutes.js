const express = require('express');
const statsController = require('../controllers/statsController');
const { protect, adminOnly } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/dashboard', protect, adminOnly, statsController.getDashboardStats);
router.get('/recent-orders-chart', protect, adminOnly, statsController.getRecentOrdersChart);

module.exports = router;
