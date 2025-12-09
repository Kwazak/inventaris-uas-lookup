const express = require('express');
const router = express.Router();
const bomController = require('../controllers/bomController');

router.get('/', bomController.getBOMs);
router.get('/:id', bomController.getBOMById);
router.get('/product/:productId', bomController.getBOMByProductId);
router.post('/', bomController.createBOM);
router.post('/calculate-requirements', bomController.calculateRequirements);
router.put('/:id', bomController.updateBOM);
router.delete('/:id', bomController.deleteBOM);

module.exports = router;
