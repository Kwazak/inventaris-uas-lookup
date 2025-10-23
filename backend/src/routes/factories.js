const express = require('express');
const router = express.Router();
const factoryController = require('../controllers/factoryController');
const { authenticate } = require('../middleware/auth');
const { selectFactoryDatabase } = require('../middleware/selectFactoryDb');

// All routes require authentication and database selection
router.use(authenticate, selectFactoryDatabase);

// GET /api/factories - Get all factories
router.get('/', factoryController.getAllFactories);

// GET /api/factories/current - Get current user's factory
router.get('/current', factoryController.getCurrentFactory);

// POST /api/factories/switch - Switch factory (super admin only)
router.post('/switch', factoryController.switchFactory);

// GET /api/factories/:id - Get factory by ID
router.get('/:id', factoryController.getFactoryById);

// GET /api/factories/:id/stats - Get factory statistics
router.get('/:id/stats', factoryController.getFactoryStats);

// PUT /api/factories/:id - Update factory (super admin only)
router.put('/:id', factoryController.updateFactory);

module.exports = router;
