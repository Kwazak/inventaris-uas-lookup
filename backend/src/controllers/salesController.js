const logger = require('../config/logger');
// ⚠️  THIS FILE HAS BEEN AUTO-CONVERTED FROM SEQUELIZE TO RAW SQL
// ⚠️  MANUAL REVIEW AND TESTING REQUIRED
// ⚠️  All queries now use req.factoryDb.query()
// ⚠️  No factory_id filtering needed (database-level isolation)

const { paginate, paginationMeta, generateOrderNumber, updateStock, logStockMovement } = require('../utils/helpers');
const { QueryTypes } = require('sequelize');
// NOTE: transactions should use req.factoryDb (per-request Sequelize instance)
// const { sequelize } = require('../utils/database');

// Get all sales orders with pagination and search
const getSalesOrders = async (req, res) => {
  try {
    const { page = 1, limit = 10, search, status, customer_id } = req.query;
    const { limit: pageLimit, offset } = paginate(page, limit);
    
    // Build where clause
    const conditions = [];
    const params = [];
    
    if (status) {
      conditions.push('so.status = ?');
      params.push(status);
    }
    
    if (customer_id) {
      conditions.push('so.customer_id = ?');
      params.push(customer_id);
    }
    
    if (search) {
      conditions.push('so.so_number LIKE ?');
      params.push(`%${search}%`);
    }
    
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    
    // Get total count
    const countResult = await req.factoryDb.query(
      `SELECT COUNT(*) as total FROM sales_orders so ${whereClause}`,
      { replacements: params, type: QueryTypes.SELECT }
    );
    const count = countResult[0].total;
    
    // Get sales orders with customer info
    const rows = await req.factoryDb.query(
      `SELECT so.*, c.id as customer_id, c.name as customer_name FROM sales_orders so LEFT JOIN customers c ON so.customer_id = c.id ${whereClause} ORDER BY so.order_date DESC LIMIT ? OFFSET ?`,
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
      customer: row.customer_id ? { id: row.customer_id, name: row.customer_name } : null,
      creator: creatorMap[row.created_by] || null
    }));
    
    // Send response
    logger.info(`Retrieved ${formattedRows.length} sales orders (page ${page})`);
    res.status(200).json({
      success: true,
      data: formattedRows,
      meta: paginationMeta(page, limit, count)
    });
  } catch (error) {
    logger.error('Error getting sales orders:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Get sales order by ID
const getSalesOrderById = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Get sales order with customer
    const orderResult = await req.factoryDb.query(
      `SELECT so.*, c.id as customer_id, c.name as customer_name, c.contact_person as customer_contact, c.phone as customer_phone, c.address as customer_address FROM sales_orders so LEFT JOIN customers c ON so.customer_id = c.id WHERE so.id = ?`,
      { replacements: [id], type: QueryTypes.SELECT }
    );
    
    if (orderResult.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Sales order not found'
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
    
    // Get SO items with product details
    const items = await req.factoryDb.query(
      `SELECT si.*, p.id as product_id, p.sku as product_sku, p.name as product_name, p.unit as product_unit FROM so_items si LEFT JOIN products p ON si.product_id = p.id WHERE si.so_id = ? ORDER BY si.id`,
      { replacements: [id], type: QueryTypes.SELECT }
    );
    
    // Format items with nested product object
    const formattedItems = items.map(item => ({
      id: item.id,
      so_id: item.so_id,
      product_id: item.product_id,
      quantity: item.quantity,
      unit_price: item.unit_price,
      total_price: item.total_price,
      product: item.product_id ? {
        id: item.product_id,
        sku: item.product_sku,
        name: item.product_name,
        unit: item.product_unit
      } : null
    }));
    
    // Format response with nested objects
    const formattedOrder = {
      ...order,
      customer: order.customer_id ? {
        id: order.customer_id,
        name: order.customer_name,
        contact_person: order.customer_contact,
        phone: order.customer_phone,
        address: order.customer_address
      } : null,
      creator: creator,
      items: formattedItems
    };
    
    res.status(200).json({
      success: true,
      data: formattedOrder
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Create new sales order
const createSalesOrder = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { items, ...orderData } = req.body;
    
    // Generate SO number if not provided
    if (!orderData.so_number) {
      orderData.so_number = generateOrderNumber('SO');
    }
    
    // Set created_by and factory_id
    orderData.created_by = req.user.id;
    orderData.factory_id = req.factoryId || null;
    
    // Create sales order
    const salesOrder = await SalesOrder.create(orderData, { transaction });
    
    // Create SO items and calculate total with wholesale pricing
    let total = 0;
    const soItems = [];
    
    for (const item of items) {
      // Get product details to check wholesale pricing
      const product = await Product.findByPk(item.product_id);
      
      if (!product) {
        await transaction.rollback();
        return res.status(400).json({
          success: false,
          message: `Product with ID ${item.product_id} not found`
        });
      }
      
      // Determine price based on quantity and wholesale settings
      let finalPrice = item.price || product.unit_price;
      
      // Apply wholesale price if quantity meets minimum
      if (product.wholesale_price && product.wholesale_min_qty) {
        if (item.quantity >= product.wholesale_min_qty) {
          finalPrice = product.wholesale_price;
          logger.info(`Wholesale price applied for product ${product.sku}: Qty ${item.quantity} >= ${product.wholesale_min_qty}, Price: ${finalPrice}`);
        }
      }
      
      const subtotal = item.quantity * finalPrice;
      total += subtotal;
      
      const soItem = await SOItem.create({
        so_id: salesOrder.id,
        product_id: item.product_id,
        quantity: item.quantity,
        price: finalPrice,
        subtotal
      }, { transaction });
      
      soItems.push(soItem);
    }
    
    // Update total
    await salesOrder.update({ total }, { transaction });
    
    // Commit transaction
    await transaction.commit();
    logger.info(`New sales order created: ${salesOrder.so_number} (ID: ${salesOrder.id}), Items: ${items.length}, Total: ${total}`);
    
    // Get the created sales order with associations
    const newSalesOrder = await SalesOrder.findByPk(salesOrder.id, {
      include: [
        { model: Customer, as: 'customer' },
        { model: User, as: 'creator', attributes: ['id', 'full_name'] },
        {
          model: SOItem,
          as: 'items',
          include: [{ model: Product, as: 'product' }]
        }
      ]
    });
    
    res.status(201).json({
      success: true,
      message: 'Sales order created successfully',
      data: newSalesOrder
    });
  } catch (error) {
    await transaction.rollback();
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Update sales order
const updateSalesOrder = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { id } = req.params;
    const { items, ...orderData } = req.body;
    
    // Factory filter for access control
    const whereClause = { id };
    addFactoryFilter(whereClause, req.factoryId);
    
    // Find sales order
    const salesOrder = await SalesOrder.findOne({ where: whereClause, transaction });
    
    if (!salesOrder) {
  await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Sales order not found'
      });
    }
    
    // Check if sales order can be updated
    if (salesOrder.status === 'shipped' || salesOrder.status === 'completed' || salesOrder.status === 'cancelled') {
      await t.rollback();
      return res.status(400).json({
        success: false,
        message: 'Cannot update sales order with status shipped, completed, or cancelled'
      });
    }
    
    // Update sales order
  await salesOrder.update(orderData, { transaction });
    
    // If items are provided, update them
    if (items) {
      // Delete existing items
      await SOItem.destroy({ where: { so_id: id }, transaction });
      
      // Create new items and calculate total
      let total = 0;
      
      for (const item of items) {
        const subtotal = item.quantity * item.price;
        total += subtotal;
        
        await SOItem.create({
          so_id: id,
          product_id: item.product_id,
          quantity: item.quantity,
          price: item.price,
          subtotal
        }, { transaction });
      }
      
      // Update total
  await salesOrder.update({ total }, { transaction });
    }
    
    // Commit transaction
  await transaction.commit();
  logger.info(`Sales order updated: ${salesOrder.so_number} (ID: ${id})`);
    
    // Get the updated sales order with associations
    const updatedSalesOrder = await SalesOrder.findByPk(id, {
      include: [
        { model: Customer, as: 'customer' },
        { model: User, as: 'creator', attributes: ['id', 'full_name'] },
        {
          model: SOItem,
          as: 'items',
          include: [{ model: Product, as: 'product' }]
        }
      ]
    });
    
    res.status(200).json({
      success: true,
      message: 'Sales order updated successfully',
      data: updatedSalesOrder
    });
  } catch (error) {
    await transaction.rollback();
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Delete sales order
const deleteSalesOrder = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { id } = req.params;
    
    // Factory filter for access control
    const whereClause = { id };
    addFactoryFilter(whereClause, req.factoryId);
    
    // Find sales order
    const salesOrder = await SalesOrder.findOne({ where: whereClause, transaction });
    
    if (!salesOrder) {
  await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Sales order not found'
      });
    }
    
    // Check if sales order can be deleted
    if (salesOrder.status === 'shipped' || salesOrder.status === 'completed') {
      await t.rollback();
      return res.status(400).json({
        success: false,
        message: 'Cannot delete sales order with status shipped or completed'
      });
    }
    
    // Delete sales order (cascade will delete SO items)
  await salesOrder.destroy({ transaction });
    
    // Commit transaction
  await transaction.commit();
  logger.info(`Sales order deleted: ID ${id}`);
    
    res.status(200).json({
      success: true,
      message: 'Sales order deleted successfully'
    });
  } catch (error) {
    await transaction.rollback();
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Confirm sales order
const confirmSalesOrder = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Factory filter for access control
    const whereClause = { id };
    addFactoryFilter(whereClause, req.factoryId);
    
    // Find sales order
    const salesOrder = await SalesOrder.findOne({ where: whereClause });
    
    if (!salesOrder) {
      return res.status(404).json({
        success: false,
        message: 'Sales order not found'
      });
    }
    
    // Check if sales order can be confirmed
    if (salesOrder.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: 'Cannot confirm sales order with status not pending'
      });
    }
    
    // Update sales order status
    await salesOrder.update({ status: 'confirmed' });
    
    res.status(200).json({
      success: true,
      message: 'Sales order confirmed successfully',
      data: salesOrder
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Ship sales order
const shipSalesOrder = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { id } = req.params;
    
    // Factory filter for access control
    const whereClause = { id };
    addFactoryFilter(whereClause, req.factoryId);
    
    // Find sales order with items
    const salesOrder = await SalesOrder.findOne({
      where: whereClause,
      include: [{ model: SOItem, as: 'items', include: [{ model: Product, as: 'product' }] }],
      transaction
    });
    
    if (!salesOrder) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Sales order not found'
      });
    }
    
    // Check if sales order can be shipped
    if (salesOrder.status !== 'confirmed') {
      await t.rollback();
      return res.status(400).json({
        success: false,
        message: 'Cannot ship sales order with status not confirmed'
      });
    }
    
    // Check if all products are available
    const insufficientProducts = [];
    
    for (const item of salesOrder.items) {
      if (item.product.stock < item.quantity) {
        insufficientProducts.push({
          product_id: item.product_id,
          product_name: item.product.name,
          required: item.quantity,
          available: item.product.stock,
          shortage: item.quantity - item.product.stock
        });
      }
    }
    
    if (insufficientProducts.length > 0) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Insufficient products',
        data: insufficientProducts
      });
    }
    
    // Update stock for each item
    for (const item of salesOrder.items) {
      await updateStock(req.factoryDb, 'product', item.product_id, 'out', item.quantity, transaction);

      // Log stock movement
      await logStockMovement(
        req.factoryDb,
        'product',
        item.product_id,
        'out',
        item.quantity,
        'SO',
        salesOrder.id,
        `Sold in SO: ${salesOrder.so_number}`,
        req.user.id,
        transaction
      );
    }

    // Update sales order status
    await salesOrder.update({ status: 'shipped' }, { transaction });

    // Commit transaction
    await transaction.commit();
    logger.info(`Sales order shipped: ${salesOrder.so_number} (ID: ${salesOrder.id})`);
    
    res.status(200).json({
      success: true,
      message: 'Sales order shipped successfully',
      data: salesOrder
    });
  } catch (error) {
    await t.rollback();
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Complete sales order
const completeSalesOrder = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Factory filter for access control
    const whereClause = { id };
    addFactoryFilter(whereClause, req.factoryId);
    
    // Find sales order
    const salesOrder = await SalesOrder.findOne({ where: whereClause });
    
    if (!salesOrder) {
      return res.status(404).json({
        success: false,
        message: 'Sales order not found'
      });
    }
    
    // Check if sales order can be completed
    if (salesOrder.status !== 'shipped') {
      return res.status(400).json({
        success: false,
        message: 'Cannot complete sales order with status not shipped'
      });
    }
    
    // Update sales order status
    await salesOrder.update({ status: 'completed' });
    
    res.status(200).json({
      success: true,
      message: 'Sales order completed successfully',
      data: salesOrder
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Cancel sales order
const cancelSalesOrder = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Factory filter for access control
    const whereClause = { id };
    addFactoryFilter(whereClause, req.factoryId);
    
    // Find sales order
    const salesOrder = await SalesOrder.findOne({ where: whereClause });
    
    if (!salesOrder) {
      return res.status(404).json({
        success: false,
        message: 'Sales order not found'
      });
    }
    
    // Check if sales order can be cancelled
    if (salesOrder.status === 'shipped' || salesOrder.status === 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Cannot cancel sales order with status shipped or completed'
      });
    }
    
    // Update sales order status
    await salesOrder.update({ status: 'cancelled' });
    
    res.status(200).json({
      success: true,
      message: 'Sales order cancelled successfully',
      data: salesOrder
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = {
  getSalesOrders,
  getSalesOrderById,
  createSalesOrder,
  updateSalesOrder,
  deleteSalesOrder,
  confirmSalesOrder,
  shipSalesOrder,
  completeSalesOrder,
  cancelSalesOrder
};