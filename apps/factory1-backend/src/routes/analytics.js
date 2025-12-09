/**
 * Analytics Routes
 * API endpoints for advanced dashboard visualizations
 */
const express = require('express');
const router = express.Router();
const AnalyticsController = require('../controllers/analyticsController');
const { authenticate } = require('../middleware/auth');

// Apply auth middleware
router.use(authenticate);

// 1. Sankey Diagram - Material Flow & Losses (Combined F1+F2)
router.get('/sankey', AnalyticsController.getSankeyData);

// 2. Sunburst Chart - Return Disposition Hierarchy (Primarily F1)
router.get('/sunburst', AnalyticsController.getSunburstData);

// 3. Traceability Tree - Product Genealogy (Centralized)
router.get('/traceability', AnalyticsController.getTraceabilityTree);
router.get('/batches/search', AnalyticsController.searchBatches);

// 4. Defect Rate Trend - QC Performance Over Time (Separated per factory)
router.get('/defect-trend', AnalyticsController.getDefectTrend);

module.exports = router;
