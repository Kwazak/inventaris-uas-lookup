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
  addSupplierMaterials,
  updateSupplierMaterial,
  removeSupplierMaterial
} = require('../controllers/suppliers');

// All routes require authentication
router.use(authenticate);

// Get all suppliers
router.get('/', getSuppliers);

// Get supplier by ID
router.get('/:id', getSupplierById);

// Create new supplier
router.post('/', createSupplier);

// Update supplier
router.put('/:id', updateSupplier);

// Delete supplier
router.delete('/:id', deleteSupplier);

// Supplier Materials Management
router.get('/:id/materials', getSupplierMaterials);
router.post('/:id/materials', addSupplierMaterials);
router.put('/:id/materials/:materialId', updateSupplierMaterial);
router.delete('/:id/materials/:materialId', removeSupplierMaterial);

module.exports = router;
