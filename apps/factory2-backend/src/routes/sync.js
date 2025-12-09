const express = require('express');
const router = express.Router();
const syncController = require('../controllers/syncController');
const transferController = require('../controllers/interFactoryTransferController');
const { authenticate } = require('../middleware/auth');
const { injectDatabase } = require('../middleware/injectDatabase');

// All routes require authentication and database
router.use(authenticate);
router.use(injectDatabase);

// Sync operations
router.post('/materials', syncController.syncMaterials);
router.post('/products', syncController.syncProducts);
router.post('/full', syncController.fullSync);
router.post('/transfer-material', syncController.transferMaterial);

// Sync status
router.get('/status', syncController.getSyncStatus);

// Inter-factory transfers (real implementation)
router.get('/inter-factory-transfers', transferController.getTransfers);
router.post('/inter-factory-transfers/receive', transferController.receiveTransfer);

module.exports = router;
