const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const { checkPermission } = require('../middleware/rbac');
const { selectFactoryDatabase } = require('../middleware/selectFactoryDb');
const { validateSupplier, validateId, validatePagination } = require('../middleware/validation');
const {
  getSuppliers,
  getSupplierById,
  createSupplier,
  updateSupplier,
  deleteSupplier,
  exportSuppliers
} = require('../controllers/supplierController');

// Apply factory database selector to all routes
router.use(authenticate, selectFactoryDatabase);

// Get all suppliers
router.get('/', checkPermission('suppliers.view'), validatePagination, getSuppliers);

// Export suppliers
router.get('/export', checkPermission('suppliers.export'), exportSuppliers);

// Get supplier by ID
router.get('/:id', checkPermission('suppliers.view'), validateId, getSupplierById);

// Create new supplier
router.post('/', checkPermission('suppliers.create'), validateSupplier, createSupplier);

// Update supplier
router.put('/:id', checkPermission('suppliers.edit'), validateId, validateSupplier, updateSupplier);

// Delete supplier
router.delete('/:id', checkPermission('suppliers.delete'), validateId, deleteSupplier);

module.exports = router;