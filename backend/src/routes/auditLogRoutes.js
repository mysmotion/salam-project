const express = require('express');
const auditLogController = require('../controllers/auditLogController');
const { protect, adminOnly } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', protect, adminOnly, auditLogController.getAuditLogs);

module.exports = router;
