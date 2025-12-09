const express = require('express');
const router = express.Router();
const uploadController = require('../controllers/uploadController');

// Upload defect images
router.post('/defect-images', uploadController.uploadDefectImages);

module.exports = router;
