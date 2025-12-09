const { QueryTypes, Sequelize } = require('sequelize');
const logger = require('../config/logger');
const { updateStock, logStockMovement } = require('../utils/helpers');
const axios = require('axios');

const FACTORY2_URL = process.env.FACTORY2_URL || 'http://localhost:5002/api';

// POST /api/inter-factory-transfers - Transfer products from F1 to F2
exports.createTransfer = async (req, res) => {
  console.log('🔍 [createTransfer] req.factoryDb:', typeof req.factoryDb);
  console.log('🔍 [createTransfer] req.factoryDb is undefined?', req.factoryDb === undefined);
  
  if (!req.factoryDb) {
    console.error('❌ [createTransfer] CRITICAL: req.factoryDb is undefined!');
    return res.status(500).json({
      success: false,
      message: 'Database connection not available',
      error: 'req.factoryDb is undefined'
    });
  }
  
  const f1Transaction = await req.factoryDb.transaction();
  
  try {
    const { product_id, item_id, item_type, quantity, notes } = req.body;

    // Support both old (product_id) and new (item_id + item_type) format
    const actualItemId = item_id || product_id;
    const actualItemType = item_type || 'product';

    // Validate input
    if (!actualItemId || !quantity || quantity <= 0) {
      await f1Transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'item_id and quantity (>0) are required'
      });
    }

    logger.info(`Creating inter-factory transfer: ${actualItemType} ${actualItemId}, Quantity ${quantity}`);

    // 1. Check item exists and has enough stock in F1
    const itemsResult = await req.factoryDb.query(
      `SELECT id, name, sku, stock FROM products WHERE id = ? AND type = ? LIMIT 1`,
      { 
        replacements: [actualItemId, actualItemType === 'semi_finished' ? 'semi_finished' : 'finished'], 
        type: QueryTypes.SELECT,
        transaction: f1Transaction 
      }
    );

    if (!itemsResult || itemsResult.length === 0) {
      await f1Transaction.rollback();
      return res.status(404).json({
        success: false,
        message: `${actualItemType === 'semi_finished' ? 'Semi Finished Goods' : 'Product'} not found in Factory 1`
      });
    }

    const item = itemsResult[0];
    const currentStock = parseFloat(item.stock) || 0;
    if (currentStock < quantity) {
      await f1Transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Insufficient stock. Available: ${currentStock}, Requested: ${quantity}`
      });
    }

    // 2. Generate transfer number
    const transferNumber = `TRF-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Date.now()}`;

    // 3. Insert transfer record in F1 (status: pending, waiting for approval)
    // NOTE: Stock will be deducted when transfer is APPROVED, not on creation
    const [transferResult] = await req.factoryDb.query(
      `INSERT INTO inter_factory_transfers 
       (transfer_number, from_factory_id, to_factory_id, item_type, item_id, quantity, unit, status, requested_by, request_notes, requested_at)
       VALUES (?, 1, 2, ?, ?, ?, 'pcs', 'pending', ?, ?, NOW())`,
      {
        replacements: [
          transferNumber,
          actualItemType,
          actualItemId, 
          quantity, 
          req.user?.id || req.userId || 1,
          notes || `Transfer ${quantity} units to Factory 2`
        ],
        type: QueryTypes.INSERT,
        transaction: f1Transaction
      }
    );

    const transferId = transferResult;

    // 4. Commit transaction
    await f1Transaction.commit();
    logger.info(`Transfer request created: ${transferNumber}, ${actualItemType} ${actualItemId}, Qty: ${quantity}, Status: PENDING`);

    res.status(201).json({
      success: true,
      message: 'Transfer request created successfully. Waiting for approval.',
      data: {
        id: transferId,
        transfer_number: transferNumber,
        item_type: actualItemType,
        item_id: actualItemId,
        item_name: item.name,
        quantity,
        from_factory: 'Factory 1',
        to_factory: 'Factory 2',
        status: 'pending'
      }
    });

  } catch (error) {
    await f1Transaction.rollback();
    logger.error('Error creating inter-factory transfer:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create transfer',
      error: error.message
    });
  }
};

// GET /api/inter-factory-transfers - List all transfers
exports.getTransfers = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const status = req.query.status;
    
    // Get current factory ID from env
    const currentFactoryId = parseInt(process.env.FACTORY_ID) || 1;
    
    // Build WHERE clause - exclude defect returns (shown in separate Return to F1 page)
    let whereClause = `WHERE (ift.from_factory_id = ${currentFactoryId} OR ift.to_factory_id = ${currentFactoryId}) AND (ift.reference_type IS NULL OR ift.reference_type != 'defect_return')`;
    if (status) {
      whereClause += ` AND ift.status = '${status}'`;
    }

    const [countResult] = await req.factoryDb.query(
      `SELECT COUNT(*) as total FROM inter_factory_transfers ift ${whereClause}`,
      { type: QueryTypes.SELECT }
    );
    const total = countResult.total;

    const transfers = await req.factoryDb.query(
      `SELECT 
        ift.*,
        CASE 
          WHEN ift.from_factory_id = ${currentFactoryId} THEN p1.name
          ELSE p2.name
        END as item_name,
        CASE 
          WHEN ift.from_factory_id = ${currentFactoryId} THEN p1.sku
          ELSE p2.sku
        END as item_sku,
        'pcs' as unit
       FROM inter_factory_transfers ift
       LEFT JOIN products p1 ON ift.item_id = p1.id AND ift.from_factory_id = ${currentFactoryId}
       LEFT JOIN \`factory2_inventory\`.\`products\` p2 ON ift.item_id = p2.id AND ift.from_factory_id = 2
       ${whereClause} 
       ORDER BY ift.created_at DESC 
       LIMIT ? OFFSET ?`,
      { replacements: [limit, offset], type: QueryTypes.SELECT }
    );

    // Disable browser caching for this API
    res.set({
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0',
      'Surrogate-Control': 'no-store'
    });

    res.json({
      success: true,
      data: transfers,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    logger.error('Error getting transfers:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// POST /api/inter-factory-transfers/:id/approve - Approve transfer
exports.approveTransfer = async (req, res) => {
  console.log('🔍 [approveTransfer] req.factoryDb:', typeof req.factoryDb);
  console.log('🔍 [approveTransfer] req.factoryDb is undefined?', req.factoryDb === undefined);
  
  if (!req.factoryDb) {
    console.error('❌ [approveTransfer] CRITICAL: req.factoryDb is undefined!');
    return res.status(500).json({
      success: false,
      message: 'Database connection not available',
      error: 'req.factoryDb is undefined - middleware not running'
    });
  }
  
  try {
    const { id } = req.params;
    const { approval_notes } = req.body;

    console.log('✅ [approveTransfer] Searching for transfer ID:', id);

    // Transfer bisa dibuat di F1 atau F2, kita cek keduanya
    // Coba cari di F1 database dulu
    let transfer = await req.factoryDb.query(
      `SELECT * FROM inter_factory_transfers WHERE id = ?`,
      {
        replacements: [id],
        type: QueryTypes.SELECT
      }
    );

    console.log(`🔍 [approveTransfer] F1 query returned ${transfer.length} rows`);

    let sourceDb = req.factoryDb;
    let sourceFactory = 'F1';

    // Jika tidak ada di F1, coba cari di F2
    if (!transfer || transfer.length === 0) {
      const { factory2Database } = require('../utils/database');
      transfer = await factory2Database.query(
        `SELECT * FROM inter_factory_transfers WHERE id = ?`,
        {
          replacements: [id],
          type: QueryTypes.SELECT
        }
      );
      console.log(`🔍 [approveTransfer] F2 query returned ${transfer.length} rows`);
      sourceDb = factory2Database;
      sourceFactory = 'F2';
    }

    if (!transfer || transfer.length === 0) {
      console.log(`❌ [approveTransfer] Transfer ID ${id} not found in either database`);
      return res.status(404).json({
        success: false,
        message: 'Transfer not found'
      });
    }

    // Get first row
    transfer = transfer[0];

    logger.info(`Found transfer ${transfer.transfer_number} in ${sourceFactory} database`);

    if (transfer.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: `Transfer sudah ${transfer.status}, tidak bisa diapprove`
      });
    }

    // Define fromFactoryDb and toFactoryDb FIRST
    const { factory2Database } = require('../utils/database');
    const fromFactoryDb = transfer.from_factory_id === 1 ? req.factoryDb : factory2Database;
    const toFactoryDb = transfer.to_factory_id === 2 ? factory2Database : req.factoryDb;

    const { updateStock, logStockMovement } = require('../utils/helpers');

    try {
      // PHASE 1: Update transfer status in the database where it was created
      const statusTransaction = await sourceDb.transaction();
      
      try {
        await sourceDb.query(
          `UPDATE inter_factory_transfers 
           SET status = 'approved', 
               approved_by = ?, 
               approved_at = NOW(),
               approval_notes = ?
           WHERE id = ?`,
          {
            replacements: [req.user?.id || req.userId || 1, approval_notes || '', id],
            type: QueryTypes.UPDATE,
            transaction: statusTransaction
          }
        );

        await statusTransaction.commit();
        logger.info(`✅ Transfer status updated to approved in ${sourceFactory} database`);
        
        // SYNC to other factory database
        try {
          const otherFactoryId = transfer.to_factory_id; // Sync to destination factory
          const otherDbName = `factory${otherFactoryId}_inventory`;
          const config = {
            host: process.env.DB_HOST || 'localhost',
            port: process.env.DB_PORT || 3306,
            dialect: 'mysql',
            logging: false
          };
          const otherDb = new Sequelize(otherDbName, process.env.DB_USER, process.env.DB_PASSWORD, config);
          
          await otherDb.query(
            `UPDATE inter_factory_transfers 
             SET status = 'approved', 
                 approved_by = ?, 
                 approved_at = NOW(),
                 approval_notes = ?
             WHERE id = ?`,
            {
              replacements: [req.user?.id || req.userId || 1, approval_notes || '', id],
              type: QueryTypes.UPDATE
            }
          );
          
          await otherDb.close();
          logger.info(`✅ Transfer approval synced to factory ${otherFactoryId} database`);
        } catch (syncError) {
          logger.error('❌ Error syncing approval to other factory database:', syncError);
        }
        
      } catch (error) {
        await statusTransaction.rollback();
        throw error;
      }

      // Get updated transfer data
      const [updatedTransfer] = await sourceDb.query(
        `SELECT * FROM inter_factory_transfers WHERE id = ?`,
        { replacements: [id], type: QueryTypes.SELECT }
      );

      res.json({
        success: true,
        message: 'Transfer approved successfully',
        data: updatedTransfer
      });

    } catch (error) {
      // Rollback handled within each phase's try-catch
      // This outer catch handles any unexpected errors
      throw error;
    }

  } catch (error) {
    logger.error('Error approving transfer:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// POST /api/inter-factory-transfers/:id/ship - Ship transfer
exports.shipTransfer = async (req, res) => {
  try {
    const { id } = req.params;
    const { quantity_shipped } = req.body;

    // Transfer bisa dibuat di F1 atau F2, kita cek keduanya
    let transfer = await req.factoryDb.query(
      `SELECT * FROM inter_factory_transfers WHERE id = ?`,
      {
        replacements: [id],
        type: QueryTypes.SELECT
      }
    );

    let sourceDb = req.factoryDb;
    let sourceFactory = 'F1';

    // Jika tidak ada di F1, coba cari di F2
    if (!transfer || transfer.length === 0) {
      const { factory2Database } = require('../utils/database');
      transfer = await factory2Database.query(
        `SELECT * FROM inter_factory_transfers WHERE id = ?`,
        {
          replacements: [id],
          type: QueryTypes.SELECT
        }
      );
      sourceDb = factory2Database;
      sourceFactory = 'F2';
    }

    if (!transfer || transfer.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Transfer not found'
      });
    }

    transfer = transfer[0];

    if (transfer.status !== 'approved') {
      return res.status(400).json({
        success: false,
        message: `Transfer belum approved, status: ${transfer.status}`
      });
    }

    // Get the source factory database
    const { factory2Database } = require('../utils/database');
    const fromFactoryDb = transfer.from_factory_id === 1 ? req.factoryDb : factory2Database;

    // Start transaction for deducting stock
    const stockTransaction = await fromFactoryDb.transaction();

    try {
      // Deduct stock from source factory
      const { updateStock, logStockMovement } = require('../utils/helpers');
      
      await updateStock(
        fromFactoryDb,
        transfer.item_type,
        transfer.item_id,
        'out',
        quantity_shipped || transfer.quantity,
        stockTransaction
      );

      await logStockMovement(
        fromFactoryDb,
        transfer.item_type,
        transfer.item_id,
        'out',
        quantity_shipped || transfer.quantity,
        'inter_factory_transfer',
        transfer.id,
        `Transfer to F${transfer.to_factory_id}: ${transfer.transfer_number}`,
        stockTransaction
      );

      await stockTransaction.commit();
      logger.info(`✅ Stock deducted from F${transfer.from_factory_id}`);

    } catch (error) {
      await stockTransaction.rollback();
      throw error;
    }

    // Update transfer status in the database where it was created
    const statusTransaction = await sourceDb.transaction();

    try {
      await sourceDb.query(
        `UPDATE inter_factory_transfers 
         SET status = 'shipped', shipped_by = ?, shipped_at = NOW(), quantity_shipped = ?
         WHERE id = ?`,
        {
          replacements: [req.user?.id || req.userId || 1, quantity_shipped || transfer.quantity, id],
          type: QueryTypes.UPDATE,
          transaction: statusTransaction
        }
      );

      await statusTransaction.commit();
      logger.info(`✅ Transfer status updated to shipped in ${sourceFactory} database`);

      // SYNC to other factory database
      try {
        const { factory2Database } = require('../utils/database');
        const targetDb = transfer.to_factory_id === 2 ? factory2Database : req.factoryDb;
        
        await targetDb.query(
          `UPDATE inter_factory_transfers 
           SET status = 'shipped', shipped_by = ?, shipped_at = NOW(), quantity_shipped = ?
           WHERE transfer_number = ?`,
          {
            replacements: [req.user?.id || req.userId || 1, quantity_shipped || transfer.quantity, transfer.transfer_number],
            type: QueryTypes.UPDATE
          }
        );
        
        logger.info(`✅ Transfer shipment synced to factory ${transfer.to_factory_id} database`);
      } catch (syncError) {
        logger.error('❌ Error syncing shipment to other factory database:', syncError);
        // Rollback the main update if sync fails
        throw new Error(`Shipping sync failed: ${syncError.message}`);
      }

      // Get updated transfer data
      const [updatedTransfer] = await sourceDb.query(
        `SELECT * FROM inter_factory_transfers WHERE id = ?`,
        { replacements: [id], type: QueryTypes.SELECT }
      );

      res.json({
        success: true,
        message: 'Transfer shipped successfully',
        data: updatedTransfer
      });

    } catch (error) {
      await statusTransaction.rollback();
      throw error;
    }

  } catch (error) {
    logger.error('Error shipping transfer:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// POST /api/inter-factory-transfers/:id/receive - Receive transfer (for F1 receiving from F2)
exports.receiveTransfer = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { id } = req.params;

    await req.factoryDb.query(
      `UPDATE inter_factory_transfers 
       SET status = 'received', received_by = ?, received_at = NOW()
       WHERE id = ?`,
      {
        replacements: [req.user?.id || req.userId || 1, id],
        type: QueryTypes.UPDATE,
        transaction
      }
    );

    await transaction.commit();

    res.json({
      success: true,
      message: 'Transfer received successfully'
    });

  } catch (error) {
    await transaction.rollback();
    logger.error('Error receiving transfer:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// DELETE /api/inter-factory-transfers/:id - Cancel transfer
exports.cancelTransfer = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { id } = req.params;

    await req.factoryDb.query(
      `UPDATE inter_factory_transfers 
       SET status = 'cancelled'
       WHERE id = ?`,
      {
        replacements: [id],
        type: QueryTypes.UPDATE,
        transaction
      }
    );

    await transaction.commit();

    res.json({
      success: true,
      message: 'Transfer cancelled successfully'
    });

  } catch (error) {
    await transaction.rollback();
    logger.error('Error cancelling transfer:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};
