const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const { checkPermission } = require('../middleware/rbac');
const { selectFactoryDatabase } = require('../middleware/selectFactoryDb');
const { validateFactoryAccess } = require('../middleware/factoryFilter');
const { validateMaterial, validateMaterialUpdate, validateId, validatePagination } = require('../middleware/validation');
const {
  getMaterials,
  getMaterialById,
  createMaterial,
  updateMaterial,
  deleteMaterial,
  getLowStockMaterials,
  exportMaterials
} = require('../controllers/materialController');

// Apply factory database selector to all routes
router.use(authenticate, selectFactoryDatabase);

// Get all materials - Requires 'materials.view' permission
router.get('/', checkPermission('materials.view'), validatePagination, getMaterials);

// Get low stock materials - Requires 'stock.alerts' permission
router.get('/low-stock', checkPermission('stock.alerts'), getLowStockMaterials);

// Export materials - Requires 'materials.export' permission
router.get('/export', checkPermission('materials.export'), exportMaterials);

// Get material by ID - Requires 'materials.view' permission
router.get('/:id', checkPermission('materials.view'), validateId, getMaterialById);

// Create new material - Requires 'materials.create' permission
router.post('/', checkPermission('materials.create'), validateFactoryAccess, validateMaterial, createMaterial);

// Update material - Requires 'materials.edit' permission
router.put('/:id', checkPermission('materials.edit'), validateFactoryAccess, validateId, validateMaterialUpdate, updateMaterial);

// Delete material - Requires 'materials.delete' permission
router.delete('/:id', checkPermission('materials.delete'), validateFactoryAccess, validateId, deleteMaterial);

module.exports = router;