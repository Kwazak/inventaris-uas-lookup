const { QueryTypes, Sequelize } = require('sequelize');
const logger = require('../config/logger');
const { updateStock, logStockMovement } = require('../utils/helpers');
const { databases } = require('../config/hybridDatabase');

// POST /api/sync/inter-factory-transfers/receive - Direct receive from F1 (called by F1 controller)
exports.receiveDirectFromF1 = async (req, res, providedTransaction) => {
  const transaction = providedTransaction || await req.factoryDb.transaction();
  const shouldCommit = !providedTransaction;
  
  try {
    const {
      transfer_number,
      product_id,
      product_name,
      product_sku,
      quantity,
      from_factory_id,
      notes
    } = req.body;

    if (!product_id || !quantity) {
      if (shouldCommit) await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'product_id and quantity are required'
      });
    }

    logger.info(`Receiving transfer from F1: ${transfer_number}, Product ${product_id}, Qty ${quantity}`);

    // Product type already determined from F1 payload (not from F2 DB)
    // We can infer from product naming or add explicit field
    // For now, check if product_name contains "Cut Fabric" or similar semi-finished indicators
    const isSemiFinished = product_name && (
      product_name.includes('Cut Fabric') || 
      product_name.includes('Pattern') ||
      product_name.includes('Semi')
    );

    // Determine if QC is needed based on product characteristics
    const needsQC = isSemiFinished;

    if (needsQC) {
      // Semi-Finished → Create QC Inspection
      logger.info(`Semi-finished product received - Creating QC Inspection`);
      
      const inspectionNumber = `QC-${Date.now()}`;
      
      await req.factoryDb.query(
        `INSERT INTO qc_inspections 
         (inspection_number, inspection_date, inspector_id, item_type, item_id, reference_type, reference_number, 
          batch_number, quantity_inspected, quantity_passed, quantity_failed, status, approval_status, factory_id, created_at)
         VALUES (?, NOW(), ?, 'material', ?, 'transfer', ?, ?, ?, 0, 0, 'pending', 'pending', 2, NOW())`,
        {
          replacements: [
            inspectionNumber,
            req.user?.id || req.userId || 1,
            product_id,
            transfer_number,
            `BATCH-${transfer_number}`,
            quantity
          ],
          type: QueryTypes.INSERT,
          transaction
        }
      );

      logger.info(`QC Inspection created: ${inspectionNumber}`);
      
    } else {
      // Finished Product → Direct to inventory (NO QC)
      logger.info(`Finished product received - Adding directly to inventory (NO QC)`);
      
      // Check if product exists
      const [existing] = await req.factoryDb.query(
        `SELECT id, stock FROM products WHERE id = ?`,
        { replacements: [product_id], type: QueryTypes.SELECT, transaction }
      );

      if (existing) {
        // Update stock
        await req.factoryDb.query(
          `UPDATE products SET stock = stock + ?, updated_at = NOW() WHERE id = ?`,
          { replacements: [quantity, product_id], type: QueryTypes.UPDATE, transaction }
        );
      } else {
        // Create product in F2
        await req.factoryDb.query(
          `INSERT INTO products (id, name, sku, type, stock, source_type, source_factory, created_at, updated_at)
           VALUES (?, ?, ?, 'finished', ?, 'inter_factory_transfer', 'factory1', NOW(), NOW())`,
          {
            replacements: [product_id, product_name, product_sku, quantity],
            type: QueryTypes.INSERT,
            transaction
          }
        );
      }

      logger.info(`F2 stock increased: Product ${product_id}, +${quantity}`);
    }

    if (shouldCommit) await transaction.commit();

    res.json({
      success: true,
      message: needsQC 
        ? 'Transfer received - QC Inspection created (pending)' 
        : 'Transfer received - Stock updated (NO QC for finished product)',
      data: {
        transfer_number,
        product_id,
        quantity,
        needs_qc: needsQC,
        product_name: product_name
      }
    });

  } catch (error) {
    if (shouldCommit) await transaction.rollback();
    logger.error('Error receiving direct transfer from F1:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// POST /api/inter-factory-transfers/:id/receive - Receive transfer from F1
exports.receiveTransfer = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    // Check if this is direct payload from F1 (no id param)
    if (!req.params.id && req.body.transfer_number) {
      // Direct receive from F1 - let it handle its own transaction
      await transaction.rollback(); // rollback unused transaction
      return await exports.receiveDirectFromF1(req, res); // No transaction passed
    }
    
    const { id } = req.params;

    // Get transfer details from F2 database
    const [transfer] = await req.factoryDb.query(
      `SELECT * FROM inter_factory_transfers WHERE id = ? LIMIT 1`,
      {
        replacements: [id],
        type: QueryTypes.SELECT,
        transaction
      }
    );

    if (!transfer) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Transfer not found'
      });
    }

    logger.info(`Receiving transfer #${id}: ${transfer.item_type} ${transfer.item_id}, Quantity ${transfer.quantity}`);

    // Handle based on item_type
    if (transfer.item_type === 'material' || transfer.item_type === 'semi_finished') {
      // MATERIAL or SEMI-FINISHED -> Create QC Inspection
      logger.info(`${transfer.item_type} received - Creating QC Inspection for ${transfer.quantity} units`);
      
      // For semi_finished, ensure product exists in F2 database
      if (transfer.item_type === 'semi_finished') {
        const [existingProduct] = await req.factoryDb.query(
          `SELECT id FROM products WHERE id = ?`,
          { replacements: [transfer.item_id], type: QueryTypes.SELECT, transaction }
        );
        
        if (!existingProduct) {
          logger.info(`Semi-finished product ${transfer.item_id} not found in F2, fetching from F1...`);
          
          // Query product details from F1
          const { Sequelize } = require('sequelize');
          const f1DbName = 'factory1_inventory';
          const config = {
            host: process.env.DB_HOST || 'localhost',
            port: process.env.DB_PORT || 3306,
            dialect: 'mysql',
            logging: false
          };
          const f1Db = new Sequelize(f1DbName, process.env.DB_USER, process.env.DB_PASSWORD, config);
          
          const [f1Products] = await f1Db.query(
            `SELECT id, sku, name, category, product_type, size, color, unit_price FROM products WHERE id = ?`,
            { replacements: [transfer.item_id], type: QueryTypes.SELECT }
          );
          
          await f1Db.close();
          
          if (f1Products) {
            // Create product in F2
            await req.factoryDb.query(
              `INSERT INTO products 
               (id, sku, name, category, product_type, size, color, unit_price, stock, status, factory_id, source_type, source_factory, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 'active', 2, 'inter_factory_transfer', 1, NOW(), NOW())`,
              {
                replacements: [
                  f1Products.id,
                  f1Products.sku,
                  f1Products.name,
                  f1Products.category || 'Transfer',
                  f1Products.product_type,
                  f1Products.size,
                  f1Products.color,
                  f1Products.unit_price || 0
                ],
                type: QueryTypes.INSERT,
                transaction
              }
            );
            logger.info(`✅ Semi-finished product ${transfer.item_id} created in F2`);
          }
        }
      }
      
      // Generate inspection number
      const inspectionNumber = `QC-${Date.now()}`;
      
      // Create QC Inspection (status: pending)
      // Semi-finished uses 'material' as item_type in QC (QC Bahan Baku)
      const qcItemType = transfer.item_type === 'semi_finished' ? 'material' : 'material';
      
      const [inspectionResult] = await req.factoryDb.query(
        `INSERT INTO qc_inspections 
         (inspection_number, inspection_date, inspector_id, item_type, item_id, reference_type, reference_number, 
          batch_number, quantity_inspected, quantity_passed, quantity_failed, status, approval_status, factory_id, created_at)
         VALUES (?, NOW(), ?, ?, ?, 'transfer', ?, ?, ?, 0, 0, 'pending', 'pending', 2, NOW())`,
        {
          replacements: [
            inspectionNumber,
            req.user?.id || req.userId || 1,
            qcItemType,
            transfer.item_id,
            transfer.transfer_number,
            `BATCH-${transfer.transfer_number}`,
            transfer.quantity
          ],
          type: QueryTypes.INSERT,
          transaction
        }
      );

      logger.info(`QC Inspection created: ${inspectionNumber} for ${transfer.item_type} ${transfer.item_id}`);
      
    } else if (transfer.item_type === 'product') {
      // PRODUCT (Boot) -> Langsung masuk inventory F2
      logger.info(`Product received - Adding to inventory: ${transfer.quantity} units`);
      
      // Check if product exists in F2
      const existingProducts = await req.factoryDb.query(
        `SELECT id, name, sku, stock FROM products WHERE id = ? LIMIT 1`,
        { 
          replacements: [transfer.item_id], 
          type: QueryTypes.SELECT,
          transaction 
        }
      );
      const existingProduct = existingProducts[0];

      // If product doesn't exist, create it with data from F1
      if (!existingProduct) {
        logger.info(`Product ${transfer.item_id} not found in F2, fetching from F1...`);
        
        // Get complete product data from F1
        const sourceFactoryDb = transfer.from_factory_id === 1 ? databases.factory1 : databases.factory2;
        const f1Products = await sourceFactoryDb.query(
          `SELECT id, sku, name, category, product_type, size, color, min_stock, status 
           FROM products WHERE id = ? LIMIT 1`,
          { 
            replacements: [transfer.item_id], 
            type: QueryTypes.SELECT 
          }
        );
        const f1Product = f1Products[0];
        
        if (!f1Product) {
          throw new Error(`Product ${transfer.item_id} not found in F${transfer.from_factory_id}`);
        }
        
        logger.info(`Creating product in F2 with inherited data: ${f1Product.sku} - ${f1Product.name}`);
        
        // Create product in F2 with inherited properties from F1
        // Inherit: sku, name, category, product_type, size, color, min_stock, status
        // Default: unit_price=0, wholesale_price=0 (untuk di-edit manual di F2)
        await req.factoryDb.query(
          `INSERT INTO products 
           (id, sku, name, category, product_type, size, color, min_stock, status,
            stock, unit_price, wholesale_price, factory_id, source_type, source_factory, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 2, 'inter_factory_transfer', ?, NOW(), NOW())`,
          {
            replacements: [
              f1Product.id,
              f1Product.sku,
              f1Product.name,
              f1Product.category || 'Transferred',
              f1Product.product_type || 'finished',
              f1Product.size,
              f1Product.color,
              f1Product.min_stock || 0,
              f1Product.status || 'active',
              `F${transfer.from_factory_id}`
            ],
            type: QueryTypes.INSERT,
            transaction
          }
        );
        logger.info(`✅ Product created in F2: ${f1Product.sku} - ${f1Product.name} (size: ${f1Product.size}, color: ${f1Product.color}, type: ${f1Product.product_type})`);
      }

      // Increase stock in F2
      await updateStock(
        req.factoryDb,
        'product',
        transfer.item_id,
        'in',
        transfer.quantity,
        transaction
      );

      await logStockMovement(
        req.factoryDb,
        'product',
        transfer.item_id,
        'in',
        transfer.quantity,
        'transfer_in',
        null,
        req.user?.id || req.userId || 1,
        `Transfer from F${transfer.from_factory_id}: ${transfer.transfer_number}`,
        transaction
      );

      logger.info(`F2 stock increased: Product ${transfer.item_id}, +${transfer.quantity}`);
    }

    // Update transfer status to received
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

    // Sync received status back to source factory (F1) database
    try {
      const targetFactoryDb = transfer.from_factory_id === 1 ? databases.factory1 : databases.factory2;
      
      await targetFactoryDb.query(
        `UPDATE inter_factory_transfers 
         SET status = 'received', received_by = ?, received_at = NOW()
         WHERE transfer_number = ?`,
        {
          replacements: [req.user?.id || req.userId || 1, transfer.transfer_number],
          type: QueryTypes.UPDATE
        }
      );
      
      logger.info(`✅ Transfer ${transfer.transfer_number} received status synced to factory ${transfer.from_factory_id} database`);
    } catch (syncError) {
      logger.error(`❌ Failed to sync received status to factory ${transfer.from_factory_id}:`, syncError.message);
      // Don't throw error - main transaction already committed
    }

    res.json({
      success: true,
      message: transfer.item_type === 'material' 
        ? 'Transfer received - QC Inspection created (pending)' 
        : 'Transfer received - Stock updated',
      data: {
        transfer_id: id,
        item_type: transfer.item_type,
        item_id: transfer.item_id,
        quantity: transfer.quantity,
        status: 'received'
      }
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

// GET /api/inter-factory-transfers - List all transfers
exports.getTransfers = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const status = req.query.status;
    
    // Get current factory ID from env
    const currentFactoryId = parseInt(process.env.FACTORY_ID) || 2;
    
    // Build WHERE clause with alias - exclude defect returns (shown in separate Return to F1 page)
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
        p.name as item_name,
        p.sku as item_sku
       FROM inter_factory_transfers ift
       LEFT JOIN products p ON ift.item_id = p.id
       ${whereClause} 
       ORDER BY ift.created_at DESC 
       LIMIT ? OFFSET ?`,
      { replacements: [limit, offset], type: QueryTypes.SELECT }
    );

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

// POST /api/inter-factory-transfers - Create new transfer
exports.createTransfer = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { 
      from_factory_id,
      to_factory_id,
      item_type,
      item_id,
      quantity,
      unit,
      request_notes
    } = req.body;

    if (!item_id || !quantity || quantity <= 0) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'item_id and quantity (>0) are required'
      });
    }

    // Generate transfer number
    const timestamp = Date.now();
    const transfer_number = `TRF-${from_factory_id}${to_factory_id}-${timestamp}`;
    
    const insertData = [
      transfer_number,
      from_factory_id || 1,
      to_factory_id || 2,
      item_type || 'product',
      item_id,
      quantity,
      unit || 'pcs',
      req.user?.id || req.userId || 1,
      request_notes || ''
    ];

    // Insert to current factory database
    const [insertId] = await req.factoryDb.query(
      `INSERT INTO inter_factory_transfers 
       (transfer_number, from_factory_id, to_factory_id, item_type, item_id, quantity, unit, status, requested_by, request_notes, requested_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, NOW())`,
      {
        replacements: insertData,
        type: QueryTypes.INSERT,
        transaction
      }
    );

    await transaction.commit();
    
    // ALSO insert to other factory database for sync (after commit to avoid transaction issues)
    try {
      const currentFactoryId = parseInt(process.env.FACTORY_ID) || 2;
      // The OTHER factory is the one we need to sync to (if F2 creates request from F1, sync to F1)
      const otherFactoryId = from_factory_id || (currentFactoryId === 1 ? 2 : 1);
      
      // Only sync if other factory is different from current
      if (otherFactoryId !== currentFactoryId) {
        const otherDbName = `factory${otherFactoryId}_inventory`;
        const config = {
          host: process.env.DB_HOST || 'localhost',
          port: process.env.DB_PORT || 3306,
          dialect: 'mysql',
          logging: false
        };
        const otherDb = new Sequelize(otherDbName, process.env.DB_USER, process.env.DB_PASSWORD, config);
        
        await otherDb.query(
          `INSERT INTO inter_factory_transfers 
           (transfer_number, from_factory_id, to_factory_id, item_type, item_id, quantity, unit, status, requested_by, request_notes, requested_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, NOW())`,
          {
            replacements: insertData,
            type: QueryTypes.INSERT
          }
        );
        
        await otherDb.close();
        logger.info(`✅ Transfer ${transfer_number} synced to factory ${otherFactoryId} database`);
      }
    } catch (syncError) {
      logger.error('❌ Error syncing transfer to other factory database:', syncError);
      // Don't fail the request if sync fails
    }

    res.status(201).json({
      success: true,
      message: 'Transfer created successfully',
      data: {
        id: insertId,
        transfer_number,
        status: 'pending'
      }
    });

  } catch (error) {
    await transaction.rollback();
    logger.error('Error creating transfer:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// POST /api/inter-factory-transfers/:id/approve - Approve transfer
exports.approveTransfer = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { id } = req.params;

    await req.factoryDb.query(
      `UPDATE inter_factory_transfers 
       SET status = 'approved', approved_by = ?, approved_at = NOW()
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
      message: 'Transfer approved successfully'
    });

  } catch (error) {
    await transaction.rollback();
    logger.error('Error approving transfer:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// POST /api/inter-factory-transfers/:id/ship - Ship transfer
exports.shipTransfer = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { id } = req.params;

    await req.factoryDb.query(
      `UPDATE inter_factory_transfers 
       SET status = 'shipped', shipped_by = ?, shipped_at = NOW()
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
      message: 'Transfer shipped successfully'
    });

  } catch (error) {
    await transaction.rollback();
    logger.error('Error shipping transfer:', error);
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
