// Routes for inter-factory inventory management
const express = require('express');
const router = express.Router();
const {
  receiveTransfer,
  getInventory,
  reserveForAssembly,
  releaseReservation,
  getInventoryById
} = require('../controllers/interFactoryInventoryController');

// All routes require authentication
// Add auth middleware in app.js

/**
 * @route POST /api/inter-factory-inventory/receive
 * @desc Receive transfer from Factory 1 (boots or uppers)
 * @body {transfer_id, product_type, sku, description, quantity, unit}
 */
router.post('/receive', receiveTransfer);

/**
 * @route GET /api/inter-factory-inventory
 * @desc Get all inter-factory inventory
 * @query {product_type, status}
 */
router.get('/', getInventory);

/**
 * @route GET /api/inter-factory-inventory/:id
 * @desc Get inventory by ID
 */
router.get('/:id', getInventoryById);

/**
 * @route POST /api/inter-factory-inventory/:id/reserve
 * @desc Reserve upper for assembly
 * @body {quantity}
 */
router.post('/:id/reserve', reserveForAssembly);

/**
 * @route POST /api/inter-factory-inventory/:id/release
 * @desc Release reservation
 * @body {quantity}
 */
router.post('/:id/release', releaseReservation);

module.exports = router;
