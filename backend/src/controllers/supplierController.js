const { Supplier, RawMaterial, PurchaseOrder } = require('../models');
const { paginate, paginationMeta, buildSearchQuery, exportToExcel } = require('../utils/helpers');
const { QueryTypes } = require('sequelize');
const logger = require('../config/logger');
// ⚠️  THIS FILE HAS BEEN AUTO-CONVERTED FROM SEQUELIZE TO RAW SQL
// ⚠️  MANUAL REVIEW AND TESTING REQUIRED
// ⚠️  All queries now use req.factoryDb.query()
// ⚠️  No factory_id filtering needed (database-level isolation)


// Get all suppliers with pagination and search
const getSuppliers = async (req, res) => {
  try {
    const { page = 1, limit = 10, search, status } = req.query;
    const { limit: pageLimit, offset } = paginate(page, limit);

    const conditions = [];
    const params = [];
    if (status) {
      conditions.push('status = ?');
      params.push(status);
    }
    if (search) {
      conditions.push('(name LIKE ? OR contact LIKE ? OR phone LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countResult = await req.factoryDb.query(
      `SELECT COUNT(*) as total FROM suppliers ${where}`, 
      { replacements: params, type: QueryTypes.SELECT }
    );
    const total = countResult[0].total;
    
    const rows = await req.factoryDb.query(
      `SELECT * FROM suppliers ${where} ORDER BY name ASC LIMIT ? OFFSET ?`, 
      { replacements: [...params, pageLimit, offset], type: QueryTypes.SELECT }
    );

    logger.info(`Retrieved ${rows.length} suppliers (page ${page})`);
    res.status(200).json({ success: true, data: rows, meta: paginationMeta(page, limit, total) });
  } catch (error) {
    logger.error('Error getting suppliers:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get supplier by ID
const getSupplierById = async (req, res) => {
  try {
    const { id } = req.params;

    const [[supplier]] = await req.factoryDb.query(`SELECT * FROM suppliers WHERE id = ? LIMIT 1`, [id]);
    if (!supplier) {
      logger.warn(`Supplier not found: ID ${id}`);
      return res.status(404).json({ success: false, message: 'Supplier not found' });
    }

    const [materials] = await req.factoryDb.query(`SELECT id, name, sku, stock FROM raw_materials WHERE supplier_id = ? ORDER BY name ASC`, [id]);
    const [purchaseOrders] = await req.factoryDb.query(`SELECT id, po_number, order_date, status, total_amount FROM purchase_orders WHERE supplier_id = ? ORDER BY order_date DESC LIMIT 5`, [id]);

    supplier.materials = materials;
    supplier.purchaseOrders = purchaseOrders;

    logger.info(`Retrieved supplier: ${supplier.name} (ID: ${id})`);
    res.status(200).json({ success: true, data: supplier });
  } catch (error) {
    logger.error(`Error getting supplier ID ${req.params.id}:`, error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Create new supplier
const createSupplier = async (req, res) => {
  try {
    const insertFields = ['name','contact','phone','address','status'];
    const values = insertFields.map(f => req.body[f] === undefined ? null : req.body[f]);
    const placeholders = insertFields.map(() => '?').join(', ');

    const [result] = await req.factoryDb.query(`INSERT INTO suppliers (${insertFields.join(',')}) VALUES (${placeholders})`, values);
    const [[supplier]] = await req.factoryDb.query(`SELECT * FROM suppliers WHERE id = ? LIMIT 1`, [result.insertId]);

    logger.info(`New supplier created: ${supplier.name} (ID: ${supplier.id})`);
    res.status(201).json({ success: true, message: 'Supplier created successfully', data: supplier });
  } catch (error) {
    logger.error('Error creating supplier:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Update supplier
const updateSupplier = async (req, res) => {
  try {
    const { id } = req.params;

    const [[existing]] = await req.factoryDb.query(`SELECT * FROM suppliers WHERE id = ? LIMIT 1`, [id]);
    if (!existing) {
      logger.warn(`Supplier update failed: Supplier ID ${id} not found`);
      return res.status(404).json({ success: false, message: 'Supplier not found' });
    }

    const setParts = [];
    const params = [];
    Object.keys(req.body).forEach(k => { setParts.push(`${k} = ?`); params.push(req.body[k]); });
    params.push(id);

    if (setParts.length > 0) {
      await req.factoryDb.query(`UPDATE suppliers SET ${setParts.join(', ')} WHERE id = ?`, params);
    }

    const [[supplier]] = await req.factoryDb.query(`SELECT * FROM suppliers WHERE id = ? LIMIT 1`, [id]);
    logger.info(`Supplier updated: ${supplier.name} (ID: ${id})`);
    res.status(200).json({ success: true, message: 'Supplier updated successfully', data: supplier });
  } catch (error) {
    logger.error(`Error updating supplier ID ${req.params.id}:`, error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Delete supplier
const deleteSupplier = async (req, res) => {
  try {
    const { id } = req.params;

    const [[existing]] = await req.factoryDb.query(`SELECT * FROM suppliers WHERE id = ? LIMIT 1`, [id]);
    if (!existing) {
      logger.warn(`Supplier deletion failed: Supplier ID ${id} not found`);
      return res.status(404).json({ success: false, message: 'Supplier not found' });
    }

    const [[{ materialCount }]] = await req.factoryDb.query(`SELECT COUNT(*) as materialCount FROM materials WHERE supplier_id = ?`, [id]);
    if (materialCount > 0) {
      logger.warn(`Supplier deletion blocked: Supplier ID ${id} has ${materialCount} materials`);
      return res.status(400).json({ success: false, message: `Cannot delete supplier. It has ${materialCount} associated materials.` });
    }

    const [[{ poCount }]] = await req.factoryDb.query(`SELECT COUNT(*) as poCount FROM purchase_orders WHERE supplier_id = ? AND status IN ('pending','approved')`, [id]);
    if (poCount > 0) {
      logger.warn(`Supplier deletion blocked: Supplier ID ${id} has ${poCount} active purchase orders`);
      return res.status(400).json({ success: false, message: `Cannot delete supplier. It has ${poCount} pending or approved purchase orders.` });
    }

    await req.factoryDb.query(`DELETE FROM suppliers WHERE id = ?`, [id]);
    logger.info(`Supplier deleted: ${existing.name} (ID: ${id})`);
    res.status(200).json({ success: true, message: 'Supplier deleted successfully' });
  } catch (error) {
    logger.error(`Error deleting supplier ID ${req.params.id}:`, error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get active suppliers
const getActiveSuppliers = async (req, res) => {
  try {
    const [suppliers] = await req.factoryDb.query(`SELECT id, name, contact, phone FROM suppliers WHERE status = 'active' ORDER BY name ASC`);
    logger.info(`Retrieved ${suppliers.length} active suppliers`);
    res.status(200).json({ success: true, data: suppliers });
  } catch (error) {
    logger.error('Error getting active suppliers:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Export suppliers to Excel
const exportSuppliers = async (req, res) => {
  try {
    const { status } = req.query;
    
    // Build where clause
    const whereClause = {};
    
    if (status) {
      whereClause.status = status;
    }
    
    // Get suppliers
    const suppliers = await Supplier.findAll({
      where: whereClause,
      order: [['name', 'ASC']]
    });
    
    // Format data for export
    const exportData = suppliers.map(supplier => ({
      Name: supplier.name,
      Contact: supplier.contact,
      Phone: supplier.phone,
      Address: supplier.address,
      Status: supplier.status
    }));
    
    // Export to Excel
    const filename = `suppliers_${Date.now()}.xlsx`;
    exportToExcel(exportData, filename);
    
    logger.info(`Exported ${suppliers.length} suppliers to Excel`);
    
    // Send file
    res.download(filename, (err) => {
      if (err) {
        logger.error('Error downloading export file:', err);
        res.status(500).json({
          success: false,
          message: 'Error exporting file'
        });
      }
    });
  } catch (error) {
    logger.error('Error exporting suppliers:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = {
  getSuppliers,
  getSupplierById,
  createSupplier,
  updateSupplier,
  deleteSupplier,
  getActiveSuppliers,
  exportSuppliers
};