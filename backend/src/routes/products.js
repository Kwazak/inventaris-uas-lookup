const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const { checkPermission } = require('../middleware/rbac');
const { selectFactoryDatabase } = require('../middleware/selectFactoryDb');
const { validateFactoryAccess } = require('../middleware/factoryFilter');
const { validateProduct, validateProductUpdate, validateId, validatePagination } = require('../middleware/validation');
const {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  getLowStockProducts,
  exportProducts
} = require('../controllers/productController');

// Apply factory database selector to all routes
router.use(authenticate, selectFactoryDatabase);

// Get all products
router.get('/', checkPermission('products.view'), validatePagination, getProducts);

// Get low stock products
router.get('/low-stock', checkPermission('products.view'), getLowStockProducts);

// Export products
router.get('/export', checkPermission('products.export'), exportProducts);

// Get product by ID
router.get('/:id', checkPermission('products.view'), validateId, getProductById);

// Create new product
router.post('/', checkPermission('products.create'), validateFactoryAccess, validateProduct, createProduct);

// Update product (use validateProductUpdate without stock validation)
router.put('/:id', checkPermission('products.edit'), validateFactoryAccess, validateId, validateProductUpdate, updateProduct);

// Delete product
router.delete('/:id', checkPermission('products.delete'), validateFactoryAccess, validateId, deleteProduct);

module.exports = router;