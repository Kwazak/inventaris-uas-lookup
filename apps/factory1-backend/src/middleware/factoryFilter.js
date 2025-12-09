// Middleware to automatically filter queries by factory_id
const logger = require('../config/logger');

/**
 * Factory Filter Middleware
 * Automatically adds factory_id filter to queries based on user's assigned factory
 * 
 * Rules:
 * - Super admin (factory_id = null): Can access all factories, use req.query.factory_id if provided
 * - Factory staff (factory_id = 1 or 2): Can only access their assigned factory
 */
const factoryFilter = (req, res, next) => {
  try {
    const user = req.user;
    
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User tidak terautentikasi'
      });
    }

    // Super admin (factory_id = null) can access all factories
    if (user.factory_id === null || user.factory_id === undefined) {
      // If query has factory_id, use it; otherwise allow all
      req.factoryId = req.query.factory_id ? parseInt(req.query.factory_id) : null;
      req.isSuperAdmin = true;
      logger.debug(`Super admin access - factory_id: ${req.factoryId || 'all'}`);
    } else {
      // Factory staff can only access their assigned factory
      req.factoryId = user.factory_id;
      req.isSuperAdmin = false;
      logger.debug(`Factory staff access - factory_id: ${req.factoryId}`);
      
      // If user tries to access different factory, reject
      if (req.query.factory_id && parseInt(req.query.factory_id) !== user.factory_id) {
        return res.status(403).json({
          success: false,
          message: 'Akses ditolak. Anda hanya bisa akses data pabrik Anda sendiri.'
        });
      }
    }

    next();
  } catch (error) {
    logger.error('Error in factory filter middleware:', error);
    res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan pada filter pabrik',
      error: error.message
    });
  }
};

/**
 * Add factory filter to Sequelize where clause
 */
const addFactoryFilter = (whereClause, factoryId) => {
  if (factoryId !== null && factoryId !== undefined) {
    whereClause.factory_id = factoryId;
  }
  return whereClause;
};

/**
 * Validate factory access for create/update operations
 */
const validateFactoryAccess = (req, res, next) => {
  try {
    const user = req.user;
    // Check factory_id from body, header, or factoryId from middleware
    const requestedFactoryId = req.body.factory_id || req.headers['x-factory-id'] || req.factoryId;

    // Super admin can create/update for any factory
    if (user.factory_id === null || user.factory_id === undefined) {
      // If no factory_id in body/header, require it
      if (!requestedFactoryId) {
        return res.status(400).json({
          success: false,
          message: 'factory_id harus disertakan untuk operasi ini'
        });
      }
      // Set factory_id in body for controller to use
      req.body.factory_id = parseInt(requestedFactoryId);
      next();
    } else {
      // Factory staff can only create/update for their factory
      if (requestedFactoryId && parseInt(requestedFactoryId) !== user.factory_id) {
        return res.status(403).json({
          success: false,
          message: 'Anda hanya bisa membuat/mengubah data untuk pabrik Anda sendiri'
        });
      }
      // Auto-set factory_id to user's factory
      req.body.factory_id = user.factory_id;
      next();
    }
  } catch (error) {
    logger.error('Error in validate factory access:', error);
    res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan pada validasi akses pabrik',
      error: error.message
    });
  }
};

module.exports = {
  factoryFilter,
  addFactoryFilter,
  validateFactoryAccess
};
