const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const { checkPermission } = require('../middleware/rbac');
const { selectFactoryDatabase } = require('../middleware/selectFactoryDb');
const { validateCustomer, validateId, validatePagination } = require('../middleware/validation');
const {
  getCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  exportCustomers
} = require('../controllers/customerController');

// Apply factory database selector to all routes
router.use(authenticate, selectFactoryDatabase);

// Get all customers
router.get('/', checkPermission('customers.view'), validatePagination, getCustomers);

// Export customers
router.get('/export', checkPermission('customers.export'), exportCustomers);

// Get customer by ID
router.get('/:id', checkPermission('customers.view'), validateId, getCustomerById);

// Create new customer
router.post('/', checkPermission('customers.create'), validateCustomer, createCustomer);

// Update customer
router.put('/:id', checkPermission('customers.edit'), validateId, validateCustomer, updateCustomer);

// Delete customer
router.delete('/:id', checkPermission('customers.delete'), validateId, deleteCustomer);

module.exports = router;