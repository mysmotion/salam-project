const express = require('express');
const settingsController = require('../controllers/settingsController');
const { protect, adminOnly } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', settingsController.getSettings);
router.put('/', protect, adminOnly, settingsController.updateSettings);

module.exports = router;
