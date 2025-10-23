const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const { checkPermission } = require('../middleware/rbac');
const { selectFactoryDatabase } = require('../middleware/selectFactoryDb');
const { validateFactoryAccess } = require('../middleware/factoryFilter');
const { validateSalesOrder, validateSOItem, validateId, validatePagination } = require('../middleware/validation');
const {
  getSalesOrders,
  getSalesOrderById,
  createSalesOrder,
  updateSalesOrder,
  deleteSalesOrder,
  confirmSalesOrder,
  shipSalesOrder,
  completeSalesOrder,
  cancelSalesOrder
} = require('../controllers/salesController');

// Apply factory database selector to all routes
router.use(authenticate, selectFactoryDatabase);

// Get all sales orders
router.get('/', checkPermission('sales.view'), validatePagination, getSalesOrders);

// Get sales order by ID
router.get('/:id', checkPermission('sales.view'), validateId, getSalesOrderById);

// Create new sales order
router.post('/', checkPermission('sales.create'), validateFactoryAccess, validateSalesOrder, createSalesOrder);

// Update sales order
router.put('/:id', checkPermission('sales.edit'), validateFactoryAccess, validateId, validateSalesOrder, updateSalesOrder);

// Delete sales order
router.delete('/:id', checkPermission('sales.delete'), validateFactoryAccess, validateId, deleteSalesOrder);

// Confirm sales order
router.patch('/:id/confirm', checkPermission('sales.approve'), validateFactoryAccess, validateId, confirmSalesOrder);

// Ship sales order
router.patch('/:id/ship', checkPermission('sales.ship'), validateFactoryAccess, validateId, shipSalesOrder);

// Complete sales order
router.patch('/:id/complete', checkPermission('sales.complete'), validateFactoryAccess, validateId, completeSalesOrder);

// Cancel sales order
router.patch('/:id/cancel', checkPermission('sales.cancel'), validateFactoryAccess, validateId, cancelSalesOrder);

module.exports = router;