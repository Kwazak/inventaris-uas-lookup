const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const { checkPermission } = require('../middleware/rbac');
const { selectFactoryDatabase } = require('../middleware/selectFactoryDb');
const { validateFactoryAccess } = require('../middleware/factoryFilter');
const { validateStockLog, validateId, validatePagination } = require('../middleware/validation');
const {
  getStockLogs,
  getStockSummary,
  adjustStock,
  getStockMovementsByItem
} = require('../controllers/stockController');

// Apply factory database selector to all routes
router.use(authenticate, selectFactoryDatabase);

// Get stock summary
router.get('/summary', checkPermission('stock.view'), getStockSummary);

// Get all stock logs
router.get('/logs', checkPermission('stock.view'), validatePagination, getStockLogs);

// Get stock movements by item
router.get('/movements/:item_type/:item_id', checkPermission('stock.view'), validatePagination, getStockMovementsByItem);

// Adjust stock
router.post('/adjust', checkPermission('stock.adjust'), validateFactoryAccess, adjustStock);

module.exports = router;