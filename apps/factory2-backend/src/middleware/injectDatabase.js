// Middleware to inject database instances into request
// Factory 1 only has one database (factory_inventory)

const { sequelize, authDatabase } = require('../utils/database');
const logger = require('../config/logger');

/**
 * Inject database instance into req.factoryDb
 * Factory 1 always uses factory_inventory database
 */
const injectDatabase = (req, res, next) => {
  try {
    console.log('🔧 [injectDatabase] Injecting database for request:', req.method, req.path);
    
    // Inject the single sequelize instance
    req.factoryDb = sequelize;
    req.authDb = authDatabase; // Use dedicated auth database
    req.factoryId = parseInt(process.env.FACTORY_ID) || 1;
    
    // Add db object for backward compatibility
    req.db = {
      inventoryDb: sequelize,
      authDb: authDatabase
    };
    
    console.log('✅ [injectDatabase] Database injected successfully. factoryDb:', typeof req.factoryDb, 'authDb:', typeof req.authDb);
    logger.debug(`Database injected for Factory ${req.factoryId}`);
    next();
  } catch (error) {
    console.error('❌ [injectDatabase] Error injecting database:', error);
    logger.error('Error injecting database:', error);
    return res.status(500).json({
      success: false,
      message: 'Database connection error',
      error: error.message
    });
  }
};

module.exports = {
  injectDatabase
};
