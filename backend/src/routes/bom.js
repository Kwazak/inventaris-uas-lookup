const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const { checkPermission } = require('../middleware/rbac');
const { selectFactoryDatabase } = require('../middleware/selectFactoryDb');
const { validateFactoryAccess } = require('../middleware/factoryFilter');
const { validateBOM, validateBOMUpdate, validateId, validatePagination } = require('../middleware/validation');
const {
  getBOMs,
  getBOMById,
  createBOM,
  updateBOM,
  deleteBOM,
  getBOMByProductId
} = require('../controllers/bomController');

// Apply factory database selector to all routes
router.use(authenticate, selectFactoryDatabase);

// Get all BOM items
router.get('/', checkPermission('bom.view'), validatePagination, getBOMs);

// Get BOM by product ID
router.get('/product/:productId', checkPermission('bom.view'), getBOMByProductId);

// Get BOM by ID
router.get('/:id', checkPermission('bom.view'), validateId, getBOMById);

// Create new BOM
router.post('/', checkPermission('bom.create'), validateFactoryAccess, validateBOM, createBOM);

// Update BOM
router.put('/:id', checkPermission('bom.edit'), validateFactoryAccess, validateId, validateBOMUpdate, updateBOM);

// Delete BOM
router.delete('/:id', checkPermission('bom.delete'), validateFactoryAccess, validateId, deleteBOM);

module.exports = router;