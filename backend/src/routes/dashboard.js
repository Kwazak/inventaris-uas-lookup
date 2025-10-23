const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const { selectFactoryDatabase } = require('../middleware/selectFactoryDb');
const {
  getDashboardSummary,
  getDashboardStats,
  getRecentActivities
} = require('../controllers/dashboardController');

// Apply factory database selector to all routes
router.use(authenticate, selectFactoryDatabase);

// All dashboard routes are accessible by admin, staff, and viewer
// Get dashboard summary
router.get('/summary', authorize('admin', 'staff', 'viewer'), getDashboardSummary);

// Get dashboard statistics
router.get('/stats', authorize('admin', 'staff', 'viewer'), getDashboardStats);

// Get recent activities
router.get('/activities', authorize('admin', 'staff', 'viewer'), getRecentActivities);

module.exports = router;
