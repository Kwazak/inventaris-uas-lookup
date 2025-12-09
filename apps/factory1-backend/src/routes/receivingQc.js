/**
 * Receiving QC Routes
 * API endpoints for QC inspection when receiving transfers
 */
const express = require('express');
const router = express.Router();
const ReceivingQcController = require('../controllers/receivingQcController');
const { authenticate } = require('../middleware/auth');

// Apply auth middleware to all routes
router.use(authenticate);

// Inspection CRUD
router.post('/', ReceivingQcController.createInspection);
router.get('/', ReceivingQcController.getInspections);
router.get('/summary', ReceivingQcController.getQcSummary);
router.get('/:id', ReceivingQcController.getInspectionById);

// Inspection workflow
router.post('/:id/start', ReceivingQcController.startInspection);
router.post('/:id/complete', ReceivingQcController.completeInspection);

// Blind spot protection check
router.get('/batch/:batchId/status', ReceivingQcController.checkBatchQcStatus);

module.exports = router;
