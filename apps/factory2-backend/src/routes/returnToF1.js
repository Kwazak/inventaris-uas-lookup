const express = require('express');
const router = express.Router();
const returnToF1Controller = require('../controllers/returnToF1Controller');

// Debug middleware
router.use((req, res, next) => {
  console.log(`[ROUTE DEBUG] ${req.method} ${req.path}`);
  console.log(`[ROUTE DEBUG] Body:`, req.body);
  console.log(`[ROUTE DEBUG] Params:`, req.params);
  next();
});

// Return to F1 requests
router.get('/requests', returnToF1Controller.getAllRequests);
router.get('/requests/:id', returnToF1Controller.getRequestById);
router.put('/requests/:id/approve', returnToF1Controller.approveRequest);
router.delete('/requests/:id', returnToF1Controller.cancelRequest);

module.exports = router;
