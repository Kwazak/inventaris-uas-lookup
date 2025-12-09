const express = require('express');
const router = express.Router();
const qcInspectionController = require('../controllers/qc/qcInspectionController');
const qcStandardController = require('../controllers/qc/qcStandardController');
const qcStatisticsController = require('../controllers/qc/qcStatisticsController');
const qcDashboardController = require('../controllers/qc/qcDashboardController');
const qcDefectController = require('../controllers/qc/qcDefectController');

// QC Inspections
router.get('/inspections', qcInspectionController.getAllInspections);
router.get('/inspections/:id', qcInspectionController.getInspectionById);
router.post('/inspections', qcInspectionController.createInspection);
router.put('/inspections/:id', qcInspectionController.updateInspection);
router.post('/inspections/:id/complete', qcInspectionController.completeInspection);
router.delete('/inspections/:id', qcInspectionController.deleteInspection);

// QC Standards
router.get('/standards', qcStandardController.getAllStandards);
router.get('/standards/item/:itemType/:itemId', qcStandardController.getStandardsByItem);
router.get('/standards/:id', qcStandardController.getStandardById);
router.post('/standards', qcStandardController.createStandard);
router.put('/standards/:id', qcStandardController.updateStandard);
router.delete('/standards/:id', qcStandardController.deleteStandard);

// QC Statistics
router.get('/statistics', qcStatisticsController.getStatistics);

// QC Defects
router.get('/defects', qcDefectController.getAllDefects);
router.get('/defects/:id', qcDefectController.getDefectById);
router.post('/defects/batch', qcDefectController.createDefectsBatch); // Batch create
router.post('/defects', qcDefectController.createDefect);
router.put('/defects/:id', qcDefectController.updateDefect);
router.patch('/defects/:id', qcDefectController.updateDefect); // ✅ Add PATCH support
router.delete('/defects/:id', qcDefectController.deleteDefect);

// QC Defect Types
router.get('/defect-types', qcDefectController.getDefectTypes);

// QC Dashboard endpoints
router.get('/dashboard/summary', qcDashboardController.getDashboardSummary);
router.get('/dashboard/defects-by-severity', qcDashboardController.getDefectsBySeverity);
router.get('/dashboard/defects-by-type', qcDashboardController.getDefectsByType);
router.get('/dashboard/recent-inspections', qcDashboardController.getRecentInspections);
router.get('/dashboard/pass-rate-trend', qcDashboardController.getPassRateTrend);

// Additional dashboard endpoints for compatibility with Factory 2 frontend
router.get('/dashboard/kpi', qcDashboardController.getKPI);
router.get('/dashboard/pareto', qcDashboardController.getPareto);
router.get('/dashboard/root-cause', qcDashboardController.getRootCause);
router.get('/dashboard/copq-trend', qcDashboardController.getCOPQTrend);
router.get('/dashboard/category-performance', qcDashboardController.getCategoryPerformance);

module.exports = router;
