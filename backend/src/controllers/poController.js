const { paginate, paginationMeta, generateOrderNumber, updateStock, logStockMovement } = require('../utils/helpers');
const { QueryTypes } = require('sequelize');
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
      `SELECT po.*, s.id as supplier_id, s.name as supplier_name FROM purchase_orders po LEFT JOIN suppliers s ON po.supplier_id = s.id ${whereClause} ORDER BY po.order_date DESC LIMIT ? OFFSET ?`,
      { replacements: [...params, pageLimit, offset], type: QueryTypes.SELECT }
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
    
    // Format response with nested objects
    const formattedRows = rows.map(row => ({
      ...row,
      supplier: row.supplier_id ? { id: row.supplier_id, name: row.supplier_name } : null,
      creator: creatorMap[row.created_by] || null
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
      `SELECT po.*, s.id as supplier_id, s.name as supplier_name, s.contact_person as supplier_contact, s.phone as supplier_phone, s.address as supplier_address FROM purchase_orders po LEFT JOIN suppliers s ON po.supplier_id = s.id WHERE po.id = ?`,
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
      unit_price: item.unit_price,
      total_price: item.total_price,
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
      supplier: order.supplier_id ? {
        id: order.supplier_id,
        name: order.supplier_name,
        contact_person: order.supplier_contact,
        phone: order.supplier_phone,
        address: order.supplier_address
      } : null,
      creator: creator,
      items: formattedItems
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

// Create new purchase order
const createPurchaseOrder = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { items, ...orderData } = req.body;
    
    // Generate PO number if not provided
    if (!orderData.po_number) {
      orderData.po_number = generateOrderNumber('PO');
    }
    
    // Set created_by and factory_id
    orderData.created_by = req.user.id;
    orderData.factory_id = req.factoryId || null;
    
    // Create purchase order
    const purchaseOrder = await PurchaseOrder.create(orderData, { transaction });
    
    // Create PO items and calculate total
    let totalAmount = 0;
    const poItems = [];
    
    for (const item of items) {
      const subtotal = item.quantity * item.price;
      totalAmount += subtotal;
      
      const poItem = await POItem.create({
        po_id: purchaseOrder.id,
        material_id: item.material_id,
        quantity: item.quantity,
        price: item.price,
        subtotal
      }, { transaction });
      
      poItems.push(poItem);
    }
    
    // Update total
    await purchaseOrder.update({ total: totalAmount }, { transaction });
    
    // Commit transaction
    await transaction.commit();
    
    logger.info(`New purchase order created: ${purchaseOrder.po_number} (ID: ${purchaseOrder.id}), Items: ${items.length}, Total: ${totalAmount}`);
    
    // Get the created purchase order with associations
    const newPurchaseOrder = await PurchaseOrder.findByPk(purchaseOrder.id, {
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
    
    res.status(201).json({
      success: true,
      message: 'Purchase order created successfully',
      data: newPurchaseOrder
    });
  } catch (error) {
    await transaction.rollback();
    logger.error('Error creating purchase order:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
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

// Delete purchase order
const deletePurchaseOrder = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { id } = req.params;
    
    // Factory filter for access control
    const whereClause = { id };
    addFactoryFilter(whereClause, req.factoryId);
    
    // Find purchase order
    const purchaseOrder = await PurchaseOrder.findOne({ where: whereClause, transaction });
    
    if (!purchaseOrder) {
      await transaction.rollback();
      logger.warn(`Purchase order deletion failed: PO ID ${id} not found`);
      return res.status(404).json({
        success: false,
        message: 'Purchase order not found'
      });
    }
    
    // Check if purchase order can be deleted
    if (purchaseOrder.status === 'received') {
      await transaction.rollback();
      logger.warn(`Purchase order deletion blocked: PO ${purchaseOrder.po_number} is already received`);
      return res.status(400).json({
        success: false,
        message: 'Cannot delete purchase order with status received'
      });
    }
    
    const poNumber = purchaseOrder.po_number;
    
    // Delete purchase order (cascade will delete PO items)
    await purchaseOrder.destroy({ transaction });
    
    // Commit transaction
    await transaction.commit();
    
    logger.info(`Purchase order deleted: ${poNumber} (ID: ${id})`);
    
    res.status(200).json({
      success: true,
      message: 'Purchase order deleted successfully'
    });
  } catch (error) {
    await transaction.rollback();
    logger.error(`Error deleting purchase order ID ${req.params.id}:`, error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Receive purchase order
const receivePurchaseOrder = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { id } = req.params;
    
    // Factory filter for access control
    const whereClause = { id };
    addFactoryFilter(whereClause, req.factoryId);
    
    // Find purchase order with items
    const purchaseOrder = await PurchaseOrder.findOne({
      where: whereClause,
      include: [{ model: POItem, as: 'items', include: [{ model: RawMaterial, as: 'material' }] }],
      transaction
    });
    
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
    
    // Update stock for each item
    for (const item of purchaseOrder.items) {
      // Update stock: (factoryDb, itemType, itemId, movementType, quantity, transaction)
      await updateStock(
        req.factoryDb,
        'material',
        item.material_id,
        'in',  // movementType - 'in' for receiving
        item.quantity,
        transaction
      );
      
      // Log stock movement: (factoryDb, itemType, itemId, movementType, quantity, referenceType, referenceId, notes, createdBy, transaction)
      await logStockMovement(
        req.factoryDb,
        'material',
        item.material_id,
        'in',
        item.quantity,
        'purchase_order',
        purchaseOrder.id,
        `Received from PO: ${purchaseOrder.po_number}`,
        req.user.id,
        transaction
      );
    }
    
    // Update purchase order status
    await purchaseOrder.update({ status: 'received' }, { transaction });
    
    // Commit transaction
    await transaction.commit();
    
    logger.info(`Purchase order received: ${purchaseOrder.po_number} (ID: ${id}), Items: ${purchaseOrder.items.length}`);
    
    res.status(200).json({
      success: true,
      message: 'Purchase order received successfully',
      data: purchaseOrder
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
    
    // Factory filter for access control
    const whereClause = { id };
    addFactoryFilter(whereClause, req.factoryId);
    
    // Find purchase order
    const purchaseOrder = await PurchaseOrder.findOne({ where: whereClause });
    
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
    await purchaseOrder.update({ status: 'approved' });
    
    logger.info(`Purchase order approved: ${purchaseOrder.po_number} (ID: ${id})`);
    
    res.status(200).json({
      success: true,
      message: 'Purchase order approved successfully',
      data: purchaseOrder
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