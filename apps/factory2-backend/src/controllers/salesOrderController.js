const { QueryTypes } = require('sequelize');
const logger = require('../config/logger');
const { paginate, paginationMeta } = require('../utils/helpers');

// Get all sales orders
const getSalesOrders = async (req, res) => {
  try {
    const { page = 1, limit = 10, search, status, customer_id } = req.query;
    const { limit: pageLimit, offset } = paginate(page, limit);
    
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
      conditions.push('(so.so_number LIKE ? OR c.name LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }
    
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    
    const countResult = await req.factoryDb.query(
      `SELECT COUNT(*) as total FROM sales_orders so 
       LEFT JOIN customers c ON so.customer_id = c.id 
       ${whereClause}`,
      { replacements: params, type: QueryTypes.SELECT }
    );
    const total = countResult[0].total;
    
    const salesOrders = await req.factoryDb.query(
      `SELECT so.*, c.name as customer_name 
       FROM sales_orders so 
       LEFT JOIN customers c ON so.customer_id = c.id 
       ${whereClause} 
       ORDER BY so.created_at DESC 
       LIMIT ${parseInt(pageLimit)} OFFSET ${parseInt(offset)}`,
      { replacements: params, type: QueryTypes.SELECT }
    );
    
    logger.info(`Retrieved ${salesOrders.length} sales orders`);
    
    res.status(200).json({
      success: true,
      data: salesOrders,
      meta: paginationMeta(page, limit, total)
    });
  } catch (error) {
    logger.error('Error getting sales orders:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get sales orders',
      error: error.message
    });
  }
};

// Get sales order by ID
const getSalesOrderById = async (req, res) => {
  try {
    const { id } = req.params;
    
    const salesOrders = await req.factoryDb.query(
      `SELECT so.*, c.name as customer_name, c.contact as customer_contact, c.phone as customer_phone
       FROM sales_orders so 
       LEFT JOIN customers c ON so.customer_id = c.id 
       WHERE so.id = ?`,
      { replacements: [id], type: QueryTypes.SELECT }
    );
    
    if (salesOrders.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Sales order not found'
      });
    }
    
    // Get items
    const items = await req.factoryDb.query(
      `SELECT soi.*, 
              p.name as product_name, 
              p.sku as product_sku,
              (soi.quantity * soi.unit_price) as calculated_subtotal
       FROM sales_order_items soi 
       LEFT JOIN products p ON soi.product_id = p.id 
       WHERE soi.so_id = ?`,
      { replacements: [id], type: QueryTypes.SELECT }
    );
    
    const salesOrder = {
      ...salesOrders[0],
      items
    };
    
    res.status(200).json({
      success: true,
      data: salesOrder
    });
  } catch (error) {
    logger.error('Error getting sales order:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get sales order',
      error: error.message
    });
  }
};

// Create sales order
const createSalesOrder = async (req, res) => {
  try {
    const { customer_id, items, notes } = req.body;
    
    // Validate items
    if (!items || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Sales order must have at least one item'
      });
    }
    
    // Calculate total and validate items
    let total = 0;
    for (const item of items) {
      const quantity = parseFloat(item.quantity);
      const unitPrice = parseFloat(item.unit_price);
      
      if (isNaN(quantity) || isNaN(unitPrice)) {
        return res.status(400).json({
          success: false,
          message: `Invalid quantity or unit_price for product ${item.product_id}`
        });
      }
      
      total += quantity * unitPrice;
    }
    
    // Generate order number
    const soNumber = `SO-${Date.now()}`;
    
    // Insert sales order
    const [insertId] = await req.factoryDb.query(
      `INSERT INTO sales_orders (so_number, customer_id, order_date, total, status, notes)
       VALUES (?, ?, NOW(), ?, 'pending', ?)`,
      { replacements: [soNumber, customer_id, total, notes || null], type: QueryTypes.INSERT }
    );
    
    // Insert items
    for (const item of items) {
      await req.factoryDb.query(
        `INSERT INTO sales_order_items (so_id, product_id, quantity, unit_price)
         VALUES (?, ?, ?, ?)`,
        { replacements: [insertId, item.product_id, item.quantity, item.unit_price], type: QueryTypes.INSERT }
      );
    }
    
    logger.info(`Created sales order ${soNumber}`);
    
    res.status(201).json({
      success: true,
      message: 'Sales order created successfully',
      data: { id: insertId, so_number: soNumber }
    });
  } catch (error) {
    logger.error('Error creating sales order:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create sales order',
      error: error.message
    });
  }
};

