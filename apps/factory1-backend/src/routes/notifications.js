const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const notificationController = require('../controllers/notificationController');

/**
 * GET /api/notifications
 * Get user notifications
 */
router.get('/', authenticate, notificationController.getNotifications);

/**
 * PUT /api/notifications/:id/read
 * Mark notification as read
 */
router.put('/:id/read', authenticate, notificationController.markAsRead);

module.exports = router;
