const express = require('express');
const router = express.Router();
const salesOrderController = require('../controllers/salesOrderController');

/**
 * GET /api/sales-orders
 * Get all sales orders (FACTORY 2 ONLY)
 */
router.get('/', salesOrderController.getSalesOrders);

/**
 * GET /api/sales-orders/:id
 * Get sales order by ID
 */
router.get('/:id', salesOrderController.getSalesOrderById);

/**
 * POST /api/sales-orders
 * Create new sales order
 */
router.post('/', salesOrderController.createSalesOrder);

/**
 * PUT /api/sales-orders/:id
 * Update sales order
 */
router.put('/:id', salesOrderController.updateSalesOrder);

/**
 * PATCH /api/sales-orders/:id/status
 * Update sales order status
 */
router.patch('/:id/status', salesOrderController.updateSalesOrder);

/**
 * POST /api/sales-orders/:id/cancel
 * Cancel sales order
 */
router.post('/:id/cancel', salesOrderController.cancelSalesOrder);

module.exports = router;
