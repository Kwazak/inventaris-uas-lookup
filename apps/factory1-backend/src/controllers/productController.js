const { QueryTypes } = require('sequelize');
const logger = require('../config/logger');
const { paginate, paginationMeta } = require('../utils/helpers');
const mysql = require('mysql2/promise');

// Helper: build where clause SQL and params
const buildWhereSql = (filters = {}) => {
  const conditions = [];
  const params = [];

  if (filters.id) {
    conditions.push('id = ?');
    params.push(filters.id);
  }

  if (filters.status) {
    conditions.push('status = ?');
    params.push(filters.status);
  }

  if (filters.type) {
    conditions.push('type = ?');
    params.push(filters.type);
  }

  if (filters.product_type) {
    conditions.push('product_type = ?');
    params.push(filters.product_type);
  }

  if (filters.search) {
    conditions.push('(name LIKE ? OR sku LIKE ?)');
    params.push(`%${filters.search}%`, `%${filters.search}%`);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return { where, params };
};

// Get all products with pagination and search
const getProducts = async (req, res) => {
  try {
    const { page = 1, limit = 10, search, status, type, product_type } = req.query;
    const { limit: pageLimit, offset } = paginate(page, limit);
    
    const { where, params: whereParams } = buildWhereSql({ search, status, type, product_type });

    const countResult = await req.factoryDb.query(
      `SELECT COUNT(*) as total FROM products ${where}`,
      { replacements: whereParams, type: QueryTypes.SELECT }
    );
    const total = countResult[0].total;

    const products = await req.factoryDb.query(
      `SELECT * FROM products ${where} ORDER BY name ASC LIMIT ${parseInt(pageLimit)} OFFSET ${parseInt(offset)}`,
      { replacements: whereParams, type: QueryTypes.SELECT }
    );
    
    logger.info(`Retrieved ${products.length} products (page ${page})`);
    
    res.status(200).json({
      success: true,
      data: products,
      meta: paginationMeta(page, limit, total)
    });
  } catch (error) {
    logger.error('Error getting products:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get product by ID (with BOM items)
const getProductById = async (req, res) => {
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

    // Get Product
    const [products] = await connection.execute(
      `SELECT * FROM products WHERE id = ? LIMIT 1`,
      [id]
    );

    if (!products || products.length === 0) {
      logger.warn(`Product not found: ID ${id}`);
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    const product = products[0];

    // BOM items for product (join material)
    const [bomItems] = await connection.execute(
      `SELECT b.id, b.product_id, b.material_id, b.quantity, 
              m.id as material_id, m.name as material_name, m.sku as material_sku, 
              m.unit as material_unit, m.stock as material_stock
       FROM bom b
       LEFT JOIN raw_materials m ON b.material_id = m.id
       WHERE b.product_id = ?`,
      [id]
    );

    product.bomItems = bomItems;

    logger.info(`Retrieved product: ${product.name} (ID: ${id})`);

    res.status(200).json({ success: true, data: product });
  } catch (error) {
    logger.error(`Error getting product ID ${req.params.id}:`, error);
    res.status(500).json({ success: false, message: error.message });
  } finally {
    if (connection) {
      await connection.end();
    }
  }
};

// Create new product
const createProduct = async (req, res) => {
  try {
    const { sku, name } = req.body;

    // Check SKU uniqueness within same factory
    const existing = await req.factoryDb.query(
      `SELECT id FROM products WHERE sku = ? LIMIT 1`, 
      { replacements: [sku], type: QueryTypes.SELECT }
    );
    if (existing && existing.length > 0) {
      logger.warn(`Product creation failed: SKU ${sku} already exists in this factory`);
      return res.status(400).json({ success: false, message: 'SKU already exists' });
    }

    // Build dynamic insert based on provided fields
    const allowedFields = ['sku', 'name', 'category', 'type', 'size', 'color', 'unit_price', 'stock', 'min_stock', 'status'];
    const insertFields = [];
    const values = [];
    
    // Auto-sync product_type with type for consistency
    if (req.body.type) {
      req.body.product_type = req.body.type;
    }
    
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        insertFields.push(field);
        values.push(req.body[field]);
      }
    });
    
    // Add product_type if type is provided
    if (req.body.type && req.body.product_type) {
      insertFields.push('product_type');
      values.push(req.body.product_type);
    }
    
    if (insertFields.length === 0) {
      return res.status(400).json({ success: false, message: 'No valid fields provided' });
    }
    
    const placeholders = insertFields.map(() => '?').join(', ');

    const [result] = await req.factoryDb.query(
      `INSERT INTO products (${insertFields.join(', ')}) VALUES (${placeholders})`,
      { replacements: values, type: QueryTypes.INSERT }
    );

    const product = await req.factoryDb.query(
      `SELECT * FROM products WHERE id = ? LIMIT 1`, 
      { replacements: [result], type: QueryTypes.SELECT }
    );

    logger.info(`New product created: ${name} (SKU: ${sku}, ID: ${product[0].id})`);

    res.status(201).json({ success: true, message: 'Product created successfully', product: product[0] });
  } catch (error) {
    logger.error('Error creating product:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Update product - Using mysql2 directly to avoid Sequelize parameter binding issues
const updateProduct = async (req, res) => {
  let connection;
  try {
    const { id } = req.params;
    const { sku } = req.body;

    logger.info(`=== UPDATE PRODUCT REQUEST ===`);
    logger.info(`Product ID: ${id}`);

    // Create direct MySQL connection
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_FACTORY_NAME || 'factory1_inventory',
      port: process.env.DB_PORT || 3306
    });

    // Check product exists
    const [products] = await connection.execute(
      'SELECT * FROM products WHERE id = ? LIMIT 1',
      [id]
    );
    
    if (!products || products.length === 0) {
      logger.warn(`Product update failed: Product ID ${id} not found`);
      return res.status(404).json({ success: false, message: 'Product not found' });
    }
    
    const product = products[0];

    // Check SKU uniqueness if SKU is changed
    if (sku && sku !== product.sku) {
      const [existingSKU] = await connection.execute(
        'SELECT id FROM products WHERE sku = ? LIMIT 1',
        [sku]
      );
      if (existingSKU && existingSKU.length > 0) {
        logger.warn(`Product update failed: SKU ${sku} already exists in this factory`);
        return res.status(400).json({ success: false, message: 'SKU already exists' });
      }
    }

    // Block direct stock updates
    if (req.body.stock !== undefined) {
      logger.warn(`Product update blocked: Attempted to manually change stock for Product ID ${id}.`);
      return res.status(403).json({ success: false, message: 'Stock cannot be updated directly. Use transactions to modify stock levels.' });
    }

    // Build update SQL with allowed fields
    const allowedFields = ['sku', 'name', 'category', 'type', 'size', 'color', 'unit_price', 'min_stock', 'status', 'wholesale_price', 'wholesale_min_qty'];
    const setParts = [];
    const params = [];
    
    // Auto-sync product_type with type for consistency
    if (req.body.type) {
      req.body.product_type = req.body.type;
    }
    
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        setParts.push(`${field} = ?`);
        params.push(req.body[field]);
      }
    });
    
    // Add product_type if type is being updated
    if (req.body.type && req.body.product_type) {
      setParts.push('product_type = ?');
      params.push(req.body.product_type);
    }

    if (setParts.length === 0) {
      return res.status(400).json({ success: false, message: 'No valid fields to update' });
    }

    params.push(id);
    await connection.execute(
      `UPDATE products SET ${setParts.join(', ')} WHERE id = ?`,
      params
    );

    // Get updated product
    const [updatedProducts] = await connection.execute(
      'SELECT * FROM products WHERE id = ? LIMIT 1',
      [id]
    );

    logger.info(`Product updated: ${updatedProducts[0].name} (ID: ${id})`);

    res.status(200).json({ success: true, message: 'Product updated successfully', data: updatedProducts[0] });
  } catch (error) {
    logger.error(`Error updating product ID ${req.params.id}:`, error);
    res.status(500).json({ success: false, message: error.message });
  } finally {
    if (connection) {
      await connection.end();
    }
  }
};

