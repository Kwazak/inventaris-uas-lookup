// Routes for assembly orders (sandal assembly)
const express = require('express');
const router = express.Router();
const {
  createAssemblyOrder,
  getAssemblyOrders,
  startAssembly,
  completeAssembly,
  getAssemblyOrderById,
  cancelAssemblyOrder
} = require('../controllers/assemblyController');

// All routes require authentication
// Add auth middleware in app.js

/**
 * @route POST /api/assembly-orders
 * @desc Create new assembly order
 * @body {final_product_sku, final_product_name, quantity, upper_source_id, bottom_source_id, notes}
 */
router.post('/', createAssemblyOrder);

/**
 * @route GET /api/assembly-orders
 * @desc Get all assembly orders
 * @query {status}
 */
router.get('/', getAssemblyOrders);

/**
 * @route GET /api/assembly-orders/:id
 * @desc Get assembly order by ID
 */
router.get('/:id', getAssemblyOrderById);

/**
 * @route POST /api/assembly-orders/:id/start
 * @desc Start assembly process (deduct materials)
 */
router.post('/:id/start', startAssembly);

/**
 * @route POST /api/assembly-orders/:id/complete
 * @desc Complete assembly (create finished product)
 * @body {actual_quantity?}
 */
router.post('/:id/complete', completeAssembly);

/**
 * @route POST /api/assembly-orders/:id/cancel
 * @desc Cancel assembly order (release reservations)
 */
router.post('/:id/cancel', cancelAssemblyOrder);

module.exports = router;
