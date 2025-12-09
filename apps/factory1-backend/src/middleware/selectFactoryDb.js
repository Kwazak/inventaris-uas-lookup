// =====================================================
// FACTORY DATABASE SELECTOR MIDDLEWARE
// =====================================================
// Automatically selects the correct factory database
// based on user's factory_id
// =====================================================

const { getFactoryDb, getAuthDb } = require('../config/hybridDatabase');
const logger = require('../config/logger');

/**
 * Middleware to select factory database based on user's factory_id
 * Attaches the correct database instance to req.factoryDb
 */
const selectFactoryDatabase = (req, res, next) => {
  try {
    // Admin users can access any factory via query param, body, or session
    if (req.user && req.user.role === 'admin') {
      // Priority order: query param > body param > session > user's default factory > factory 1
      const targetFactoryId = 
        req.query.factory_id || 
        req.body.factory_id || 
        req.session?.selectedFactoryId || 
        req.user.factory_id || 
        1; // Default to factory 1 for admin
      
      req.factoryDb = getFactoryDb(targetFactoryId);
      req.factoryId = parseInt(targetFactoryId);
      logger.info(`Admin accessing factory ${targetFactoryId} database (source: ${
        req.query.factory_id ? 'query' : 
        req.body.factory_id ? 'body' : 
        req.session?.selectedFactoryId ? 'session' : 
        req.user.factory_id ? 'user' : 'default'
      })`);
    } 
    // Non-admin users can only access their own factory
    else if (req.user && req.user.factory_id) {
      req.factoryDb = getFactoryDb(req.user.factory_id);
      req.factoryId = req.user.factory_id;
      logger.info(`User ${req.user.username} accessing factory ${req.user.factory_id} database`);
    } 
    // No user or no factory_id - error
    else {
      logger.warn('No factory_id found for user');
      return res.status(403).json({
        success: false,
        message: 'User tidak memiliki akses ke factory manapun'
      });
    }
    
    // Also attach auth database
    req.authDb = getAuthDb();
    
    next();
  } catch (error) {
    logger.error('Error selecting factory database:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengakses database factory',
      error: error.message
    });
  }
};

/**
 * Middleware variant that doesn't require authentication
 * Useful for public endpoints that need to access specific factory
 */
const selectFactoryDatabasePublic = (req, res, next) => {
  try {
    const factoryId = req.query.factory_id || req.params.factory_id || req.body.factory_id;
    
    if (!factoryId) {
      return res.status(400).json({
        success: false,
        message: 'Factory ID required'
      });
    }
    
    req.factoryDb = getFactoryDb(factoryId);
    req.factoryId = parseInt(factoryId);
    req.authDb = getAuthDb();
    
    next();
  } catch (error) {
    logger.error('Error selecting factory database (public):', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengakses database factory',
      error: error.message
    });
  }
};

/**
 * Get query interface for factory database
 * Helper function to execute raw queries
 */
const queryFactory = async (req, query, options = {}) => {
  if (!req.factoryDb) {
    throw new Error('Factory database not initialized');
  }
  
  return await req.factoryDb.query(query, {
    type: req.factoryDb.QueryTypes.SELECT,
    ...options
  });
};

/**
 * Validate factory access for non-admin users
 * Prevents users from accessing other factory's data
 */
const validateFactoryAccess = (req, res, next) => {
  try {
    // Skip validation for admin
    if (req.user && req.user.role === 'admin') {
      return next();
    }
    
    // Check if trying to access different factory
    const requestedFactoryId = req.query.factory_id || req.body.factory_id || req.params.factory_id;
    
    if (requestedFactoryId && parseInt(requestedFactoryId) !== req.user.factory_id) {
      logger.warn(`User ${req.user.username} tried to access factory ${requestedFactoryId} but belongs to factory ${req.user.factory_id}`);
      return res.status(403).json({
        success: false,
        message: 'Anda tidak memiliki akses ke factory lain'
      });
    }
    
    next();
  } catch (error) {
    logger.error('Error validating factory access:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal memvalidasi akses factory'
    });
  }
};

module.exports = {
  selectFactoryDatabase,
  selectFactoryDatabasePublic,
  queryFactory,
  validateFactoryAccess
};
