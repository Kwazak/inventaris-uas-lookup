const { QueryTypes } = require('sequelize');
const mysql = require('mysql2/promise');
const logger = require('../config/logger');
const { paginate, paginationMeta } = require('../utils/helpers');

// Get all materials with pagination and search
const getMaterials = async (req, res) => {
  try {
    const { page = 1, limit = 10, search, status, supplier_id } = req.query;
    const { limit: pageLimit, offset } = paginate(page, limit);
    
    // Build WHERE clause
    const conditions = [];
    const params = [];
    
    if (status) {
      conditions.push('m.status = ?');
      params.push(status);
    }
    
    if (supplier_id) {
      conditions.push('m.supplier_id = ?');
      params.push(supplier_id);
    }
    
    if (search) {
      conditions.push('(m.name LIKE ? OR m.sku LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }
    
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    
    // Get total count
    const countResult = await req.factoryDb.query(
      `SELECT COUNT(*) as total FROM raw_materials m ${whereClause}`,
      { replacements: params, type: QueryTypes.SELECT }
    );
    const total = countResult[0].total;
    
    // Get materials
    const materials = await req.factoryDb.query(
      `SELECT m.* FROM raw_materials m ${whereClause} ORDER BY m.name ASC LIMIT ${parseInt(pageLimit)} OFFSET ${parseInt(offset)}`,
      { replacements: params, type: QueryTypes.SELECT }
    );
    
    // Get supplier materials for each material
    for (const material of materials) {
      const supplierMaterials = await req.factoryDb.query(
        `SELECT 
          sm.supplier_id,
          sm.material_id,
          sm.price,
          sm.currency,
          sm.lead_time_days,
          sm.minimum_order_qty,
          sm.notes,
          s.id as supplier_id,
          s.name as supplier_name,
          s.contact as supplier_contact,
          s.phone as supplier_phone
        FROM supplier_materials sm
        LEFT JOIN suppliers s ON sm.supplier_id = s.id
        WHERE sm.material_id = ? AND sm.is_active = 1`,
        { replacements: [material.id], type: QueryTypes.SELECT }
      );
      
      material.SupplierMaterials = supplierMaterials.map(sm => ({
        supplier_id: sm.supplier_id,
        material_id: sm.material_id,
        price: sm.price,
        currency: sm.currency,
        lead_time_days: sm.lead_time_days,
        minimum_order_qty: sm.minimum_order_qty,
        notes: sm.notes,
        Supplier: {
          id: sm.supplier_id,
          name: sm.supplier_name,
          contact: sm.supplier_contact,
          phone: sm.supplier_phone
        }
      }));
    }
    
    logger.info(`Retrieved ${materials.length} materials (page ${page})`);
    
    res.status(200).json({
      success: true,
      data: materials,
      meta: paginationMeta(page, limit, total)
    });
  } catch (error) {
    logger.error('Error getting materials:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Get material by ID - Using mysql2 to avoid Sequelize parameter binding issues
const getMaterialById = async (req, res) => {
  let connection;
  
  try {
    const { id } = req.params;
    
    // Create MySQL connection
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_FACTORY_NAME || 'factory1_inventory',
      port: process.env.DB_PORT || 3306
    });
    
    const [materials] = await connection.execute(
      `SELECT 
        m.*,
        s.id as supplier_id,
        s.name as supplier_name,
        s.contact as supplier_contact,
        s.phone as supplier_phone
      FROM raw_materials m
      LEFT JOIN suppliers s ON m.supplier_id = s.id
      WHERE m.id = ?`,
      [id]
    );
    
    if (!materials || materials.length === 0) {
      logger.warn(`Material not found: ID ${id}`);
      return res.status(404).json({
        success: false,
        message: 'Material not found'
      });
    }
    
    const material = materials[0];
    logger.info(`Retrieved material: ${material.name} (ID: ${id})`);
    
    res.status(200).json({
      success: true,
      data: material
    });
  } catch (error) {
    logger.error(`Error getting material ID ${req.params.id}:`, error);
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

// Create new material
const createMaterial = async (req, res) => {
  try {
    const { 
      sku, 
      name, 
      unit, 
      category,
      min_stock, 
      stock,
      unit_price, 
      status = 'active' 
    } = req.body;
    
    // Validation
    if (!sku || !name || !unit) {
      return res.status(400).json({
        success: false,
        message: 'SKU, nama, dan satuan harus diisi'
      });
    }
    
    // Check SKU uniqueness within same factory
    const existingCheck = await req.factoryDb.query(
      `SELECT id FROM raw_materials WHERE sku = ?`,
      { replacements: [sku], type: QueryTypes.SELECT }
    );
    
    if (existingCheck && existingCheck.length > 0) {
      logger.warn(`Material creation failed: SKU ${sku} already exists in this factory`);
      return res.status(400).json({
        success: false,
        message: 'SKU sudah digunakan'
      });
    }
    
    // Insert new material
    const [insertId] = await req.factoryDb.query(
      `INSERT INTO raw_materials 
       (sku, name, category, unit, stock, min_stock, unit_price, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      { replacements: [sku, name, category || null, unit, stock || 0, min_stock || 0, unit_price || 0, status] }
    );

    let materialId = insertId;
    // Fallback: fetch by SKU if insertId is driver-dependent
    if (!materialId) {
      const createdMaterials = await req.factoryDb.query(
        `SELECT * FROM raw_materials WHERE sku = ? ORDER BY id DESC LIMIT 1`,
        { replacements: [sku], type: QueryTypes.SELECT }
      );
      if (createdMaterials && createdMaterials.length > 0) {
        materialId = createdMaterials[0].id;
      }
    }

    logger.info(`New material created: ${name} (SKU: ${sku}, ID: ${materialId})`);

    // Return created material
    const createdMaterials = await req.factoryDb.query(
      `SELECT * FROM raw_materials WHERE id = ?`,
      { replacements: [materialId], type: QueryTypes.SELECT }
    );
    
    const createdMaterial = createdMaterials[0];
    
    res.status(201).json({
      success: true,
      message: 'Material berhasil dibuat',
      id: createdMaterial ? createdMaterial.id : materialId,
      data: createdMaterial
    });
  } catch (error) {
    logger.error('Error creating material:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Update material
const updateMaterial = async (req, res) => {
  try {
    const { id } = req.params;
    const { sku, stock } = req.body;
    
    // Check material exists
    const [[material]] = await req.factoryDb.query(`
      SELECT * FROM raw_materials WHERE id = ?
    `, [id]);
    
    if (!material) {
      logger.warn(`Material update failed: Material ID ${id} not found`);
      return res.status(404).json({
        success: false,
        message: 'Material not found'
      });
    }
    
    // Check SKU uniqueness if SKU is being changed
    if (sku && sku !== material.sku) {
      const [[existingSKU]] = await req.factoryDb.query(`
        SELECT id FROM raw_materials WHERE sku = ? AND id != ?
      `, [sku, id]);
      
      if (existingSKU) {
        logger.warn(`Material update failed: SKU ${sku} already exists in this factory`);
        return res.status(400).json({
          success: false,
          message: 'SKU already exists'
        });
      }
    }
    
    // 🔒 SECURITY: Block stock field from being directly updated
    if (stock !== undefined) {
      logger.warn(`Material update blocked: Attempted to manually change stock for Material ID ${id}`);
      return res.status(403).json({
        success: false,
        message: 'Stock cannot be updated directly. Use transactions (Purchase Order, Stock Adjustment) to modify stock levels.'
      });
    }
    
    // Build update query
    const { name, unit, min_stock, supplier_id, unit_price, description, status } = req.body;
    const updates = [];
    const params = [];
    
    if (sku !== undefined) { updates.push('sku = ?'); params.push(sku); }
    if (name !== undefined) { updates.push('name = ?'); params.push(name); }
    if (unit !== undefined) { updates.push('unit = ?'); params.push(unit); }
    if (min_stock !== undefined) { updates.push('min_stock = ?'); params.push(min_stock); }
    if (supplier_id !== undefined) { updates.push('supplier_id = ?'); params.push(supplier_id); }
    if (unit_price !== undefined) { updates.push('unit_price = ?'); params.push(unit_price); }
    if (description !== undefined) { updates.push('description = ?'); params.push(description); }
    if (status !== undefined) { updates.push('status = ?'); params.push(status); }
    
    if (updates.length > 0) {
      updates.push('updated_at = NOW()');
      await req.factoryDb.query(`
        UPDATE raw_materials SET ${updates.join(', ')} WHERE id = ?
      `, [...params, id]);
    }
    
    logger.info(`Material updated: ${name || material.name} (ID: ${id})`);
    
    res.status(200).json({
      success: true,
      message: 'Material updated successfully',
      data: { id, ...req.body }
    });
  } catch (error) {
    logger.error(`Error updating material ID ${req.params.id}:`, error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Delete material - Using mysql2 to avoid Sequelize parameter binding issues
const deleteMaterial = async (req, res) => {
  let connection;
  
  try {
    const { id } = req.params;
    
    // Create MySQL connection
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_FACTORY_NAME || 'factory1_inventory',
      port: process.env.DB_PORT || 3306
    });
    
    // Check material exists
    const [materials] = await connection.execute(
      `SELECT * FROM raw_materials WHERE id = ?`,
      [id]
    );
    
    if (!materials || materials.length === 0) {
      logger.warn(`Material deletion failed: Material ID ${id} not found`);
      return res.status(404).json({
        success: false,
        message: 'Material not found'
      });
    }
    
    const material = materials[0];
    
    // Check if material is used in BOM
    const [bomRows] = await connection.execute(
      `SELECT COUNT(*) as bomCount FROM bom WHERE material_id = ?`,
      [id]
    );
    const bomCount = bomRows[0].bomCount;
    
    if (bomCount > 0) {
      logger.warn(`Material deletion blocked: Material ID ${id} is used in ${bomCount} BOM entries`);
      return res.status(400).json({
        success: false,
        message: `Cannot delete material. It is used in ${bomCount} BOM entries.`
      });
    }
    
    // Check if material has pending purchase orders
    const [poRows] = await connection.execute(
      `SELECT COUNT(*) as poCount 
       FROM po_items poi
       INNER JOIN purchase_orders po ON poi.po_id = po.id
       WHERE poi.material_id = ? AND po.status IN ('pending', 'approved')`,
      [id]
    );
    const poCount = poRows[0].poCount;
    
    if (poCount > 0) {
      logger.warn(`Material deletion blocked: Material ID ${id} has ${poCount} pending/approved PO items`);
      return res.status(400).json({
        success: false,
        message: `Cannot delete material. It has ${poCount} pending or approved purchase order items.`
      });
    }
    
    // Delete the material
    const materialName = material.name;
    await connection.execute(
      `DELETE FROM raw_materials WHERE id = ?`,
      [id]
    );
    
    logger.info(`Material deleted: ${materialName} (ID: ${id})`);
    
    res.status(200).json({
      success: true,
      message: 'Material deleted successfully'
    });
  } catch (error) {
    logger.error(`Error deleting material ID ${req.params.id}:`, error);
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

// Get low stock materials
const getLowStockMaterials = async (req, res) => {
  try {
    const [materials] = await req.factoryDb.query(`
      SELECT 
        m.*,
        s.id as supplier_id,
        s.name as supplier_name,
        s.contact as supplier_contact,
        s.phone as supplier_phone
      FROM raw_materials m
      LEFT JOIN suppliers s ON m.supplier_id = s.id
      WHERE m.stock <= m.min_stock AND m.status = 'active'
      ORDER BY m.name ASC
    `);
    
    logger.info(`Retrieved ${materials.length} low stock materials`);
    
    res.status(200).json({
      success: true,
      data: materials,
      count: materials.length
    });
  } catch (error) {
    logger.error('Error getting low stock materials:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Export materials to Excel
const exportMaterials = async (req, res) => {
  try {
    const { status, supplier_id } = req.query;
    
    // Build WHERE clause
    const conditions = [];
    const params = [];
    
    if (status) {
      conditions.push('m.status = ?');
      params.push(status);
    }
    
    if (supplier_id) {
      conditions.push('m.supplier_id = ?');
      params.push(supplier_id);
    }
    
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    
    // Get materials
    const [materials] = await req.factoryDb.query(`
      SELECT 
        m.*,
        s.name as supplier_name
      FROM raw_materials m
      LEFT JOIN suppliers s ON m.supplier_id = s.id
      ${whereClause}
      ORDER BY m.name ASC
    `, params);
    
    // Format data for export
    const exportData = materials.map(material => ({
      SKU: material.sku,
      Name: material.name,
      Category: material.category,
      Unit: material.unit,
      'Unit Price': material.unit_price,
      Stock: material.stock,
      'Min Stock': material.min_stock,
      Supplier: material.supplier_name || '',
      Status: material.status
    }));
    
    // Export to Excel
    const { exportToExcel } = require('../utils/helpers');
    const filename = `materials_${Date.now()}.xlsx`;
    exportToExcel(exportData, filename);
    
    logger.info(`Exported ${materials.length} materials to Excel`);
    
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
    logger.error('Error exporting materials:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = {
  getMaterials,
  getMaterialById,
  createMaterial,
  updateMaterial,
  deleteMaterial,
  getLowStockMaterials,
  exportMaterials
};