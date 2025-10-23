const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const { checkPermission } = require('../middleware/rbac');
const { selectFactoryDatabase } = require('../middleware/selectFactoryDb');
const { validateFactoryAccess } = require('../middleware/factoryFilter');
const { validateWorkOrder, validateWorkOrderUpdate, validateId, validatePagination } = require('../middleware/validation');
const {
  getWorkOrders,
  getWorkOrderById,
  createWorkOrder,
  updateWorkOrder,
  deleteWorkOrder,
  startWorkOrder,
  completeWorkOrder,
  cancelWorkOrder,
  getWorkOrderBOMRequirements
} = require('../controllers/workOrderController');

// Apply factory database selector to all routes
router.use(authenticate, selectFactoryDatabase);

// Get all work orders
router.get('/', checkPermission('workorder.view'), validatePagination, getWorkOrders);

// Get work order by ID
router.get('/:id', checkPermission('workorder.view'), validateId, getWorkOrderById);

// Get BOM requirements for work order
router.get('/:id/bom-requirements', checkPermission('workorder.view'), validateId, getWorkOrderBOMRequirements);

// Create new work order
router.post('/', checkPermission('workorder.create'), validateFactoryAccess, validateWorkOrder, createWorkOrder);

// Update work order
router.put('/:id', checkPermission('workorder.edit'), validateFactoryAccess, validateId, validateWorkOrderUpdate, updateWorkOrder);

// Delete work order
router.delete('/:id', checkPermission('workorder.delete'), validateFactoryAccess, validateId, deleteWorkOrder);

// Start work order
router.patch('/:id/start', checkPermission('workorder.start'), validateFactoryAccess, validateId, startWorkOrder);

// Complete work order
router.patch('/:id/complete', checkPermission('workorder.complete'), validateFactoryAccess, validateId, completeWorkOrder);

// Cancel work order
router.patch('/:id/cancel', checkPermission('workorder.cancel'), validateFactoryAccess, validateId, cancelWorkOrder);

module.exports = router;