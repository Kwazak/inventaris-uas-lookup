const express = require('express');
const router = express.Router();
const stockController = require('../controllers/stockController');

router.get('/summary', stockController.getStockSummary);
router.get('/logs', stockController.getStockLogs);
router.get('/movements', stockController.getAllStockMovements);
router.get('/movements/:itemType/:itemId', stockController.getStockMovementsByItem);
router.post('/adjust', stockController.adjustStock);

module.exports = router;
