const express = require('express');
const router = express.Router();

/**
 * GET /api/pos
 * Get POS transactions (FACTORY 2 ONLY)
 */
router.get('/', async (req, res) => {
  try {
    res.json({
      success: true,
      message: 'POS System - Factory 2 ONLY',
      transactions: [],
      note: 'This endpoint is ONLY available for Factory 2 (Retail Hub)'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * POST /api/pos/transactions
 * Create POS transaction
 */
router.post('/transactions', async (req, res) => {
  try {
    res.json({
      success: true,
      message: 'POS transaction created - Factory 2',
      data: { id: 1, ...req.body }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

module.exports = router;
