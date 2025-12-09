const { Sequelize } = require('sequelize');
const logger = require('../config/logger');
const InterFactorySyncService = require('../services/interFactorySyncService');

/**
 * Get the other factory's database connection
 */
const getOtherFactoryDb = (currentFactoryId) => {
  const otherFactoryId = currentFactoryId === 1 ? 2 : 1;
  const dbName = `factory${otherFactoryId}_inventory`;
  
  const config = {
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 3306,
    dialect: 'mysql',
    logging: false,
    pool: { max: 5, min: 0, acquire: 30000, idle: 10000 }
  };
  
  return new Sequelize(dbName, process.env.DB_USER, process.env.DB_PASSWORD, config);
};

/**
 * Sync materials to other factory
 */
const syncMaterials = async (req, res) => {
  try {
    const currentFactoryId = parseInt(process.env.FACTORY_ID) || req.factoryId;
    const targetFactoryId = currentFactoryId === 1 ? 2 : 1;
    
    const targetDb = getOtherFactoryDb(currentFactoryId);
    const syncService = new InterFactorySyncService(
      req.factoryDb,
      targetDb,
      currentFactoryId,
      targetFactoryId
    );
    
    const result = await syncService.syncMaterials();
    
    await targetDb.close();
    
    res.status(200).json({
      success: true,
      message: 'Materials synced successfully',
      data: result
    });
  } catch (error) {
    logger.error('Error syncing materials:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to sync materials',
      error: error.message
    });
  }
};

/**
 * Sync products to other factory
 */
const syncProducts = async (req, res) => {
  try {
    const currentFactoryId = parseInt(process.env.FACTORY_ID) || req.factoryId;
    const targetFactoryId = currentFactoryId === 1 ? 2 : 1;
    
    const targetDb = getOtherFactoryDb(currentFactoryId);
    const syncService = new InterFactorySyncService(
      req.factoryDb,
      targetDb,
      currentFactoryId,
      targetFactoryId
    );
    
    const result = await syncService.syncProducts();
    
    await targetDb.close();
    
    res.status(200).json({
      success: true,
      message: 'Products synced successfully',
      data: result
    });
  } catch (error) {
    logger.error('Error syncing products:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to sync products',
      error: error.message
    });
  }
};

/**
 * Full sync - materials and products
 */
const fullSync = async (req, res) => {
  try {
    const currentFactoryId = parseInt(process.env.FACTORY_ID) || req.factoryId;
    const targetFactoryId = currentFactoryId === 1 ? 2 : 1;
    
    const targetDb = getOtherFactoryDb(currentFactoryId);
    const syncService = new InterFactorySyncService(
      req.factoryDb,
      targetDb,
      currentFactoryId,
      targetFactoryId
    );
    
    const result = await syncService.fullSync();
    
    await targetDb.close();
    
    res.status(200).json({
      success: true,
      message: 'Full sync completed successfully',
      data: result
    });
  } catch (error) {
    logger.error('Error in full sync:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to complete full sync',
      error: error.message
    });
  }
};

/**
 * Transfer material to other factory
 */
const transferMaterial = async (req, res) => {
  try {
    const { material_id, quantity, reason } = req.body;
    
    if (!material_id || !quantity) {
      return res.status(400).json({
        success: false,
        message: 'Material ID and quantity are required'
      });
    }
    
    const currentFactoryId = parseInt(process.env.FACTORY_ID) || req.factoryId;
    const targetFactoryId = currentFactoryId === 1 ? 2 : 1;
    
    const targetDb = getOtherFactoryDb(currentFactoryId);
    const syncService = new InterFactorySyncService(
      req.factoryDb,
      targetDb,
      currentFactoryId,
      targetFactoryId
    );
    
    const result = await syncService.transferMaterial(material_id, quantity, reason);
    
    await targetDb.close();
    
    res.status(200).json({
      success: true,
      message: `Material transferred from Factory ${currentFactoryId} to Factory ${targetFactoryId}`,
      data: result
    });
  } catch (error) {
    logger.error('Error transferring material:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to transfer material',
      error: error.message
    });
  }
};

/**
 * Get sync status
 */
const getSyncStatus = async (req, res) => {
  try {
    const currentFactoryId = parseInt(process.env.FACTORY_ID) || req.factoryId;
    
    // Get sync config
    const [config] = await req.factoryDb.query(
      'SELECT * FROM inter_factory_sync_config WHERE factory_id = ?',
      { replacements: [currentFactoryId], type: Sequelize.QueryTypes.SELECT }
    );
    
    // Get recent sync logs
    const logs = await req.factoryDb.query(
      `SELECT * FROM inter_factory_sync_log 
       WHERE target_factory_id = ? 
       ORDER BY created_at DESC 
       LIMIT 10`,
      { replacements: [currentFactoryId], type: Sequelize.QueryTypes.SELECT }
    );
    
    // Get pending transfers
    const transfers = await req.factoryDb.query(
      `SELECT * FROM inter_factory_transfers 
       WHERE (source_factory_id = ? OR target_factory_id = ?)
       AND status IN ('pending', 'approved', 'in_transit')
       ORDER BY created_at DESC`,
      { replacements: [currentFactoryId, currentFactoryId], type: Sequelize.QueryTypes.SELECT }
    );
    
    res.status(200).json({
      success: true,
      data: {
        config,
        recentLogs: logs,
        pendingTransfers: transfers
      }
    });
  } catch (error) {
    logger.error('Error getting sync status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get sync status',
      error: error.message
    });
  }
};

module.exports = {
  syncMaterials,
  syncProducts,
  fullSync,
  transferMaterial,
  getSyncStatus
};
