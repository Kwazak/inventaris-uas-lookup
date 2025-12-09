/**
 * Batch Routes
 * API endpoints for batch management and traceability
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
router.get('/number/:batchNumber', BatchController.getBatchByNumber);
router.patch('/:id/status', BatchController.updateBatchStatus);

// Traceability
router.get('/:id/genealogy', BatchController.getGenealogyTree);

module.exports = router;
