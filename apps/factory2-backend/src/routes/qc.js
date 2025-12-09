const express = require('express');
const router = express.Router();
const qcInspectionController = require('../controllers/qc/qcInspectionController');
const qcStandardController = require('../controllers/qc/qcStandardController');
const qcStatisticsController = require('../controllers/qc/qcStatisticsController');
const qcDefectController = require('../controllers/qc/qcDefectController');
const qcDashboardController = require('../controllers/qc/qcDashboardController');
const qcApprovalController = require('../controllers/qc/qcApprovalController');
const returnToF1Controller = require('../controllers/returnToF1Controller');
const defectReturnController = require('../controllers/defectReturnController');

// QC Inspections
router.get('/inspections', qcInspectionController.getAllInspections);
router.get('/inspections/:id', qcInspectionController.getInspectionById);
router.post('/inspections', qcInspectionController.createInspection);
router.put('/inspections/:id', qcInspectionController.updateInspection);
router.post('/inspections/:id/complete', qcInspectionController.completeInspection);
router.put('/inspections/:id/approve', qcApprovalController.approveInspection);
router.post('/inspections/:id/return-to-f1', returnToF1Controller.createReturnRequest);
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
router.get('/dashboard/stats', qcStatisticsController.getDashboardStats);

// QC Defects
router.get('/defect-types', qcDefectController.getDefectTypes); // Must be before /:id route
router.get('/defects', qcDefectController.getAllDefects);
router.post('/defects/batch', qcDefectController.createDefectsBatch); // Batch create
router.post('/defects', qcDefectController.createDefect);
router.get('/defects/:id', qcDefectController.getDefectById);
router.put('/defects/:id', qcDefectController.updateDefect);

// Defect Returns to F1
router.post('/defects/:id/return-to-f1', defectReturnController.createDefectReturn);
router.get('/defects/returns', defectReturnController.getDefectReturns);
router.post('/defects/returns/:id/approve', defectReturnController.approveDefectReturn);
router.post('/defects/returns/:id/ship', defectReturnController.shipDefectReturn);

// QC Dashboard endpoints
router.get('/dashboard/kpi', qcDashboardController.getKPI);
router.get('/dashboard/pareto', qcDashboardController.getPareto);
router.get('/dashboard/root-cause', qcDashboardController.getRootCause);
router.get('/dashboard/copq-trend', qcDashboardController.getCOPQTrend);
router.get('/dashboard/category-performance', qcDashboardController.getCategoryPerformance);

module.exports = router;
