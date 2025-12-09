const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const {
  getSuppliers,
  getSupplierById,
  createSupplier,
  updateSupplier,
  deleteSupplier,
  getSupplierMaterials,
  addMaterialsToSupplier,
  removeMaterialFromSupplier
} = require('../controllers/suppliers');

// All routes require authentication
router.use(authenticate);

// Get all suppliers
router.get('/', getSuppliers);

// Get supplier by ID
router.get('/:id', getSupplierById);

// Get materials for a supplier
router.get('/:id/materials', getSupplierMaterials);

// Add materials to supplier
router.post('/:id/materials', addMaterialsToSupplier);

// Remove material from supplier
router.delete('/:id/materials/:materialId', removeMaterialFromSupplier);

// Create new supplier
router.post('/', createSupplier);

// Update supplier
router.put('/:id', updateSupplier);

// Delete supplier
router.delete('/:id', deleteSupplier);

module.exports = router;
