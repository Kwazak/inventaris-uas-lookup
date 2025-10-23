const express = require('express');
const router = express.Router();
const transferController = require('../controllers/interFactoryTransferController');
const { authenticate } = require('../middleware/auth');

// All routes require authentication
router.use(authenticate);

// GET /api/inter-factory-transfers - Get all transfers
router.get('/', transferController.getAllTransfers);

// GET /api/inter-factory-transfers/:id - Get transfer by ID
router.get('/:id', transferController.getTransferById);

// POST /api/inter-factory-transfers - Create transfer request
router.post('/', transferController.createTransfer);

// PUT /api/inter-factory-transfers/:id/approve - Approve transfer
router.put('/:id/approve', transferController.approveTransfer);

// PUT /api/inter-factory-transfers/:id/reject - Reject transfer
router.put('/:id/reject', transferController.rejectTransfer);

// PUT /api/inter-factory-transfers/:id/complete - Complete transfer (move stock)
router.put('/:id/complete', transferController.completeTransfer);

// PUT /api/inter-factory-transfers/:id/cancel - Cancel transfer
router.put('/:id/cancel', transferController.cancelTransfer);

module.exports = router;
