const { paginate, paginationMeta, generateOrderNumber, updateStock, logStockMovement } = require('../utils/helpers');
const { generateInspectionNumber } = require('./qc/qcHelpers');
const { QueryTypes } = require('sequelize');
const mysql = require('mysql2/promise');
// NOTE: transactions should use req.factoryDb (per-request Sequelize instance)
// const { sequelize } = require('../utils/database');
const logger = require('../config/logger');
// ⚠️  THIS FILE HAS BEEN AUTO-CONVERTED FROM SEQUELIZE TO RAW SQL
// ⚠️  MANUAL REVIEW AND TESTING REQUIRED
// ⚠️  All queries now use req.factoryDb.query()
// ⚠️  No factory_id filtering needed (database-level isolation)

// Get all purchase orders with pagination and search
const getPurchaseOrders = async (req, res) => {
  try {
    const { page = 1, limit = 10, search, status, supplier_id } = req.query;
    const { limit: pageLimit, offset } = paginate(page, limit);
    
    // Build where clause
    const conditions = [];
    const params = [];
    
    if (status) {
      conditions.push('po.status = ?');
      params.push(status);
    }
    
    if (supplier_id) {
      conditions.push('po.supplier_id = ?');
      params.push(supplier_id);
    }
    
    if (search) {
      conditions.push('po.po_number LIKE ?');
      params.push(`%${search}%`);
    }
    
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    
    // Get total count
    const countResult = await req.factoryDb.query(
      `SELECT COUNT(*) as total FROM purchase_orders po ${whereClause}`,
      { replacements: params, type: QueryTypes.SELECT }
    );
    const count = countResult[0].total;
    
    // Get purchase orders with supplier info
    const rows = await req.factoryDb.query(
      `SELECT po.*, s.id as supplier_id, s.name as supplier_name 
       FROM purchase_orders po 
       LEFT JOIN suppliers s ON po.supplier_id = s.id 
       ${whereClause} 
       ORDER BY po.order_date DESC 
       LIMIT ${parseInt(pageLimit)} OFFSET ${parseInt(offset)}`,
      { replacements: params, type: QueryTypes.SELECT }
    );
    
    // Get unique creator IDs
    const creatorIds = [...new Set(rows.map(r => r.created_by).filter(Boolean))];
    
    // Get creator info from auth database
    let creators = [];
    if (creatorIds.length > 0) {
      creators = await req.authDb.query(
        `SELECT id, full_name FROM users WHERE id IN (${creatorIds.map(() => '?').join(',')})`,
        { replacements: creatorIds, type: QueryTypes.SELECT }
      );
    }
    
    // Map creators by ID
    const creatorMap = {};
    creators.forEach(c => { creatorMap[c.id] = c; });
    
    // Get items for all purchase orders (for display in list)
    const poIds = rows.map(r => r.id);
    let allItems = [];
    if (poIds.length > 0) {
      allItems = await req.factoryDb.query(
        `SELECT pi.po_id, pi.material_id, rm.name as material_name, rm.sku as material_sku
         FROM po_items pi 
         LEFT JOIN raw_materials rm ON pi.material_id = rm.id 
         WHERE pi.po_id IN (${poIds.map(() => '?').join(',')})
         ORDER BY pi.id`,
        { replacements: poIds, type: QueryTypes.SELECT }
      );
    }
    
    // Group items by po_id
    const itemsMap = {};
    allItems.forEach(item => {
      if (!itemsMap[item.po_id]) itemsMap[item.po_id] = [];
      itemsMap[item.po_id].push({
        material_id: item.material_id,
        material_name: item.material_name,
        material_sku: item.material_sku,
        material: {
          id: item.material_id,
          name: item.material_name,
          sku: item.material_sku
        }
      });
    });
    
    // Format response with nested objects
    const formattedRows = rows.map(row => ({
      ...row,
      supplier: row.supplier_id ? { id: row.supplier_id, name: row.supplier_name } : null,
      creator: creatorMap[row.created_by] || null,
      items: itemsMap[row.id] || []
    }));
    
    logger.info(`Retrieved ${formattedRows.length} purchase orders (page ${page})`);
    
    // Send response
    res.status(200).json({
      success: true,
      data: formattedRows,
      meta: paginationMeta(page, limit, count)
    });
  } catch (error) {
    logger.error('Error getting purchase orders:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Get purchase order by ID
const getPurchaseOrderById = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Get purchase order with supplier
    const orderResult = await req.factoryDb.query(
      `SELECT po.*, 
       s.id as supplier_id, s.name as supplier_name, s.contact as supplier_contact, 
       s.phone as supplier_phone, s.address as supplier_address 
       FROM purchase_orders po 
       LEFT JOIN suppliers s ON po.supplier_id = s.id 
       WHERE po.id = ?`,
      { replacements: [id], type: QueryTypes.SELECT }
    );
    
    if (orderResult.length === 0) {
      logger.warn(`Purchase order not found: ID ${id}`);
      return res.status(404).json({
        success: false,
        message: 'Purchase order not found'
      });
    }
    
    const order = orderResult[0];
    
    // Get creator info from auth database
    let creator = null;
    if (order.created_by) {
      const creatorResult = await req.authDb.query(
        `SELECT id, full_name FROM users WHERE id = ?`,
        { replacements: [order.created_by], type: QueryTypes.SELECT }
      );
      creator = creatorResult[0] || null;
    }
    
    // Get PO items with material details
    const items = await req.factoryDb.query(
      `SELECT pi.*, rm.id as material_id, rm.sku as material_sku, rm.name as material_name, rm.unit as material_unit FROM po_items pi LEFT JOIN raw_materials rm ON pi.material_id = rm.id WHERE pi.po_id = ? ORDER BY pi.id`,
      { replacements: [id], type: QueryTypes.SELECT }
    );
    
    // Format items with nested material object
    const formattedItems = items.map(item => ({
      id: item.id,
      po_id: item.po_id,
      material_id: item.material_id,
      quantity: item.quantity,
      price: item.price,  // Already correct column name
      subtotal: item.subtotal,  // Already correct column name
      RawMaterial: item.material_id ? {
        id: item.material_id,
        sku: item.material_sku,
        name: item.material_name,
        unit: item.material_unit
      } : null,
      // Also keep lowercase for backward compatibility
      material: item.material_id ? {
        id: item.material_id,
        sku: item.material_sku,
        name: item.material_name,
        unit: item.material_unit
      } : null
    }));
    
    // Format response with nested objects
    const formattedOrder = {
      ...order,
      Supplier: order.supplier_id ? {
        id: order.supplier_id,
        name: order.supplier_name,
        contact_person: order.supplier_contact,
        phone: order.supplier_phone,
        address: order.supplier_address
      } : null,
      // Keep lowercase for backward compatibility
      supplier: order.supplier_id ? {
        id: order.supplier_id,
        name: order.supplier_name,
        contact_person: order.supplier_contact,
        phone: order.supplier_phone,
        address: order.supplier_address
      } : null,
      creator: creator,
      items: formattedItems,
      POItems: formattedItems  // Also map to POItems for frontend compatibility
    };
    
    logger.info(`Retrieved purchase order: ${order.po_number} (ID: ${id})`);
    
    res.status(200).json({
      success: true,
      data: formattedOrder
    });
  } catch (error) {
    logger.error(`Error getting purchase order ID ${req.params.id}:`, error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Create new purchase order - Using mysql2 directly to avoid Sequelize parameter binding issues
const createPurchaseOrder = async (req, res) => {
  let connection;
  
  try {
    const { items, ...orderData } = req.body;
    
    // Validate required fields
    if (!orderData.supplier_id || !items || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Supplier and items are required'
      });
    }
    
    // Generate PO number if not provided
    if (!orderData.po_number) {
      orderData.po_number = generateOrderNumber('PO');
    }
    
    // Set created_by
    orderData.created_by = req.user?.id || req.userId || 1;
    
    // Create direct MySQL connection
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_FACTORY_NAME || 'factory1_inventory',
      port: process.env.DB_PORT || 3306
    });
    
    // Start transaction
    await connection.beginTransaction();
    
    try {
      // Create purchase order
      const [poResult] = await connection.execute(
        `INSERT INTO purchase_orders 
         (po_number, supplier_id, order_date, status, notes, created_by, created_at, updated_at) 
         VALUES (?, ?, ?, 'pending', ?, ?, NOW(), NOW())`,
        [
          orderData.po_number,
          orderData.supplier_id,
          orderData.order_date,
          orderData.notes || null,
          orderData.created_by
        ]
      );
      
      const purchaseOrderId = poResult.insertId;
      
      // Create PO items and calculate total
      let totalAmount = 0;
      
      for (const item of items) {
        const subtotal = item.quantity * (item.price || item.unit_price);
        totalAmount += subtotal;
        
        await connection.execute(
          `INSERT INTO po_items (po_id, material_id, quantity, price, subtotal, created_at, updated_at) 
           VALUES (?, ?, ?, ?, ?, NOW(), NOW())`,
          [
            purchaseOrderId,
            item.material_id,
            item.quantity,
            item.price || item.unit_price,
            subtotal
          ]
        );
      }
      
      // Update total
      await connection.execute(
        `UPDATE purchase_orders SET total = ? WHERE id = ?`,
        [totalAmount, purchaseOrderId]
      );
      
      // Commit transaction
      await connection.commit();
      
      logger.info(`New purchase order created: ${orderData.po_number} (ID: ${purchaseOrderId}), Items: ${items.length}, Total: ${totalAmount}`);
      
      // Get the created purchase order with details
      const [rows] = await connection.execute(
        `SELECT 
          po.*,
          s.name as supplier_name,
          s.contact as supplier_contact
         FROM purchase_orders po
         LEFT JOIN suppliers s ON po.supplier_id = s.id
         WHERE po.id = ?`,
        [purchaseOrderId]
      );
      
      const purchaseOrder = rows[0];
      
      // Get items
      const [itemRows] = await connection.execute(
        `SELECT 
          poi.*,
          m.sku as material_sku,
          m.name as material_name,
          m.unit as material_unit
         FROM po_items poi
         LEFT JOIN raw_materials m ON poi.material_id = m.id
         WHERE poi.po_id = ?`,
        [purchaseOrderId]
      );
      
      purchaseOrder.items = itemRows;
      
      res.status(201).json({
        success: true,
        message: 'Purchase order created successfully',
        data: purchaseOrder
      });
    } catch (error) {
      // Rollback transaction on error
      await connection.rollback();
      throw error;
    }
  } catch (error) {
    logger.error('Error creating purchase order:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  } finally {
    if (connection) {
      await connection.end();
    }
  }
};

// Update purchase order
const updatePurchaseOrder = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { id } = req.params;
    const { items, ...orderData } = req.body;
    
    // Factory filter for access control
    const whereClause = { id };
    addFactoryFilter(whereClause, req.factoryId);
    
    // Find purchase order
    const purchaseOrder = await PurchaseOrder.findOne({ where: whereClause, transaction });
    
    if (!purchaseOrder) {
      await transaction.rollback();
      logger.warn(`Purchase order update failed: PO ID ${id} not found`);
      return res.status(404).json({
        success: false,
        message: 'Purchase order not found'
      });
    }
    
    // Check if purchase order can be updated
    if (purchaseOrder.status === 'received' || purchaseOrder.status === 'cancelled') {
      await transaction.rollback();
      logger.warn(`Purchase order update blocked: PO ${purchaseOrder.po_number} status is ${purchaseOrder.status}`);
      return res.status(400).json({
        success: false,
        message: 'Cannot update purchase order with status received or cancelled'
      });
    }
    
    // Update purchase order
    await purchaseOrder.update(orderData, { transaction });
    
    // If items are provided, update them
    if (items) {
      // Delete existing items
      await POItem.destroy({
        where: { po_id: id },
        transaction
      });
      
      // Create new items and calculate total
      let totalAmount = 0;
      
      for (const item of items) {
        const subtotal = item.quantity * item.price;
        totalAmount += subtotal;
        
        await POItem.create({
          po_id: id,
          material_id: item.material_id,
          quantity: item.quantity,
          price: item.price,
          subtotal
        }, { transaction });
      }
      
      // Update total
      await purchaseOrder.update({ total: totalAmount }, { transaction });
    }
    
    // Commit transaction
    await transaction.commit();
    
    logger.info(`Purchase order updated: ${purchaseOrder.po_number} (ID: ${id})`);
    
    // Get the updated purchase order with associations
    const updatedPurchaseOrder = await PurchaseOrder.findByPk(id, {
      include: [
        { model: Supplier, as: 'supplier' },
        { model: User, as: 'creator', attributes: ['id', 'full_name'] },
        {
          model: POItem,
          as: 'items',
          include: [{ model: RawMaterial, as: 'material' }]
        }
      ]
    });
    
    res.status(200).json({
      success: true,
      message: 'Purchase order updated successfully',
      data: updatedPurchaseOrder
    });
  } catch (error) {
    await transaction.rollback();
    logger.error(`Error updating purchase order ID ${req.params.id}:`, error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Delete purchase order (raw SQL, factory-scoped)
const deletePurchaseOrder = async (req, res) => {
  const transaction = await req.factoryDb.transaction();

  try {
    const { id } = req.params;

    // Find purchase order
    const [purchaseOrder] = await req.factoryDb.query(
      `SELECT * FROM purchase_orders WHERE id = ?`,
      { replacements: [id], transaction, type: QueryTypes.SELECT }
    );

    if (!purchaseOrder) {
      await transaction.rollback();
      logger.warn(`Purchase order deletion failed: PO ID ${id} not found`);
      return res.status(404).json({ success: false, message: 'Purchase order not found' });
    }

    // Prevent deletion for immutable statuses
    if (purchaseOrder.status === 'received' || purchaseOrder.status === 'cancelled') {
      await transaction.rollback();
      logger.warn(`Purchase order deletion blocked: PO ${purchaseOrder.po_number} status is ${purchaseOrder.status}`);
      return res.status(400).json({ success: false, message: `Cannot delete purchase order with status ${purchaseOrder.status}` });
    }

    // Check for related stock movements (do not allow delete if movements exist)
    const [movements] = await req.factoryDb.query(
      `SELECT id FROM stock_movements WHERE reference_type = 'purchase_order' AND reference_id = ? LIMIT 1`,
      { replacements: [id], transaction, type: QueryTypes.SELECT }
    );

    if (movements && movements.length > 0) {
      await transaction.rollback();
      logger.warn(`Purchase order deletion blocked due to existing stock movements for PO ID ${id}`);
      return res.status(400).json({ success: false, message: 'Cannot delete purchase order with recorded stock movements' });
    }

    // Delete PO items first
    await req.factoryDb.query(
      `DELETE FROM po_items WHERE po_id = ?`,
      { replacements: [id], transaction, type: QueryTypes.DELETE }
    );

    // Delete purchase order
    await req.factoryDb.query(
      `DELETE FROM purchase_orders WHERE id = ?`,
      { replacements: [id], transaction, type: QueryTypes.DELETE }
    );

    await transaction.commit();

    logger.info(`Purchase order deleted: ${purchaseOrder.po_number} (ID: ${id})`);

    return res.status(200).json({ success: true, message: 'Purchase order deleted successfully' });
  } catch (error) {
    if (transaction && !transaction.finished) await transaction.rollback();
    logger.error(`Error deleting purchase order ID ${req.params.id}:`, error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Receive purchase order
const receivePurchaseOrder = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { id } = req.params;
    
    // Find purchase order using raw SQL
    const [purchaseOrder] = await req.factoryDb.query(
      `SELECT * FROM purchase_orders WHERE id = ?`,
      {
        replacements: [id],
        transaction,
        type: QueryTypes.SELECT
      }
    );
    
    if (!purchaseOrder) {
      await transaction.rollback();
      logger.warn(`Purchase order receive failed: PO ID ${id} not found`);
      return res.status(404).json({
        success: false,
        message: 'Purchase order not found'
      });
    }
    
    // Check if purchase order can be received
    if (purchaseOrder.status !== 'approved') {
      await transaction.rollback();
      logger.warn(`Purchase order receive blocked: PO ${purchaseOrder.po_number} status is ${purchaseOrder.status}, must be approved`);
      return res.status(400).json({
        success: false,
        message: 'Cannot receive purchase order with status not approved'
      });
    }
    
    // Get PO items
    const poItems = await req.factoryDb.query(
      `SELECT * FROM po_items WHERE po_id = ?`,
      {
        replacements: [id],
        transaction,
        type: QueryTypes.SELECT
      }
    );
    
    // Create QC Inspection for received materials (instead of direct stock update)
    // Generate inspection number
    const inspectionNumber = await generateInspectionNumber();
    
    // Generate batch number for traceability
    const today = new Date();
    const dateStr = today.toISOString().slice(0, 10).replace(/-/g, '');
    const batchCountResult = await req.factoryDb.query(
      `SELECT COUNT(*) as count FROM qc_inspections 
       WHERE batch_number LIKE 'BATCH-RM-${dateStr}-%'`,
      { type: QueryTypes.SELECT, transaction }
    );
    const batchCount = batchCountResult[0].count + 1;
    const batchNumber = `BATCH-RM-${dateStr}-${String(batchCount).padStart(3, '0')}`;
    
    // QC Inspection will be created with status 'pending'
    const qcInspectionResult = await req.factoryDb.query(
      `INSERT INTO qc_inspections 
       (inspection_number, reference_type, reference_id, reference_number, item_type, item_id, batch_number, quantity_inspected, status, inspector_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      {
        replacements: [
          inspectionNumber,
          'purchase_order',
          purchaseOrder.id,
          purchaseOrder.po_number,  // ✅ Set reference_number from PO number
          'material',
          poItems[0].material_id, // Use first item as primary (can be improved for multi-item POs)
          batchNumber,  // ✅ Add batch_number for traceability
          poItems.reduce((sum, item) => sum + parseFloat(item.quantity || 0), 0), // Total quantity
          'pending',
          req.user?.id || req.userId || 1
        ],
        transaction,
        type: QueryTypes.INSERT
      }
    );
    
    const qcInspectionId = qcInspectionResult[0];
    
    logger.info(`QC Inspection created for PO ${purchaseOrder.po_number}: Inspection ID ${qcInspectionId}`);
    
    // Update purchase order status to 'received' (waiting QC)
    await req.factoryDb.query(
      `UPDATE purchase_orders SET status = 'received', updated_at = NOW() WHERE id = ?`,
      {
        replacements: [id],
        transaction,
        type: QueryTypes.UPDATE
      }
    );
    
    // Commit transaction
    await transaction.commit();
    
    logger.info(`Purchase order received: ${purchaseOrder.po_number} (ID: ${id}), Created QC Inspection: ${qcInspectionId}, Items: ${poItems.length}`);
    
    // Get updated PO
    const [updatedPO] = await req.factoryDb.query(
      `SELECT * FROM purchase_orders WHERE id = ?`,
      {
        replacements: [id],
        type: QueryTypes.SELECT
      }
    );
    
    res.status(200).json({
      success: true,
      message: 'Purchase order received successfully',
      data: updatedPO
    });
  } catch (error) {
    await transaction.rollback();
    logger.error(`Error receiving purchase order ID ${req.params.id}:`, error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Approve purchase order
const approvePurchaseOrder = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Find purchase order using raw SQL
    const [purchaseOrder] = await req.factoryDb.query(
      `SELECT * FROM purchase_orders WHERE id = ?`,
      {
        replacements: [id],
        type: QueryTypes.SELECT
      }
    );
    
    if (!purchaseOrder) {
      logger.warn(`Purchase order approval failed: PO ID ${id} not found`);
      return res.status(404).json({
        success: false,
        message: 'Purchase order not found'
      });
    }
    
    // Check if purchase order can be approved
    if (purchaseOrder.status !== 'pending') {
      logger.warn(`Purchase order approval blocked: PO ${purchaseOrder.po_number} status is ${purchaseOrder.status}, must be pending`);
      return res.status(400).json({
        success: false,
        message: 'Cannot approve purchase order with status not pending'
      });
    }
    
    // Update purchase order status
    await req.factoryDb.query(
      `UPDATE purchase_orders SET status = 'approved', updated_at = NOW() WHERE id = ?`,
      {
        replacements: [id],
        type: QueryTypes.UPDATE
      }
    );
    
    logger.info(`Purchase order approved: ${purchaseOrder.po_number} (ID: ${id})`);
    
    // Get updated PO with full details (supplier, items, etc.)
    const [updatedOrder] = await req.factoryDb.query(
      `SELECT po.*, s.id as supplier_id, s.name as supplier_name, s.contact as supplier_contact, s.phone as supplier_phone, s.address as supplier_address FROM purchase_orders po LEFT JOIN suppliers s ON po.supplier_id = s.id WHERE po.id = ?`,
      { replacements: [id], type: QueryTypes.SELECT }
    );
    
    // Get PO items
    const items = await req.factoryDb.query(
      `SELECT pi.*, rm.id as material_id, rm.sku as material_sku, rm.name as material_name, rm.unit as material_unit FROM po_items pi LEFT JOIN raw_materials rm ON pi.material_id = rm.id WHERE pi.po_id = ? ORDER BY pi.id`,
      { replacements: [id], type: QueryTypes.SELECT }
    );
    
    // Format items
    const formattedItems = items.map(item => ({
      id: item.id,
      po_id: item.po_id,
      material_id: item.material_id,
      quantity: item.quantity,
      price: item.price,
      subtotal: item.subtotal,
      material: item.material_id ? {
        id: item.material_id,
        sku: item.material_sku,
        name: item.material_name,
        unit: item.material_unit
      } : null
    }));
    
    const formattedOrder = {
      ...updatedOrder,
      items: formattedItems
    };
    
    res.status(200).json({
      success: true,
      message: 'Purchase order approved successfully',
      data: formattedOrder
    });
  } catch (error) {
    logger.error(`Error approving purchase order ID ${req.params.id}:`, error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Cancel purchase order
const cancelPurchaseOrder = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Factory filter for access control
    const whereClause = { id };
    addFactoryFilter(whereClause, req.factoryId);
    
    // Find purchase order
    const purchaseOrder = await PurchaseOrder.findOne({ where: whereClause });
    
    if (!purchaseOrder) {
      logger.warn(`Purchase order cancellation failed: PO ID ${id} not found`);
      return res.status(404).json({
        success: false,
        message: 'Purchase order not found'
      });
    }
    
    // Check if purchase order can be cancelled
    if (purchaseOrder.status === 'received') {
      logger.warn(`Purchase order cancellation blocked: PO ${purchaseOrder.po_number} is already received`);
      return res.status(400).json({
        success: false,
        message: 'Cannot cancel purchase order with status received'
      });
    }
    
    // Update purchase order status
    await purchaseOrder.update({ status: 'cancelled' });
    
    logger.info(`Purchase order cancelled: ${purchaseOrder.po_number} (ID: ${id})`);
    
    res.status(200).json({
      success: true,
      message: 'Purchase order cancelled successfully',
      data: purchaseOrder
    });
  } catch (error) {
    logger.error(`Error cancelling purchase order ID ${req.params.id}:`, error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = {
  getPurchaseOrders,
  getPurchaseOrderById,
  createPurchaseOrder,
  updatePurchaseOrder,
  deletePurchaseOrder,
  receivePurchaseOrder,
  approvePurchaseOrder,
  cancelPurchaseOrder
};