// Delete product - Using mysql2 directly to avoid Sequelize parameter binding issues
const deleteProduct = async (req, res) => {
  let connection;
  try {
    const { id } = req.params;
    
    // Create direct MySQL connection
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_FACTORY_NAME || 'factory1_inventory',
      port: process.env.DB_PORT || 3306
    });
    
    // Check product exists
    const [products] = await connection.execute(
      'SELECT * FROM products WHERE id = ? LIMIT 1',
      [id]
    );
    
    if (!products || products.length === 0) {
      logger.warn(`Product deletion failed: Product ID ${id} not found`);
      return res.status(404).json({ success: false, message: 'Product not found' });
    }
    
    const product = products[0];
    
    // Check BOM entries (skip if table doesn't exist)
    try {
      const [bomResults] = await connection.execute(
        'SELECT COUNT(*) as bomCount FROM boms WHERE product_id = ?',
        [id]
      );
      const bomCount = bomResults[0].bomCount;
      
      if (bomCount > 0) {
        logger.warn(`Product deletion blocked: Product ID ${id} has ${bomCount} BOM entries`);
        return res.status(400).json({ success: false, message: `Cannot delete product. It has ${bomCount} BOM entries. Delete BOM entries first.` });
      }
    } catch (bomError) {
      logger.info(`BOM check skipped: ${bomError.message}`);
    }
    
    // Check sales order items (skip if table doesn't exist)
    try {
      const [soResults] = await connection.execute(
        'SELECT COUNT(*) as soCount FROM sales_order_items soi INNER JOIN sales_orders so ON soi.sales_order_id = so.id WHERE soi.product_id = ? AND so.status IN (?, ?)',
        [id, 'pending', 'approved']
      );
      const soCount = soResults[0].soCount;
      
      if (soCount > 0) {
        logger.warn(`Product deletion blocked: Product ID ${id} has ${soCount} pending/approved SO items`);
        return res.status(400).json({ success: false, message: `Cannot delete product. It has ${soCount} pending or approved sales order items.` });
      }
    } catch (soError) {
      logger.info(`Sales order check skipped: ${soError.message}`);
    }
    
    // Check work orders (skip if table doesn't exist)
    try {
      const [woResults] = await connection.execute(
        'SELECT COUNT(*) as woCount FROM work_orders WHERE product_id = ? AND status IN (?, ?)',
        [id, 'pending', 'in_progress']
      );
      const woCount = woResults[0].woCount;
      
      if (woCount > 0) {
        logger.warn(`Product deletion blocked: Product ID ${id} has ${woCount} active work orders`);
        return res.status(400).json({ success: false, message: `Cannot delete product. It has ${woCount} pending or in-progress work orders.` });
      }
    } catch (woError) {
      logger.info(`Work order check skipped: ${woError.message}`);
    }
    
    // Delete product
    const productName = product.name;
    await connection.execute('DELETE FROM products WHERE id = ?', [id]);
    
    logger.info(`Product deleted: ${productName} (ID: ${id})`);
    
    res.status(200).json({ success: true, message: 'Product deleted successfully' });
  } catch (error) {
    logger.error(`Error deleting product ID ${req.params.id}:`, error);
    res.status(500).json({ success: false, message: error.message });
  } finally {
    if (connection) {
      await connection.end();
    }
  }
};

