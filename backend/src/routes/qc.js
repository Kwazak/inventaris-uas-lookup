const express = require('express');
const router = express.Router();
const qcStandardController = require('../controllers/qc/qcStandardController');
const qcInspectionController = require('../controllers/qc/qcInspectionController');
const qcApprovalController = require('../controllers/qc/qcApprovalController');
const qcStatisticsController = require('../controllers/qc/qcStatisticsController');
const { authenticate } = require('../middleware/auth');
const { selectFactoryDatabase } = require('../middleware/selectFactoryDb');
const { validateFactoryAccess } = require('../middleware/factoryFilter');
const { body, validationResult } = require('express-validator');

// Validation middleware
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation Error',
      errors: errors.array()
    });
  }
  next();
};

// Apply authentication and factory database selector to all routes
router.use(authenticate, selectFactoryDatabase);

/**
 * QC Standards Routes
 */

// GET /api/qc/standards - Get all QC standards
router.get('/standards', qcStandardController.getAllStandards);

// GET /api/qc/standards/:item_type/:item_id - Get standards for specific item
router.get('/standards/:item_type/:item_id', qcStandardController.getStandardsByItem);

// GET /api/qc/standards/:id - Get QC standard by ID
router.get('/standards/:id', qcStandardController.getStandardById);

// POST /api/qc/standards - Create new QC standard
router.post(
  '/standards',
  [
    body('standard_code').notEmpty().withMessage('Kode standar harus diisi'),
    body('item_type').isIn(['material', 'product']).withMessage('Tipe item harus material atau product'),
    body('item_id').isInt({ min: 1 }).withMessage('ID item harus diisi'),
    body('parameter_name').notEmpty().withMessage('Nama parameter harus diisi'),
    handleValidationErrors
  ],
  qcStandardController.createStandard
);

// PUT /api/qc/standards/:id - Update QC standard
router.put('/standards/:id', qcStandardController.updateStandard);

// DELETE /api/qc/standards/:id - Delete QC standard
router.delete('/standards/:id', qcStandardController.deleteStandard);

/**
 * QC Inspections Routes
 */

// GET /api/qc/inspections - Get all QC inspections
router.get('/inspections', qcInspectionController.getAllInspections);

// GET /api/qc/inspections/:id - Get QC inspection by ID
router.get('/inspections/:id', qcInspectionController.getInspectionById);

// POST /api/qc/inspections - Create new QC inspection
router.post(
  '/inspections',
  validateFactoryAccess,
  [
    body('reference_type').isIn(['work_order', 'purchase_order', 'stock', 'other']).withMessage('Tipe referensi harus work_order, purchase_order, stock, atau other'),
    body('item_type').isIn(['material', 'product']).withMessage('Tipe item harus material atau product'),
    body('item_id').isInt({ min: 1 }).withMessage('ID item harus diisi'),
    body('quantity_inspected').isFloat({ gt: 0 }).withMessage('Jumlah yang diinspeksi harus diisi'),
    handleValidationErrors
  ],
  qcInspectionController.createInspection
);

// PUT /api/qc/inspections/:id - Update QC inspection
router.put('/inspections/:id', validateFactoryAccess, qcInspectionController.updateInspection);

// POST /api/qc/inspections/:id/complete - Complete QC inspection (move good products to stock)
router.post(
  '/inspections/:id/complete',
  validateFactoryAccess,
  [
    body('quantity_passed').isFloat({ min: 0 }).withMessage('Quantity passed harus angka >= 0'),
    body('quantity_failed').isFloat({ min: 0 }).withMessage('Quantity failed harus angka >= 0'),
    handleValidationErrors
  ],
  qcInspectionController.completeInspection
);

// DELETE /api/qc/inspections/:id - Delete QC inspection
router.delete('/inspections/:id', validateFactoryAccess, qcInspectionController.deleteInspection);

// PATCH /api/qc/inspections/:id/approve - Approve/reject QC inspection
router.patch(
  '/inspections/:id/approve',
  validateFactoryAccess,
  [
    body('approval_status').isIn(['approved', 'rejected']).withMessage('Status approval harus approved atau rejected'),
    handleValidationErrors
  ],
  qcApprovalController.approveInspection
);

/**
 * QC Statistics Routes
 */

// GET /api/qc/statistics - Get QC statistics
router.get('/statistics', qcStatisticsController.getStatistics);

module.exports = router;

module.exports = router;
