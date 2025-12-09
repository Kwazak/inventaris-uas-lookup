const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');

/**
 * POST /api/auth/login
 */
router.post('/login', authController.login);

/**
 * POST /api/auth/register
 */
router.post('/register', authController.register);

/**
 * POST /api/auth/logout
 */
router.post('/logout', authController.logout);

/**
 * GET /api/auth/me
 */
router.get('/me', authController.getMe);

/**
 * POST /api/auth/refresh-token
 */
router.post('/refresh-token', authController.refreshToken);

module.exports = router;
