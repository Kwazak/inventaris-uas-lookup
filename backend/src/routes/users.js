const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const { selectFactoryDatabase } = require('../middleware/selectFactoryDb');
const { validateUser, validateUserUpdate, validateId } = require('../middleware/validation');
const {
  getUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
  getUserStats
} = require('../controllers/userController');

// All user management routes require authentication and admin role
router.use(authenticate, selectFactoryDatabase, authorize('admin'));

// Get user statistics
router.get('/stats', getUserStats);

// Get all users
router.get('/', getUsers);

// Get user by ID
router.get('/:id', validateId, getUserById);

// Create new user
router.post('/', validateUser, createUser);

// Update user
router.put('/:id', validateId, validateUserUpdate, updateUser);

// Delete user
router.delete('/:id', validateId, deleteUser);

module.exports = router;
