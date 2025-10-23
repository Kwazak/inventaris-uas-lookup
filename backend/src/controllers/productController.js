const { QueryTypes } = require('sequelize');
const logger = require('../config/logger');
const { paginate, paginationMeta } = require('../utils/helpers');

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
    const { page = 1, limit = 10, search, status, type } = req.query;
    const { limit: pageLimit, offset } = paginate(page, limit);
    
    const { where, params: whereParams } = buildWhereSql({ search, status, type });

    const countResult = await req.factoryDb.query(
      `SELECT COUNT(*) as total FROM products ${where}`,
      { replacements: whereParams, type: QueryTypes.SELECT }
    );
    const total = countResult[0].total;

    const products = await req.factoryDb.query(
      `SELECT * FROM products ${where} ORDER BY name ASC LIMIT ? OFFSET ?`,
      { replacements: [...whereParams, pageLimit, offset], type: QueryTypes.SELECT }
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
  try {
    const { id } = req.params;

    // Product
    const [[product]] = await req.factoryDb.query(`SELECT * FROM products WHERE id = ? LIMIT 1`, [id]);

    if (!product) {
      logger.warn(`Product not found: ID ${id}`);
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    // BOM items for product (join material)
    const [bomItems] = await req.factoryDb.query(
      `SELECT b.id, b.product_id, b.material_id, b.quantity, m.id as material_id, m.name as material_name, m.sku as material_sku, m.unit as material_unit, m.stock as material_stock
       FROM boms b
       LEFT JOIN materials m ON b.material_id = m.id
       WHERE b.product_id = ?`,
      [id]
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
    const [[existing]] = await req.factoryDb.query(`SELECT id FROM products WHERE sku = ? LIMIT 1`, [sku]);
    if (existing) {
      logger.warn(`Product creation failed: SKU ${sku} already exists in this factory`);
      return res.status(400).json({ success: false, message: 'SKU already exists' });
    }

    // Insert product
    const insertFields = ['sku', 'name', 'category', 'type', 'size', 'color', 'unit_price', 'stock', 'min_stock', 'status'];
    const values = insertFields.map(f => req.body[f] === undefined ? null : req.body[f]);
    const placeholders = insertFields.map(() => '?').join(', ');

    const [result] = await req.factoryDb.query(
      `INSERT INTO products (${insertFields.join(', ')}) VALUES (${placeholders})`,
      values
    );

    const [[product]] = await req.factoryDb.query(`SELECT * FROM products WHERE id = ? LIMIT 1`, [result.insertId]);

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

    const [[product]] = await req.factoryDb.query(`SELECT * FROM products WHERE id = ? LIMIT 1`, [id]);
    if (!product) {
      logger.warn(`Product update failed: Product ID ${id} not found`);
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    // Check SKU uniqueness if SKU is changed
    if (sku && sku !== product.sku) {
      const [[existingSKU]] = await req.factoryDb.query(`SELECT id FROM products WHERE sku = ? LIMIT 1`, [sku]);
      if (existingSKU) {
        logger.warn(`Product update failed: SKU ${sku} already exists in this factory`);
        return res.status(400).json({ success: false, message: 'SKU already exists' });
      }
    }

    // Block direct stock updates
    if (req.body.stock !== undefined) {
      logger.warn(`Product update blocked: Attempted to manually change stock for Product ID ${id}.`);
      return res.status(403).json({ success: false, message: 'Stock cannot be updated directly. Use transactions to modify stock levels.' });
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
      await req.factoryDb.query(`UPDATE products SET ${setParts.join(', ')} WHERE id = ?`, params);
    }

    const [[updatedProduct]] = await req.factoryDb.query(`SELECT * FROM products WHERE id = ? LIMIT 1`, [id]);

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

    const [[product]] = await req.factoryDb.query(`SELECT * FROM products WHERE id = ? LIMIT 1`, [id]);
    if (!product) {
      logger.warn(`Product deletion failed: Product ID ${id} not found`);
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    // Check BOM entries
    const [[{ bomCount }]] = await req.factoryDb.query(`SELECT COUNT(*) as bomCount FROM boms WHERE product_id = ?`, [id]);
    if (bomCount > 0) {
      logger.warn(`Product deletion blocked: Product ID ${id} has ${bomCount} BOM entries`);
      return res.status(400).json({ success: false, message: `Cannot delete product. It has ${bomCount} BOM entries. Delete BOM entries first.` });
    }

    // Check sales order items (pending/approved)
    const [[{ soCount }]] = await req.factoryDb.query(
      `SELECT COUNT(*) as soCount FROM sales_order_items soi JOIN sales_orders so ON soi.sales_order_id = so.id WHERE soi.product_id = ? AND so.status IN ('pending','approved')`,
      [id]
    );
    if (soCount > 0) {
      logger.warn(`Product deletion blocked: Product ID ${id} has ${soCount} pending/approved SO items`);
      return res.status(400).json({ success: false, message: `Cannot delete product. It has ${soCount} pending or approved sales order items.` });
    }

    // Check work orders
    const [[{ woCount }]] = await req.factoryDb.query(
      `SELECT COUNT(*) as woCount FROM work_orders WHERE product_id = ? AND status IN ('pending','in_progress')`,
      [id]
    );
    if (woCount > 0) {
      logger.warn(`Product deletion blocked: Product ID ${id} has ${woCount} active work orders`);
      return res.status(400).json({ success: false, message: `Cannot delete product. It has ${woCount} pending or in-progress work orders.` });
    }

    // Delete product
    await req.factoryDb.query(`DELETE FROM products WHERE id = ?`, [id]);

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