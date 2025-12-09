const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const returnToSupplierController = require('../controllers/returnToSupplierController');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Configure multer for delivery note uploads
const deliveryNoteStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../../uploads/delivery-notes');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'delivery-note-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const deliveryNoteFilter = (req, file, cb) => {
  const allowedTypes = /pdf|jpeg|jpg|png|gif/;
  const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = /pdf|image\/(jpeg|png|gif)/.test(file.mimetype);

  if (mimetype && extname) {
    return cb(null, true);
  } else {
    cb(new Error('Only PDF and image files are allowed!'));
  }
};

const deliveryNoteUpload = multer({
  storage: deliveryNoteStorage,
  fileFilter: deliveryNoteFilter,
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

/**
 * @route POST /api/return-to-supplier
 * @desc Create return to supplier
 * @access Private
 */
router.post('/', authenticate, returnToSupplierController.createReturn);

/**
 * @route GET /api/return-to-supplier
 * @desc Get all returns to supplier
 * @access Private
 */
router.get('/', authenticate, returnToSupplierController.getReturns);

/**
 * @route PATCH /api/return-to-supplier/:id
 * @desc Update return status
 * @access Private
 */
router.patch('/:id', authenticate, returnToSupplierController.updateReturnStatus);

/**
 * @route PUT /api/return-to-supplier/:id/ship
 * @desc Ship return to supplier (approve and ship)
 * @access Private
 */
router.put('/:id/ship', authenticate, returnToSupplierController.shipReturn);

/**
 * @route POST /api/return-to-supplier/:id/upload-document
 * @desc Upload delivery note for return
 * @access Private
 */
router.post('/:id/upload-document', authenticate, deliveryNoteUpload.single('file'), returnToSupplierController.uploadDeliveryNote);

module.exports = router;
