const { QueryTypes, Sequelize } = require('sequelize');
const logger = require('../config/logger');
const { paginate, paginationMeta } = require('../utils/helpers');

// Helper: get other factory database
const getOtherFactoryDb = (currentFactoryId) => {
  const otherFactoryId = currentFactoryId === 1 ? 2 : 1;
  const dbName = `factory${otherFactoryId}_inventory`;
  
  const config = {
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 3306,
    dialect: 'mysql',
    logging: false,
    pool: { max: 5, min: 0, acquire: 30000, idle: 10000 }
  };
  
  return new Sequelize(dbName, process.env.DB_USER, process.env.DB_PASSWORD, config);
};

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

  // Support both 'type' (from API) and 'product_type' (internal)
  if (filters.type || filters.product_type) {
    conditions.push('product_type = ?');
    params.push(filters.type || filters.product_type);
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
    const { page = 1, limit = 10, search, status, type, sourceFactory } = req.query;
    const { limit: pageLimit, offset } = paginate(page, limit);
    
    // Determine which database to query
    let targetDb = req.factoryDb;
    if (sourceFactory) {
      // Query from specific factory by factory ID
      const factoryId = parseInt(sourceFactory);
      const dbName = `factory${factoryId}_inventory`;
      
      const config = {
        host: process.env.DB_HOST || 'localhost',
        port: process.env.DB_PORT || 3306,
        dialect: 'mysql',
        logging: false,
        pool: { max: 5, min: 0, acquire: 30000, idle: 10000 }
      };
      
      targetDb = new Sequelize(dbName, process.env.DB_USER, process.env.DB_PASSWORD, config);
      logger.info(`Querying products from factory ${sourceFactory} (${dbName})`);
    }
    
    const { where, params: whereParams } = buildWhereSql({ search, status, type });

    const countResult = await targetDb.query(
      `SELECT COUNT(*) as total FROM products ${where}`,
      { replacements: whereParams, type: QueryTypes.SELECT }
    );
    const total = countResult[0].total;

    const products = await targetDb.query(
      `SELECT * FROM products ${where} ORDER BY name ASC LIMIT ${parseInt(pageLimit)} OFFSET ${parseInt(offset)}`,
      { replacements: whereParams, type: QueryTypes.SELECT }
    );
    
    // Close connection if we created a new one for cross-factory query
    if (sourceFactory && targetDb !== req.factoryDb) {
      await targetDb.close();
    }
    
    logger.info(`Retrieved ${products.length} products from factory ${sourceFactory || 'current'} (page ${page})`);
    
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
  try {
    const { id } = req.params;

    // Product
    const products = await req.factoryDb.query(
      `SELECT * FROM products WHERE id = ? LIMIT 1`, 
      { replacements: [id], type: QueryTypes.SELECT }
    );
    const product = products[0];

    if (!product) {
      logger.warn(`Product not found: ID ${id}`);
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    // BOM items for product (join material)
    const bomItems = await req.factoryDb.query(
      `SELECT b.id, b.product_id, b.material_id, b.quantity, m.id as material_id, m.name as material_name, m.sku as material_sku, m.unit as material_unit, m.stock as material_stock
       FROM boms b
       LEFT JOIN materials m ON b.material_id = m.id
       WHERE b.product_id = ?`,
      { replacements: [id], type: QueryTypes.SELECT }
    );

    product.bomItems = bomItems;

    logger.info(`Retrieved product: ${product.name} (ID: ${id})`);

    res.status(200).json({ success: true, data: product });
  } catch (error) {
    logger.error(`Error getting product ID ${req.params.id}:`, error);
    res.status(500).json({ success: false, message: error.message });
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

    // Validate and set default product_type
    if (!req.body.product_type) {
      req.body.product_type = 'finished'; // Default untuk Factory 2
    }
    
    // Validate product_type is valid enum
    const validProductTypes = ['finished', 'semi_finished', 'sendal', 'boot'];
    if (req.body.product_type && !validProductTypes.includes(req.body.product_type)) {
      return res.status(400).json({ 
        success: false, 
        message: `Invalid product_type. Must be one of: ${validProductTypes.join(', ')}` 
      });
    }
    
    // Insert product
    const insertFields = ['sku', 'name', 'category', 'product_type', 'size', 'color', 'unit_price', 'stock', 'min_stock', 'status'];
    const values = insertFields.map(f => {
      // Default stock to 0 if not provided
      if (f === 'stock' && req.body[f] === undefined) {
        return 0;
      }
      return req.body[f] === undefined ? null : req.body[f];
    });
    const placeholders = insertFields.map(() => '?').join(', ');

    const result = await req.factoryDb.query(
      `INSERT INTO products (${insertFields.join(', ')}) VALUES (${placeholders})`,
      { replacements: values, type: QueryTypes.INSERT }
    );

    const products = await req.factoryDb.query(
      `SELECT * FROM products WHERE id = ? LIMIT 1`, 
      { replacements: [result[0]], type: QueryTypes.SELECT }
    );
    const product = products[0];

    logger.info(`New product created: ${name} (SKU: ${sku}, ID: ${product.id})`);

    res.status(201).json({ success: true, message: 'Product created successfully', data: product });
  } catch (error) {
    logger.error('Error creating product:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Update product
const updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const { sku } = req.body;

    logger.info(`=== UPDATE PRODUCT REQUEST ===`);
    logger.info(`Product ID: ${id}`);

    const products = await req.factoryDb.query(
      `SELECT * FROM products WHERE id = ? LIMIT 1`, 
      { replacements: [id], type: QueryTypes.SELECT }
    );
    const product = products[0];
    if (!product) {
      logger.warn(`Product update failed: Product ID ${id} not found`);
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    // Check SKU uniqueness if SKU is changed
    if (sku && sku !== product.sku) {
      const existingSKU = await req.factoryDb.query(
        `SELECT id FROM products WHERE sku = ? LIMIT 1`, 
        { replacements: [sku], type: QueryTypes.SELECT }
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
    
    // Validate product_type if provided
    if (req.body.product_type) {
      const validProductTypes = ['finished', 'semi_finished', 'sendal', 'boot'];
      if (!validProductTypes.includes(req.body.product_type)) {
        return res.status(400).json({ 
          success: false, 
          message: `Invalid product_type. Must be one of: ${validProductTypes.join(', ')}` 
        });
      }
    }

    // Build update SQL
    const allowedFields = { ...req.body };
    delete allowedFields.stock;

    const setParts = [];
    const params = [];
    Object.keys(allowedFields).forEach((k) => {
      setParts.push(`${k} = ?`);
      params.push(allowedFields[k]);
    });

    if (setParts.length > 0) {
      params.push(id);
      await req.factoryDb.query(
        `UPDATE products SET ${setParts.join(', ')} WHERE id = ?`, 
        { replacements: params, type: QueryTypes.UPDATE }
      );
    }

    const updatedProducts = await req.factoryDb.query(
      `SELECT * FROM products WHERE id = ? LIMIT 1`, 
      { replacements: [id], type: QueryTypes.SELECT }
    );
    const updatedProduct = updatedProducts[0];

    logger.info(`Product updated: ${updatedProduct.name} (ID: ${id})`);

    res.status(200).json({ success: true, message: 'Product updated successfully', data: updatedProduct });
  } catch (error) {
    logger.error(`Error updating product ID ${req.params.id}:`, error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Delete product
const deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;

    const products = await req.factoryDb.query(`SELECT * FROM products WHERE id = ? LIMIT 1`, { replacements: [id], type: QueryTypes.SELECT });
    if (!products || products.length === 0) {
      logger.warn(`Product deletion failed: Product ID ${id} not found`);
      return res.status(404).json({ success: false, message: 'Product not found' });
    }
    const product = products[0];

    // Check BOM entries (skip if table doesn't exist)
    try {
      const bomResults = await req.factoryDb.query(`SELECT COUNT(*) as bomCount FROM boms WHERE product_id = ?`, { replacements: [id], type: QueryTypes.SELECT });
      const bomCount = bomResults[0]?.bomCount || 0;
      if (bomCount > 0) {
        logger.warn(`Product deletion blocked: Product ID ${id} has ${bomCount} BOM entries`);
        return res.status(400).json({ success: false, message: `Cannot delete product. It has ${bomCount} BOM entries. Delete BOM entries first.` });
      }
    } catch (bomError) {
      if (bomError.parent?.code !== 'ER_NO_SUCH_TABLE') {
        throw bomError; // Re-throw if not a "table doesn't exist" error
      }
      // Table doesn't exist, skip BOM check
    }

    // Check sales order items (pending/approved)
    try {
      const soResults = await req.factoryDb.query(
        `SELECT COUNT(*) as soCount FROM sales_order_items soi JOIN sales_orders so ON soi.sales_order_id = so.id WHERE soi.product_id = ? AND so.status IN ('pending','approved')`,
        { replacements: [id], type: QueryTypes.SELECT }
      );
      const soCount = soResults[0]?.soCount || 0;
      if (soCount > 0) {
        logger.warn(`Product deletion blocked: Product ID ${id} has ${soCount} pending/approved SO items`);
        return res.status(400).json({ success: false, message: `Cannot delete product. It has ${soCount} pending or approved sales order items.` });
      }
    } catch (soError) {
      if (soError.parent?.code !== 'ER_NO_SUCH_TABLE') {
        throw soError;
      }
    }

    // Check work orders
    try {
      const woResults = await req.factoryDb.query(
        `SELECT COUNT(*) as woCount FROM work_orders WHERE product_id = ? AND status IN ('pending','in_progress')`,
        { replacements: [id], type: QueryTypes.SELECT }
      );
      const woCount = woResults[0]?.woCount || 0;
      if (woCount > 0) {
        logger.warn(`Product deletion blocked: Product ID ${id} has ${woCount} active work orders`);
        return res.status(400).json({ success: false, message: `Cannot delete product. It has ${woCount} pending or in-progress work orders.` });
      }
    } catch (woError) {
      if (woError.parent?.code !== 'ER_NO_SUCH_TABLE') {
        throw woError;
      }
    }

    // Delete product
    await req.factoryDb.query(`DELETE FROM products WHERE id = ?`, { replacements: [id], type: QueryTypes.DELETE });

    logger.info(`Product deleted: ${product.name} (ID: ${id})`);

    res.status(200).json({ success: true, message: 'Product deleted successfully' });
  } catch (error) {
    logger.error(`Error deleting product ID ${req.params.id}:`, error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get low stock products
const getLowStockProducts = async (req, res) => {
  try {
    const products = await req.factoryDb.query(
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

    const products = await req.factoryDb.query(`SELECT * FROM products ${where} ORDER BY name ASC`, params);

    const exportData = products.map(product => ({
      SKU: product.sku,
      Name: product.name,
      Category: product.category,
      Type: product.type,
      Size: product.size,
      Color: product.color,
      'Unit Price': product.unit_price,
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