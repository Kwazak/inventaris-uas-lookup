const { Customer, SalesOrder } = require('../models');
const { paginate, paginationMeta, buildSearchQuery, exportToExcel } = require('../utils/helpers');
const { QueryTypes } = require('sequelize');
const logger = require('../config/logger');
// ⚠️  THIS FILE HAS BEEN AUTO-CONVERTED FROM SEQUELIZE TO RAW SQL
// ⚠️  MANUAL REVIEW AND TESTING REQUIRED
// ⚠️  All queries now use req.factoryDb.query()
// ⚠️  No factory_id filtering needed (database-level isolation)


// Get all customers with pagination and search
const getCustomers = async (req, res) => {
  try {
    const { page = 1, limit = 10, search, status, type } = req.query;
    const { limit: pageLimit, offset } = paginate(page, limit);

    const conditions = [];
    const params = [];
    if (status) { conditions.push('status = ?'); params.push(status); }
    if (type) { conditions.push('type = ?'); params.push(type); }
    if (search) { conditions.push('(name LIKE ? OR contact LIKE ? OR phone LIKE ?)'); params.push(`%${search}%`, `%${search}%`, `%${search}%`); }
    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countResult = await req.factoryDb.query(
      `SELECT COUNT(*) as total FROM customers ${where}`, 
      { replacements: params, type: QueryTypes.SELECT }
    );
    const total = countResult[0].total;
    
    const rows = await req.factoryDb.query(
      `SELECT * FROM customers ${where} ORDER BY name ASC LIMIT ${parseInt(pageLimit)} OFFSET ${parseInt(offset)}`, 
      { replacements: params, type: QueryTypes.SELECT }
    );

    logger.info(`Retrieved ${rows.length} customers (page ${page})`);
    res.status(200).json({ success: true, data: rows, meta: paginationMeta(page, limit, total) });
  } catch (error) {
    logger.error('Error getting customers:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get customer by ID
const getCustomerById = async (req, res) => {
  try {
    const { id } = req.params;
    const customers = await req.factoryDb.query(
      `SELECT * FROM customers WHERE id = ? LIMIT 1`, 
      { replacements: [id], type: QueryTypes.SELECT }
    );
    const customer = customers[0];
    if (!customer) {
      logger.warn(`Customer not found: ID ${id}`);
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }

    const salesOrders = await req.factoryDb.query(
      `SELECT id, so_number, order_date, status, total_amount FROM sales_orders WHERE customer_id = ? ORDER BY order_date DESC LIMIT 5`, 
      { replacements: [id], type: QueryTypes.SELECT }
    );
    customer.salesOrders = salesOrders;

    logger.info(`Retrieved customer: ${customer.name} (ID: ${id})`);
    res.status(200).json({ success: true, data: customer });
  } catch (error) {
    logger.error(`Error getting customer ID ${req.params.id}:`, error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Create new customer
const createCustomer = async (req, res) => {
  try {
    const insertFields = ['name','contact','phone','address','type','status'];
    const values = insertFields.map(f => req.body[f] === undefined ? null : req.body[f]);
    const placeholders = insertFields.map(() => '?').join(', ');

    const result = await req.factoryDb.query(
      `INSERT INTO customers (${insertFields.join(',')}) VALUES (${placeholders})`, 
      { replacements: values, type: QueryTypes.INSERT }
    );
    const customers = await req.factoryDb.query(
      `SELECT * FROM customers WHERE id = ? LIMIT 1`, 
      { replacements: [result[0]], type: QueryTypes.SELECT }
    );
    const customer = customers[0];

    logger.info(`New customer created: ${customer.name} (ID: ${customer.id})`);
    res.status(201).json({ success: true, message: 'Customer created successfully', data: customer });
  } catch (error) {
    logger.error('Error creating customer:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Update customer
const updateCustomer = async (req, res) => {
  try {
    const { id } = req.params;
    const existingCustomers = await req.factoryDb.query(
      `SELECT * FROM customers WHERE id = ? LIMIT 1`, 
      { replacements: [id], type: QueryTypes.SELECT }
    );
    const existing = existingCustomers[0];
    if (!existing) {
      logger.warn(`Customer update failed: Customer ID ${id} not found`);
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }

    const setParts = [];
    const params = [];
    Object.keys(req.body).forEach(k => { setParts.push(`${k} = ?`); params.push(req.body[k]); });
    params.push(id);

    if (setParts.length > 0) {
      await req.factoryDb.query(
        `UPDATE customers SET ${setParts.join(', ')} WHERE id = ?`, 
        { replacements: params, type: QueryTypes.UPDATE }
      );
    }

    const customers = await req.factoryDb.query(
      `SELECT * FROM customers WHERE id = ? LIMIT 1`, 
      { replacements: [id], type: QueryTypes.SELECT }
    );
    const customer = customers[0];
    logger.info(`Customer updated: ${customer.name} (ID: ${id})`);
    res.status(200).json({ success: true, message: 'Customer updated successfully', data: customer });
  } catch (error) {
    logger.error(`Error updating customer ID ${req.params.id}:`, error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Delete customer
const deleteCustomer = async (req, res) => {
  try {
    const { id } = req.params;
    const existingCustomers = await req.factoryDb.query(
      `SELECT * FROM customers WHERE id = ? LIMIT 1`, 
      { replacements: [id], type: QueryTypes.SELECT }
    );
    const existing = existingCustomers[0];
    if (!existing) {
      logger.warn(`Customer deletion failed: Customer ID ${id} not found`);
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }

    const countResult = await req.factoryDb.query(
      `SELECT COUNT(*) as soCount FROM sales_orders WHERE customer_id = ? AND status IN ('pending','approved')`, 
      { replacements: [id], type: QueryTypes.SELECT }
    );
    const soCount = countResult[0].soCount;
    if (soCount > 0) {
      logger.warn(`Customer deletion blocked: Customer ID ${id} has ${soCount} active sales orders`);
      return res.status(400).json({ success: false, message: `Cannot delete customer. It has ${soCount} pending or approved sales orders.` });
    }

    await req.factoryDb.query(
      `DELETE FROM customers WHERE id = ?`, 
      { replacements: [id], type: QueryTypes.DELETE }
    );
    logger.info(`Customer deleted: ${existing.name} (ID: ${id})`);
    res.status(200).json({ success: true, message: 'Customer deleted successfully' });
  } catch (error) {
    logger.error(`Error deleting customer ID ${req.params.id}:`, error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get active customers
const getActiveCustomers = async (req, res) => {
  try {
    const customers = await req.factoryDb.query(`SELECT id, name, contact, phone, type FROM customers WHERE status = 'active' ORDER BY name ASC`);
    logger.info(`Retrieved ${customers.length} active customers`);
    res.status(200).json({ success: true, data: customers });
  } catch (error) {
    logger.error('Error getting active customers:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Export customers to Excel
const exportCustomers = async (req, res) => {
  try {
    const { status, type } = req.query;
    const conditions = [];
    const params = [];
    if (status) { conditions.push('status = ?'); params.push(status); }
    if (type) { conditions.push('type = ?'); params.push(type); }
    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const customers = await req.factoryDb.query(`SELECT * FROM customers ${where} ORDER BY name ASC`, params);
    const exportData = customers.map(customer => ({ Name: customer.name, Contact: customer.contact, Phone: customer.phone, Address: customer.address, Type: customer.type, Status: customer.status }));
    const filename = `customers_${Date.now()}.xlsx`;
    exportToExcel(exportData, filename);
    logger.info(`Exported ${customers.length} customers to Excel`);
    res.download(filename, (err) => {
      if (err) {
        logger.error('Error downloading export file:', err);
        res.status(500).json({ success: false, message: 'Error exporting file' });
      }
    });
  } catch (error) {
    logger.error('Error exporting customers:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  getCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  getActiveCustomers,
  exportCustomers
};