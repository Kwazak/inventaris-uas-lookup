/**
 * Batch Routes - Factory 2
 * API endpoints for batch management and genealogy tracking
 */
const express = require('express');
const router = express.Router();
const BatchController = require('../controllers/batchController');
const { authenticate } = require('../middleware/auth');

// Apply auth middleware to all routes
router.use(authenticate);

// Batch CRUD
router.post('/', BatchController.createBatch);
router.get('/', BatchController.getBatches);
router.get('/:id', BatchController.getBatchById);

// Genealogy
router.get('/:id/genealogy', BatchController.getGenealogyTree);
router.post('/link', BatchController.linkBatches);

// Inventory movements
router.post('/:id/inventory', BatchController.updateBatchInventory);

module.exports = router;
