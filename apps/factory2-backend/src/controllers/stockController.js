const logger = require('../config/logger');
const { paginate, paginationMeta, updateStock, logStockMovement } = require('../utils/helpers');

// Get all stock logs with pagination and search
const getStockLogs = async (req, res) => {
  try {
    const { page = 1, limit = 10, search, item_type, movement_type, reference_type, start_date, end_date, sortBy = 'created_at', sortOrder = 'descend' } = req.query;
    const { limit: pageLimit, offset } = paginate(page, limit);
    
    console.log('getStockLogs - sortBy:', sortBy, 'sortOrder:', sortOrder);
    
    // Build where clause
    const conditions = [];
    const params = [];
    
    if (item_type) {
      conditions.push('sl.item_type = ?');
      params.push(item_type);
    }
    
    if (movement_type) {
      conditions.push('sl.movement_type = ?');
      params.push(movement_type);
    }
    
    if (reference_type) {
      conditions.push('sl.reference_type = ?');
      params.push(reference_type);
    }
    
    if (start_date) {
      conditions.push('DATE(sl.created_at) >= ?');
      params.push(start_date);
    }
    
    if (end_date) {
      conditions.push('DATE(sl.created_at) <= ?');
      params.push(end_date);
    }
    
    if (search) {
      conditions.push('(sl.reference_number LIKE ? OR sl.notes LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }
    
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    
    // Map sortBy field to actual column and determine sort direction
    let orderByColumn = 'sl.created_at';
    const allowedColumns = {
      'created_at': 'sl.created_at',
      'item_type': 'sl.item_type',
      'movement_type': 'sl.movement_type',
      'quantity': 'sl.quantity'
    };
    
    if (allowedColumns[sortBy]) {
      orderByColumn = allowedColumns[sortBy];
    }
    
    const orderDirection = sortOrder === 'ascend' ? 'ASC' : 'DESC';
    
    console.log('orderByColumn:', orderByColumn, 'orderDirection:', orderDirection);
    console.log('whereClause:', whereClause);
    console.log('params:', params);
    
    // Get total count
    const [countResult] = await req.factoryDb.query(
      `SELECT COUNT(*) as total FROM stock_logs sl ${whereClause}`,
      { replacements: params, type: req.factoryDb.QueryTypes.SELECT }
    );
    const total = countResult?.total || 0;
    
    // Get stock logs (without user join - will fetch separately)
    const rows = await req.factoryDb.query(
      `SELECT sl.* 
       FROM stock_logs sl 
       ${whereClause}
       ORDER BY ${orderByColumn} ${orderDirection}
       LIMIT ${parseInt(pageLimit)} OFFSET ${parseInt(offset)}`,
      { replacements: params, type: req.factoryDb.QueryTypes.SELECT }
    );
    
    // Get unique user IDs
    const userIds = [...new Set(rows.map(r => r.created_by).filter(Boolean))];
    
    // Fetch user data from auth database
    let usersMap = {};
    if (userIds.length > 0) {
      const users = await req.authDb.query(
        `SELECT id, full_name FROM users WHERE id IN (?)`,
        { replacements: [userIds], type: req.authDb.QueryTypes.SELECT }
      );
      usersMap = users.reduce((acc, u) => ({ ...acc, [u.id]: u.full_name }), {});
    }
    
    // Enrich data with item details
    const enrichedLogs = await Promise.all(rows.map(async (log) => {
      let itemDetails = null;
      
      if (log.item_type === 'material') {
        const [materials] = await req.factoryDb.query(
          'SELECT id, sku, name, unit FROM raw_materials WHERE id = :itemId',
          {
            replacements: { itemId: log.item_id },
            type: req.factoryDb.QueryTypes.SELECT
          }
        );
        itemDetails = materials || null;
      } else if (log.item_type === 'product') {
        const [products] = await req.factoryDb.query(
          'SELECT id, sku, name, product_type, size, color FROM products WHERE id = :itemId',
          {
            replacements: { itemId: log.item_id },
            type: req.factoryDb.QueryTypes.SELECT
          }
        );
        itemDetails = products || null;
      }
      
      // Get creator name from usersMap
      const creatorName = log.created_by ? usersMap[log.created_by] : null;
      
      return {
        ...log,
        creator: creatorName ? { id: log.created_by, full_name: creatorName } : null,
        item: itemDetails
      };
    }));
    
    logger.info(`Retrieved ${enrichedLogs.length} stock logs (page ${page})`);
    res.status(200).json({
      success: true,
      data: enrichedLogs,
      meta: paginationMeta(page, limit, total)
    });
  } catch (error) {
    logger.error('Error getting stock logs:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Get stock summary
const getStockSummary = async (req, res) => {
  try {
    // Get material summary
    const [materialSummary] = await req.factoryDb.query(
      `SELECT id, sku, name, unit, stock, min_stock, (stock - min_stock) as difference 
       FROM raw_materials 
       WHERE status = 'active' 
       ORDER BY name ASC`
    );
    
    // Get product summary
    const [productSummary] = await req.factoryDb.query(
      `SELECT id, sku, name, type, size, color, stock, min_stock, (stock - min_stock) as difference 
       FROM products 
       WHERE status = 'active' 
       ORDER BY name ASC`
    );
    
    // Get low stock items
    const lowStockMaterials = materialSummary.filter(item => item.stock <= item.min_stock);
    const lowStockProducts = productSummary.filter(item => item.stock <= item.min_stock);
    
    // Get dashboard summary
    const dashboardSummary = {
      total_materials: materialSummary.length,
      total_products: productSummary.length,
      low_stock_materials: lowStockMaterials.length,
      low_stock_products: lowStockProducts.length,
      total_material_stock: materialSummary.reduce((sum, item) => sum + item.stock, 0),
      total_product_stock: productSummary.reduce((sum, item) => sum + item.stock, 0)
    };
    
    logger.info('Retrieved stock summary');
    res.status(200).json({
      success: true,
      data: {
        materials: materialSummary,
        products: productSummary,
        low_stock_materials: lowStockMaterials,
        low_stock_products: lowStockProducts,
        dashboard_summary: dashboardSummary
      }
    });
  } catch (error) {
    logger.error('Error getting stock summary:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Adjust stock
const adjustStock = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { item_type, item_id, new_stock, notes } = req.body;
    
    // Find current stock
    let currentStock = 0;
    let item = null;
    
    if (item_type === 'material') {
      const [[material]] = await req.factoryDb.query(
        'SELECT * FROM raw_materials WHERE id = ?',
        { replacements: [item_id], transaction }
      );
      
      if (!material) {
        await transaction.rollback();
        return res.status(404).json({
          success: false,
          message: 'Material tidak ditemukan atau tidak dapat diakses'
        });
      }
      
      item = material;
      currentStock = material.stock;
    } else if (item_type === 'product') {
      const [[product]] = await req.factoryDb.query(
        'SELECT * FROM products WHERE id = ?',
        { replacements: [item_id], transaction }
      );
      
      if (!product) {
        await transaction.rollback();
        return res.status(404).json({
          success: false,
          message: 'Product tidak ditemukan atau tidak dapat diakses'
        });
      }
      
      item = product;
      currentStock = product.stock;
    } else {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Invalid item type'
      });
    }
    
    // Calculate adjustment quantity
    const adjustmentQuantity = new_stock - currentStock;
    
    if (adjustmentQuantity === 0) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'No adjustment needed'
      });
    }
    
    // Update stock
    await updateStock(req.factoryDb, item_type, item_id, 'adjust', new_stock, transaction);

    // Log stock movement
    await logStockMovement(
      req.factoryDb,
      item_type,
      item_id,
      'adjust',
      Math.abs(adjustmentQuantity),
      'ADJUSTMENT',
      null,
      notes || `Stock adjusted from ${currentStock} to ${new_stock}`,
      req.user.id,
      transaction
    );

    // Commit transaction
    await transaction.commit();
    logger.info(`Stock adjusted: ${item_type} ${item_id} from ${currentStock} to ${new_stock} by user ${req.user.id}`);
    
    // Get updated item
    let updatedItem = null;
    
    if (item_type === 'material') {
      [[updatedItem]] = await req.factoryDb.query(
        'SELECT * FROM raw_materials WHERE id = ?',
        [item_id]
      );
    } else if (item_type === 'product') {
      [[updatedItem]] = await req.factoryDb.query(
        'SELECT * FROM products WHERE id = ?',
        [item_id]
      );
    }
    
    res.status(200).json({
      success: true,
      message: 'Stock adjusted successfully',
      data: {
        previous_stock: currentStock,
        new_stock,
        adjustment_quantity: adjustmentQuantity,
        item: updatedItem
      }
    });
  } catch (error) {
    await transaction.rollback();
    logger.error('Error adjusting stock:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Get stock movements by item
const getStockMovementsByItem = async (req, res) => {
  try {
    const { item_type, item_id } = req.params;
    const { page = 1, limit = 10 } = req.query;
    const { limit: pageLimit, offset } = paginate(page, limit);
    
    // Get total count
    const [[{ total }]] = await req.factoryDb.query(
      'SELECT COUNT(*) as total FROM stock_logs WHERE item_type = ? AND item_id = ?',
      [item_type, item_id]
    );
    
    // Get stock logs with user info
    const [rows] = await req.factoryDb.query(
      `SELECT sl.*, u.full_name as creator_name 
       FROM stock_logs sl 
       LEFT JOIN users u ON sl.created_by = u.id 
       WHERE sl.item_type = ? AND sl.item_id = ? 
       ORDER BY sl.created_at DESC 
       LIMIT ${parseInt(pageLimit)} OFFSET ${parseInt(offset)}`,
      [item_type, item_id]
    );
    
    // Format rows with creator object
    const formattedRows = rows.map(row => ({
      ...row,
      creator: row.creator_name ? { id: row.created_by, full_name: row.creator_name } : null
    }));
    
    // Get item details
    let itemDetails = null;
    
    if (item_type === 'material') {
      const [[material]] = await req.factoryDb.query(
        'SELECT id, sku, name, unit, stock FROM raw_materials WHERE id = ?',
        [item_id]
      );
      itemDetails = material || null;
    } else if (item_type === 'product') {
      const [[product]] = await req.factoryDb.query(
        'SELECT id, sku, name, product_type, size, color, stock FROM products WHERE id = ?',
        [item_id]
      );
      itemDetails = product || null;
    }
    
    logger.info(`Retrieved ${rows.length} stock movements for ${item_type} ${item_id}`);
    res.status(200).json({ 
      success: true, 
      data: { 
        item: itemDetails, 
        movements: formattedRows, 
        meta: paginationMeta(page, limit, total) 
      } 
    });
  } catch (error) {
    logger.error('Error getting stock movements by item:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get all stock movements with pagination and filters
const getAllStockMovements = async (req, res) => {
  try {
    const { QueryTypes } = require('sequelize');
    const { 
      page = 1, 
      limit = 20, 
      reference_type, 
      reference_id,
      item_type,
      movement_type
    } = req.query;
    
    const { limit: pageLimit, offset } = paginate(page, limit);
    
    // Build where clause
    const conditions = [];
    const params = [];
    
    if (reference_type) {
      conditions.push('sl.reference_type = ?');
      params.push(reference_type);
    }
    
    if (reference_id) {
      conditions.push('sl.reference_id = ?');
      params.push(parseInt(reference_id));
    }
    
    if (item_type) {
      conditions.push('sl.item_type = ?');
      params.push(item_type);
    }
    
    if (movement_type) {
      conditions.push('sl.movement_type = ?');
      params.push(movement_type);
    }
    
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    
    // Get total count
    const countResult = await req.factoryDb.query(
      `SELECT COUNT(*) as total FROM stock_logs sl ${whereClause}`,
      { replacements: params, type: QueryTypes.SELECT }
    );
    const total = countResult[0].total;
    
    // Get stock movements with item names (using stock_logs table)
    const rows = await req.factoryDb.query(
      `SELECT 
        sl.*,
        CASE 
          WHEN sl.item_type = 'material' THEN rm.name
          WHEN sl.item_type = 'product' THEN p.name
        END as item_name,
        CASE 
          WHEN sl.item_type = 'material' THEN rm.sku
          WHEN sl.item_type = 'product' THEN p.sku
        END as item_sku
       FROM stock_logs sl
       LEFT JOIN raw_materials rm ON sl.item_id = rm.id AND sl.item_type = 'material'
       LEFT JOIN products p ON sl.item_id = p.id AND sl.item_type = 'product'
       ${whereClause}
       ORDER BY sl.created_at DESC 
       LIMIT ${parseInt(pageLimit)} OFFSET ${parseInt(offset)}`,
      { replacements: params, type: QueryTypes.SELECT }
    );
    
    res.json({
      success: true,
      data: rows,
      meta: paginationMeta(page, limit, total)
    });
    
  } catch (error) {
    logger.error('Error getting all stock movements:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  getStockLogs,
  getStockSummary,
  adjustStock,
  getStockMovementsByItem,
  getAllStockMovements
};