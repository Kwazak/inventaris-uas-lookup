/**
 * Inter-Factory Return Routes - Factory 2
 * API endpoints for returns from F2 to F1 with disposition workflow
 */
const express = require('express');
const router = express.Router();
const InterFactoryReturnController = require('../controllers/interFactoryReturnController');
const { authenticate } = require('../middleware/auth');

// Apply auth middleware to all routes
router.use(authenticate);

// Return CRUD
router.post('/', InterFactoryReturnController.createReturn);
router.get('/', InterFactoryReturnController.getReturns);
router.get('/:id', InterFactoryReturnController.getReturnById);

// Status workflow
router.put('/:id/status', InterFactoryReturnController.updateStatus);

// Disposition workflow
router.post('/:id/disposition', InterFactoryReturnController.makeDisposition);
router.post('/:id/execute', InterFactoryReturnController.executeDisposition);

module.exports = router;
