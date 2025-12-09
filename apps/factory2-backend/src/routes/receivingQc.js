/**
 * Receiving QC Routes - Factory 2
 * API endpoints for QC inspection on goods received from Factory 1
 */
const express = require('express');
const router = express.Router();
const ReceivingQcController = require('../controllers/receivingQcController');
const { authenticate } = require('../middleware/auth');

// Apply auth middleware to all routes
router.use(authenticate);

// QC Inspection CRUD
router.post('/', ReceivingQcController.createInspection);
router.get('/', ReceivingQcController.getInspections);
router.get('/cleared', ReceivingQcController.getQCClearedBatches);
router.get('/:id', ReceivingQcController.getInspectionById);
router.put('/:id', ReceivingQcController.updateInspection);

// Complete inspection
router.post('/:id/complete', ReceivingQcController.completeInspection);

// Batch QC status check - BLIND SPOT PROTECTION
router.get('/batch/:batch_id/status', ReceivingQcController.checkBatchQCStatus);

module.exports = router;