// Get low stock products
const getLowStockProducts = async (req, res) => {
  try {
    const [products] = await req.factoryDb.query(
      `SELECT * FROM products WHERE status = 'active' AND stock <= min_stock ORDER BY name ASC`
    );

    logger.info(`Retrieved ${products.length} low stock products`);

    res.status(200).json({ success: true, data: products, count: products.length });
  } catch (error) {
    logger.error('Error getting low stock products:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Export products to Excel
const exportProducts = async (req, res) => {
  try {
    const { status, type } = req.query;

    const conditions = [];
    const params = [];
    if (status) {
      conditions.push('status = ?');
      params.push(status);
    }
    if (type) {
      conditions.push('type = ?');
      params.push(type);
    }
    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [products] = await req.factoryDb.query(`SELECT * FROM products ${where} ORDER BY name ASC`, params);

    const exportData = products.map(product => ({
      SKU: product.sku,
      Name: product.name,
      Category: product.category,
      Type: product.type,
      Size: product.size,
      Color: product.color,
      'Unit Price': product.unit_price,
      'Wholesale Price': product.wholesale_price,
      'Wholesale Min Qty': product.wholesale_min_qty,
      Stock: product.stock,
      'Min Stock': product.min_stock,
      Status: product.status
    }));

    const filename = `products_${Date.now()}.xlsx`;
    exportToExcel(exportData, filename);

    logger.info(`Exported ${products.length} products to Excel`);

    res.download(filename, (err) => {
      if (err) {
        logger.error('Error downloading export file:', err);
        res.status(500).json({ success: false, message: 'Error exporting file' });
      }
    });
  } catch (error) {
    logger.error('Error exporting products:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  getLowStockProducts,
  exportProducts
};