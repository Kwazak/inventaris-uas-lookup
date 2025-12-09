const express = require('express');
const router = express.Router();
const poController = require('../controllers/poController');

router.get('/', poController.getPurchaseOrders);
router.get('/:id', poController.getPurchaseOrderById);
router.post('/', poController.createPurchaseOrder);
router.put('/:id', poController.updatePurchaseOrder);
router.delete('/:id', poController.deletePurchaseOrder);
router.post('/:id/receive', poController.receivePurchaseOrder);
router.post('/:id/approve', poController.approvePurchaseOrder);
router.post('/:id/cancel', poController.cancelPurchaseOrder);

module.exports = router;