// Update sales order
const updateSalesOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, notes } = req.body;
    
    // Get current sales order status
    const currentOrder = await req.factoryDb.query(
      `SELECT status, so_number FROM sales_orders WHERE id = ?`,
      { replacements: [id], type: QueryTypes.SELECT }
    );
    
    if (currentOrder.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Sales order not found'
      });
    }
    
    const oldStatus = currentOrder[0].status;
    const soNumber = currentOrder[0].so_number;
    
    // Build dynamic update query based on what fields are provided
    const updates = [];
    const params = [];
    
    if (status !== undefined) {
      updates.push('status = ?');
      params.push(status);
    }
    
    if (notes !== undefined) {
      updates.push('notes = ?');
      params.push(notes);
    }
    
    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update'
      });
    }
    
    params.push(id); // Add id at the end for WHERE clause
    
    // Update sales order
    await req.factoryDb.query(
      `UPDATE sales_orders SET ${updates.join(', ')} WHERE id = ?`,
      { replacements: params, type: QueryTypes.UPDATE }
    );
    
    // Handle stock reduction when status changes to 'shipped'
    if (status === 'shipped' && oldStatus !== 'shipped') {
      // Get all items in this sales order
      const items = await req.factoryDb.query(
        `SELECT product_id, quantity FROM sales_order_items WHERE so_id = ?`,
        { replacements: [id], type: QueryTypes.SELECT }
      );
      
      // Reduce stock for each product and create stock log
      for (const item of items) {
        // Get product SKU for reference
        const product = await req.factoryDb.query(
          `SELECT sku FROM products WHERE id = ?`,
          { replacements: [item.product_id], type: QueryTypes.SELECT }
        );
        
        // Reduce product stock
        await req.factoryDb.query(
          `UPDATE products SET stock = stock - ? WHERE id = ?`,
          { replacements: [item.quantity, item.product_id], type: QueryTypes.UPDATE }
        );
        
        // Create stock log entry
        await req.factoryDb.query(
          `INSERT INTO stock_logs (item_id, item_type, movement_type, quantity, reference_type, reference_id, notes, created_by, created_at)
           VALUES (?, 'product', 'out', ?, 'sales_order', ?, ?, 1, NOW())`,
          { 
            replacements: [
              item.product_id, 
              item.quantity,
              id,
              `Pengiriman pesanan penjualan ${soNumber}`
            ], 
            type: QueryTypes.INSERT 
          }
        );
        
        logger.info(`Reduced stock for product ${product[0].sku} by ${item.quantity} for SO ${soNumber}`);
      }
    }
    
    // Handle stock restoration when status changes from 'shipped' to 'cancelled'
    if (status === 'cancelled' && oldStatus === 'shipped') {
      // Get all items in this sales order
      const items = await req.factoryDb.query(
        `SELECT product_id, quantity FROM sales_order_items WHERE so_id = ?`,
        { replacements: [id], type: QueryTypes.SELECT }
      );
      
      // Restore stock for each product and create stock log
      for (const item of items) {
        // Get product SKU for reference
        const product = await req.factoryDb.query(
          `SELECT sku FROM products WHERE id = ?`,
          { replacements: [item.product_id], type: QueryTypes.SELECT }
        );
        
        // Restore product stock
        await req.factoryDb.query(
          `UPDATE products SET stock = stock + ? WHERE id = ?`,
          { replacements: [item.quantity, item.product_id], type: QueryTypes.UPDATE }
        );
        
        // Create stock log entry
        await req.factoryDb.query(
          `INSERT INTO stock_logs (item_id, item_type, movement_type, quantity, reference_type, reference_id, notes, created_by, created_at)
           VALUES (?, 'product', 'in', ?, 'sales_order', ?, ?, 1, NOW())`,
          { 
            replacements: [
              item.product_id, 
              item.quantity,
              id,
              `Pembatalan pesanan penjualan ${soNumber} (pengembalian stok)`
            ], 
            type: QueryTypes.INSERT 
          }
        );
        
        logger.info(`Restored stock for product ${product[0].sku} by ${item.quantity} for cancelled SO ${soNumber}`);
      }
    }
    
    logger.info(`Updated sales order ${id} from ${oldStatus} to ${status}`);
    
    res.status(200).json({
      success: true,
      message: 'Sales order updated successfully'
    });
  } catch (error) {
    logger.error('Error updating sales order:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update sales order',
      error: error.message
    });
  }
};

// Delete sales order
const deleteSalesOrder = async (req, res) => {
  try {
    const { id } = req.params;
    
    await req.factoryDb.query(
      `DELETE FROM sales_order_items WHERE so_id = ?`,
      { replacements: [id], type: QueryTypes.DELETE }
    );
    
    await req.factoryDb.query(
      `DELETE FROM sales_orders WHERE id = ?`,
      { replacements: [id], type: QueryTypes.DELETE }
    );
    
    logger.info(`Deleted sales order ${id}`);
    
    res.status(200).json({
      success: true,
      message: 'Sales order deleted successfully'
    });
  } catch (error) {
    logger.error('Error deleting sales order:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete sales order',
      error: error.message
    });
  }
};

// Fulfill sales order
const fulfillSalesOrder = async (req, res) => {
  try {
    const { id } = req.params;
    
    await req.factoryDb.query(
      `UPDATE sales_orders SET status = 'fulfilled', fulfilled_date = NOW() WHERE id = ?`,
      { replacements: [id], type: QueryTypes.UPDATE }
    );
    
    logger.info(`Fulfilled sales order ${id}`);
    
    res.status(200).json({
      success: true,
      message: 'Sales order fulfilled successfully'
    });
  } catch (error) {
    logger.error('Error fulfilling sales order:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fulfill sales order',
      error: error.message
    });
  }
};

// Cancel sales order
const cancelSalesOrder = async (req, res) => {
  try {
    const { id } = req.params;
    
    await req.factoryDb.query(
      `UPDATE sales_orders SET status = 'cancelled' WHERE id = ?`,
      { replacements: [id], type: QueryTypes.UPDATE }
    );
    
    logger.info(`Cancelled sales order ${id}`);
    
    res.status(200).json({
      success: true,
      message: 'Sales order cancelled successfully'
    });
  } catch (error) {
    logger.error('Error cancelling sales order:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to cancel sales order',
      error: error.message
    });
  }
};

module.exports = {
  getSalesOrders,
  getSalesOrderById,
  createSalesOrder,
  updateSalesOrder,
  deleteSalesOrder,
  fulfillSalesOrder,
  cancelSalesOrder
};
