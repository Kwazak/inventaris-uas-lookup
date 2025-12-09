/**
 * Inter-Factory Return Routes
 * API endpoints for return management and disposition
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
router.get('/summary/disposition', InterFactoryReturnController.getDispositionSummary);
router.get('/:id', InterFactoryReturnController.getReturnById);

// Status updates
router.post('/:id/status', InterFactoryReturnController.updateReturnStatus);

// Disposition workflow
router.post('/:id/disposition/decide', InterFactoryReturnController.makeDispositionDecision);
router.post('/:id/disposition/execute', InterFactoryReturnController.executeDisposition);

module.exports = router;
