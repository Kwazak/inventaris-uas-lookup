const express = require('express');
const router = express.Router();
const materialController = require('../controllers/materialController');

/**
 * GET /api/materials
 * Get all materials
 */
router.get('/', materialController.getMaterials);

/**
 * GET /api/materials/low-stock
 */
router.get('/low-stock', materialController.getLowStockMaterials);

/**
 * GET /api/materials/export
 */
router.get('/export', materialController.exportMaterials);

/**
 * GET /api/materials/:id
 * Get material by ID
 */
router.get('/:id', materialController.getMaterialById);

/**
 * POST /api/materials
 * Create new material
 */
router.post('/', materialController.createMaterial);

/**
 * PUT /api/materials/:id
 * Update material
 */
router.put('/:id', materialController.updateMaterial);

/**
 * DELETE /api/materials/:id
 * Delete material
 */
router.delete('/:id', materialController.deleteMaterial);

module.exports = router;
