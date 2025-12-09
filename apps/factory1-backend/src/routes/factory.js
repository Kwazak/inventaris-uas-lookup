const express = require('express');
const router = express.Router();
const factoryInfoController = require('../controllers/factoryInfoController');
const { authenticate } = require('../middleware/auth');

// GET /api/factory/info - Get factory information
router.get('/info', factoryInfoController.getFactoryInfo);

// POST /api/factories/switch - Switch factory context (stub)
router.post('/switch', authenticate, async (req, res) => {
  try {
    const { factory_id } = req.body;
    
    // This is a stub implementation
    // In a real implementation, this would switch the user's active factory context
    res.json({
      success: true,
      message: 'Factory switch not implemented in single-factory backend',
      data: {
        current_factory: process.env.FACTORY_ID || '1',
        requested_factory: factory_id,
        note: 'This backend only serves Factory 1. Use multi-factory backend for switching.'
      }
    });
  } catch (error) {
    console.error('Error in factory switch:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to switch factory',
      error: error.message
    });
  }
});

module.exports = router;
