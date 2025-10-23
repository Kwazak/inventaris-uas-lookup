const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const { checkPermission, checkApprovalLimit } = require('../middleware/rbac');
const { selectFactoryDatabase } = require('../middleware/selectFactoryDb');
const { validateFactoryAccess } = require('../middleware/factoryFilter');
const { validatePurchaseOrder, validatePOItem, validateId, validatePagination } = require('../middleware/validation');
const {
  getPurchaseOrders,
  getPurchaseOrderById,
  createPurchaseOrder,
  updatePurchaseOrder,
  deletePurchaseOrder,
  receivePurchaseOrder,
  approvePurchaseOrder,
  cancelPurchaseOrder
} = require('../controllers/poController');

// Apply factory database selector to all routes
router.use(authenticate, selectFactoryDatabase);

// Get all purchase orders
router.get('/', checkPermission('po.view'), validatePagination, getPurchaseOrders);

// Get purchase order by ID
router.get('/:id', checkPermission('po.view'), validateId, getPurchaseOrderById);

// Create new purchase order
router.post('/', checkPermission('po.create'), validateFactoryAccess, validatePurchaseOrder, createPurchaseOrder);

// Update purchase order
router.put('/:id', checkPermission('po.edit'), validateFactoryAccess, validateId, validatePurchaseOrder, updatePurchaseOrder);

// Delete purchase order
router.delete('/:id', checkPermission('po.delete'), validateFactoryAccess, validateId, deletePurchaseOrder);

// Approve purchase order (with approval limit check)
router.patch('/:id/approve', checkPermission('po.approve'), validateFactoryAccess, checkApprovalLimit('po', 'total_amount'), validateId, approvePurchaseOrder);

// Receive purchase order
router.patch('/:id/receive', checkPermission('po.receive'), validateFactoryAccess, validateId, receivePurchaseOrder);

// Cancel purchase order
router.patch('/:id/cancel', checkPermission('po.cancel'), validateFactoryAccess, validateId, cancelPurchaseOrder);

module.exports = router;