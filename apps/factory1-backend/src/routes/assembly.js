/**
 * Assembly Routes
 * API endpoints for assembly process with mandatory batch scanning
 */
const express = require('express');
const router = express.Router();
const AssemblyController = require('../controllers/assemblyController');
const { authenticate } = require('../middleware/auth');

// Apply auth middleware to all routes
router.use(authenticate);

// Session CRUD
router.post('/sessions', AssemblyController.startSession);
router.get('/sessions', AssemblyController.getSessions);
router.get('/sessions/:id', AssemblyController.getSessionById);

// Assembly workflow
router.post('/sessions/:id/scan', AssemblyController.scanInputBatch);
router.post('/sessions/:id/complete', AssemblyController.completeAssembly);
router.post('/sessions/:id/cancel', AssemblyController.cancelSession);

module.exports = router;
