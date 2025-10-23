const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const { authenticate } = require('../middleware/auth');
const { selectFactoryDatabase } = require('../middleware/selectFactoryDb');
const { validateUser } = require('../middleware/validation');
const {
  register,
  login,
  refreshToken,
  logout,
  getMe,
  updateProfile,
  changePassword
} = require('../controllers/authController');

// Rate limiting for login attempts
// Development: More relaxed limits for testing
const loginLimiter = rateLimit({
  windowMs: process.env.NODE_ENV === 'production' ? 15 * 60 * 1000 : 1 * 60 * 1000, // 15 min (prod) / 1 min (dev)
  max: process.env.NODE_ENV === 'production' ? 5 : 100, // 5 attempts (prod) / 100 attempts (dev)
  message: {
    success: false,
    message: 'Terlalu banyak percobaan login. Silakan coba lagi dalam 15 menit.'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Rate limiting for registration
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: process.env.NODE_ENV === 'production' ? 3 : 50, // 3 registrations (prod) / 50 (dev)
  message: {
    success: false,
    message: 'Terlalu banyak registrasi. Silakan coba lagi nanti.'
  }
});

// Public routes
router.post('/register', registerLimiter, validateUser, register);
router.post('/login', loginLimiter, login);
router.post('/refresh', refreshToken);

// Protected routes
router.use(authenticate, selectFactoryDatabase);
router.post('/logout', logout);
router.get('/me', getMe);
router.put('/profile', updateProfile);
router.put('/password', changePassword);

module.exports = router;