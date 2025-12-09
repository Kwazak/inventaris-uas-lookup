/**
 * Assembly Session Routes - Factory 2
 * API endpoints for assembly process with mandatory batch scanning
 * Note: This is separate from the existing assembly.js which handles assembly orders
 */
const express = require('express');
const router = express.Router();
const AssemblySessionController = require('../controllers/assemblySessionController');
const { authenticate } = require('../middleware/auth');

// Apply auth middleware to all routes
router.use(authenticate);

// Session CRUD
router.post('/', AssemblySessionController.startSession);
router.get('/', AssemblySessionController.getSessions);
router.get('/:id', AssemblySessionController.getSessionById);

// Assembly workflow
router.post('/:id/scan', AssemblySessionController.scanInputBatch);
router.post('/:id/complete', AssemblySessionController.completeAssembly);
router.post('/:id/cancel', AssemblySessionController.cancelSession);

module.exports = router;
