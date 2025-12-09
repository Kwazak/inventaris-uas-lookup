const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { runSupplierMaterialsMigration } = require('../controllers/migrations');

// All routes require authentication
router.use(authenticate);

// Run supplier materials migration
router.post('/supplier-materials', runSupplierMaterialsMigration);

module.exports = router;
