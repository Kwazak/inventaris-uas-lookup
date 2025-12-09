const express = require('express');
const router = express.Router();
const workOrderController = require('../controllers/workOrderController');
const { authenticate } = require('../middleware/auth');

// Apply authentication to all work order routes
router.use(authenticate);

router.get('/', workOrderController.getWorkOrders);
router.get('/:id', workOrderController.getWorkOrderById);
router.get('/:id/bom-requirements', workOrderController.getWorkOrderBOMRequirements);
router.post('/', workOrderController.createWorkOrder);
router.put('/:id', workOrderController.updateWorkOrder);
router.delete('/:id', workOrderController.deleteWorkOrder);
router.post('/:id/start', workOrderController.startWorkOrder);
router.post('/:id/complete', workOrderController.completeWorkOrder);
router.post('/:id/cancel', workOrderController.cancelWorkOrder);

module.exports = router;
