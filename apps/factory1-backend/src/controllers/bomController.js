const { calculateBOMRequirements } = require('../utils/helpers');
const { paginate, paginationMeta } = require('../utils/helpers');
const { QueryTypes } = require('sequelize');
const mysql = require('mysql2/promise');
const logger = require('../config/logger');

// Get all BOM items with pagination and search
const getBOMs = async (req, res) => {
  try {
    const { page = 1, limit = 10, search, product_id, material_id } = req.query;
    const { limit: pageLimit, offset } = paginate(page, limit);
    
    // Build where clause
    const conditions = [];
    const params = [];
    
    if (product_id) {
      conditions.push('b.product_id = ?');
      params.push(product_id);
    }
    
    if (material_id) {
      conditions.push('b.material_id = ?');
      params.push(material_id);
    }
    
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    
    // Get total count
    const countResult = await req.factoryDb.query(
      `SELECT COUNT(*) as total FROM bom b ${whereClause}`,
      { replacements: params, type: QueryTypes.SELECT }
    );
    const total = countResult[0].total;
    
    // Get BOM items with product and material details
    const rows = await req.factoryDb.query(
      `SELECT b.*, p.id as product_id, p.sku as product_sku, p.name as product_name, rm.id as material_id, rm.sku as material_sku, rm.name as material_name, rm.unit as material_unit FROM bom b LEFT JOIN products p ON b.product_id = p.id LEFT JOIN raw_materials rm ON b.material_id = rm.id ${whereClause} ORDER BY b.id DESC LIMIT ${parseInt(pageLimit)} OFFSET ${parseInt(offset)}`,
      { replacements: params, type: QueryTypes.SELECT }
    );
    
    // Format rows with nested objects
    const formattedRows = rows.map(row => ({
      id: row.id,
      product_id: row.product_id,
      material_id: row.material_id,
      quantity: row.quantity,
      product: {
        id: row.product_id,
        sku: row.product_sku,
        name: row.product_name
      },
      material: {
        id: row.material_id,
        sku: row.material_sku,
        name: row.material_name,
        unit: row.material_unit
      }
    }));
    
    logger.info(`Retrieved ${formattedRows.length} BOM items (page ${page})`);
    
    res.status(200).json({
      success: true,
      data: formattedRows,
      meta: paginationMeta(page, limit, total)
    });
  } catch (error) {
    logger.error('Error getting BOM items:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Get BOM by ID
const getBOMById = async (req, res) => {
  try {
    const { id } = req.params;
    
    const bom = await req.factoryDb.query(
      `SELECT b.*, 
              p.id as product_id, p.sku as product_sku, p.name as product_name,
              rm.id as material_id, rm.sku as material_sku, rm.name as material_name, rm.unit as material_unit
       FROM bom b
       LEFT JOIN products p ON b.product_id = p.id
       LEFT JOIN raw_materials rm ON b.material_id = rm.id
       WHERE b.id = ?
       LIMIT 1`,
      { replacements: [id], type: QueryTypes.SELECT }
    );
    
    if (!bom || bom.length === 0) {
      logger.warn(`BOM not found: ID ${id}`);
      return res.status(404).json({
        success: false,
        message: 'BOM not found'
      });
    }
    
    const bomData = bom[0];
    const formattedBOM = {
      id: bomData.id,
      product_id: bomData.product_id,
      material_id: bomData.material_id,
      quantity: bomData.quantity,
      product: {
        id: bomData.product_id,
        sku: bomData.product_sku,
        name: bomData.product_name
      },
      material: {
        id: bomData.material_id,
        sku: bomData.material_sku,
        name: bomData.material_name,
        unit: bomData.material_unit
      }
    };
    
    logger.info(`Retrieved BOM: Product ${bomData.product_id} - Material ${bomData.material_id} (ID: ${id})`);
    
    res.status(200).json({
      success: true,
      data: formattedBOM
    });
  } catch (error) {
    logger.error(`Error getting BOM ID ${req.params.id}:`, error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Create new BOM - Using mysql2 to avoid Sequelize parameter binding issues
const createBOM = async (req, res) => {
  let connection;
  
  try {
    const { product_id, bom_items, materials, items } = req.body;
    
    // Support multiple parameter names
    const materialsList = bom_items || materials || items;
    
    if (!product_id || !materialsList || !Array.isArray(materialsList) || materialsList.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'product_id dan bom_items (array) harus diisi'
      });
    }
    
    // Create MySQL connection
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_FACTORY_NAME || 'factory1_inventory',
      port: process.env.DB_PORT || 3306
    });
    
    await connection.beginTransaction();
    
    try {
      // Validate product exists
      const [products] = await connection.execute(
        'SELECT * FROM products WHERE id = ? LIMIT 1',
        [product_id]
      );
      
      if (!products || products.length === 0) {
        await connection.rollback();
        return res.status(404).json({
          success: false,
          message: 'Product tidak ditemukan'
        });
      }
      
      const createdBOMs = [];
      const errors = [];
      
      for (const material of materialsList) {
        const { material_id: mat_id, quantity: mat_quantity } = material;
        
        // Check for duplicate
        const [existingBOM] = await connection.execute(
          'SELECT * FROM bom WHERE product_id = ? AND material_id = ? LIMIT 1',
          [product_id, mat_id]
        );
        
        if (existingBOM && existingBOM.length > 0) {
          const [matData] = await connection.execute(
            'SELECT name, sku FROM raw_materials WHERE id = ? LIMIT 1',
            [mat_id]
          );
          const mat = matData && matData.length > 0 ? matData[0] : null;
          errors.push(`Material ${mat?.name || mat_id} sudah ada dalam BOM produk ini`);
          continue;
        }
        
        // Create BOM entry
        await connection.execute(
          'INSERT INTO bom (product_id, material_id, quantity, created_at, updated_at) VALUES (?, ?, ?, NOW(), NOW())',
          [product_id, mat_id, mat_quantity]
        );
        
        // Get the created BOM with details
        const [newBOM] = await connection.execute(
          `SELECT b.*, 
                  p.id as product_id, p.sku as product_sku, p.name as product_name,
                  rm.id as material_id, rm.sku as material_sku, rm.name as material_name, rm.unit as material_unit
           FROM bom b
           LEFT JOIN products p ON b.product_id = p.id
           LEFT JOIN raw_materials rm ON b.material_id = rm.id
           WHERE b.product_id = ? AND b.material_id = ?
           LIMIT 1`,
          [product_id, mat_id]
        );
        
        if (newBOM && newBOM.length > 0) {
          const bomData = newBOM[0];
          createdBOMs.push({
            id: bomData.id,
            product_id: bomData.product_id,
            material_id: bomData.material_id,
            quantity: bomData.quantity,
            product: {
              id: bomData.product_id,
              sku: bomData.product_sku,
              name: bomData.product_name
            },
            material: {
              id: bomData.material_id,
              sku: bomData.material_sku,
              name: bomData.material_name,
              unit: bomData.material_unit
            }
          });
          logger.info(`BOM created: Product ${product_id} - Material ${mat_id}`);
        }
      }
      
      // If all failed, rollback
      if (createdBOMs.length === 0) {
        await connection.rollback();
        return res.status(400).json({
          success: false,
          message: 'Gagal membuat BOM',
          errors
        });
      }
      
      // Commit transaction
      await connection.commit();
      
      const responseMessage = errors.length > 0 
        ? `${createdBOMs.length} BOM berhasil dibuat, ${errors.length} gagal (duplikat)`
        : `${createdBOMs.length} BOM berhasil dibuat`;
      
      return res.status(201).json({
        success: true,
        message: responseMessage,
        data: createdBOMs,
        errors: errors.length > 0 ? errors : undefined
      });
      
    } catch (error) {
      await connection.rollback();
      throw error;
    }
    
  } catch (error) {
    logger.error('Error creating BOM:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal membuat BOM',
      error: error.message
    });
  } finally {
    if (connection) {
      await connection.end();
    }
  }
};

// OLD SEQUELIZE VERSION BELOW - KEEPING FOR REFERENCE
const createBOM_OLD_SEQUELIZE = async (req, res) => {
  const t = await req.factoryDb.transaction();
  
  try {
    const { product_id, material_id, materials, items, quantity } = req.body;
    
    // Support both 'materials' and 'items' as parameter name
    const materialsList = materials || items;
    
    // Validate product exists
    const product = await req.factoryDb.query(
      'SELECT * FROM products WHERE id = ? LIMIT 1',
      { replacements: [product_id], type: QueryTypes.SELECT, transaction: t }
    );
    
    if (!product || product.length === 0) {
      await t.rollback();
      return res.status(404).json({
        success: false,
        message: 'Product tidak ditemukan atau tidak dapat diakses'
      });
    }
    
    // Check if batch creation (multiple materials) or single BOM
    if (materialsList && Array.isArray(materialsList) && materialsList.length > 0) {
      // BATCH CREATION MODE - Create multiple BOM entries for one product
      logger.info(`Batch BOM creation for Product ${product_id} with ${materialsList.length} materials`);
      
      const createdBOMs = [];
      const errors = [];
      
      for (const material of materialsList) {
        const { material_id: mat_id, quantity: mat_quantity } = material;
        
        // Check for duplicate
        const existingBOM = await req.factoryDb.query(
          'SELECT * FROM bom WHERE product_id = ? AND material_id = ? LIMIT 1',
          { replacements: [product_id, mat_id], type: QueryTypes.SELECT, transaction: t }
        );
        
        if (existingBOM && existingBOM.length > 0) {
          const mat = await req.factoryDb.query(
            'SELECT name, sku FROM raw_materials WHERE id = ? LIMIT 1',
            { replacements: [mat_id], type: QueryTypes.SELECT, transaction: t }
          );
          const matData = mat && mat.length > 0 ? mat[0] : null;
          errors.push(`Material ${matData?.name || mat_id} (${matData?.sku || ''}) sudah ada dalam BOM produk ini`);
          continue;
        }
        
        // Create BOM entry
        await req.factoryDb.query(
          'INSERT INTO bom (product_id, material_id, quantity, created_at, updated_at) VALUES (?, ?, ?, NOW(), NOW())',
          { replacements: [product_id, mat_id, mat_quantity], type: QueryTypes.INSERT, transaction: t }
        );
        
        // Get the created BOM with details
        const newBOM = await req.factoryDb.query(
          `SELECT b.*, 
                  p.id as product_id, p.sku as product_sku, p.name as product_name,
                  rm.id as material_id, rm.sku as material_sku, rm.name as material_name, rm.unit as material_unit
           FROM bom b
           LEFT JOIN products p ON b.product_id = p.id
           LEFT JOIN raw_materials rm ON b.material_id = rm.id
           WHERE b.product_id = ? AND b.material_id = ?
           LIMIT 1`,
          { replacements: [product_id, mat_id], type: QueryTypes.SELECT, transaction: t }
        );
        
        const newBOMData = newBOM && newBOM.length > 0 ? newBOM[0] : null;
        if (newBOMData) {
          createdBOMs.push({
            id: newBOMData.id,
            product_id: newBOMData.product_id,
            material_id: newBOMData.material_id,
            quantity: newBOMData.quantity,
            product: {
              id: newBOMData.product_id,
              sku: newBOMData.product_sku,
              name: newBOMData.product_name
            },
            material: {
              id: newBOMData.material_id,
              sku: newBOMData.material_sku,
              name: newBOMData.material_name,
              unit: newBOMData.material_unit
            }
          });
          logger.info(`BOM created: Product ${product_id} - Material ${mat_id}`);
        }
      }
      
      // If all failed, rollback
      if (createdBOMs.length === 0) {
        await t.rollback();
        return res.status(400).json({
          success: false,
          message: 'Gagal membuat BOM',
          errors
        });
      }
      
      // If some succeeded, commit
      await t.commit();
      
      const responseMessage = errors.length > 0 
        ? `${createdBOMs.length} BOM berhasil dibuat, ${errors.length} gagal (duplikat)`
        : `${createdBOMs.length} BOM berhasil dibuat`;
      
      return res.status(201).json({
        success: true,
        message: responseMessage,
        data: createdBOMs,
        errors: errors.length > 0 ? errors : undefined
      });
      
    } else {
      // SINGLE BOM MODE - Original behavior for edit/single creation
      logger.info(`Single BOM creation for Product ${product_id} - Material ${material_id}`);
      
      // Check for duplicate BOM entry
      const existingBOM = await req.factoryDb.query(
        'SELECT * FROM bom WHERE product_id = ? AND material_id = ? LIMIT 1',
        { replacements: [product_id, material_id], type: QueryTypes.SELECT, transaction: t }
      );
      
      if (existingBOM && existingBOM.length > 0) {
        await t.rollback();
        logger.warn(`BOM creation failed: Duplicate entry for Product ${product_id} - Material ${material_id}`);
        return res.status(400).json({
          success: false,
          message: 'BOM entry already exists for this product-material combination'
        });
      }
      
      // Create BOM entry
      await req.factoryDb.query(
        'INSERT INTO bom (product_id, material_id, quantity, created_at, updated_at) VALUES (?, ?, ?, NOW(), NOW())',
        { replacements: [product_id, material_id, quantity], type: QueryTypes.INSERT, transaction: t }
      );
      
      // Get the created BOM with associations
      const newBOM = await req.factoryDb.query(
        `SELECT b.*, 
                p.id as product_id, p.sku as product_sku, p.name as product_name,
                rm.id as material_id, rm.sku as material_sku, rm.name as material_name, rm.unit as material_unit
         FROM bom b
         LEFT JOIN products p ON b.product_id = p.id
         LEFT JOIN raw_materials rm ON b.material_id = rm.id
         WHERE b.product_id = ? AND b.material_id = ?
         LIMIT 1`,
        { replacements: [product_id, material_id], type: QueryTypes.SELECT, transaction: t }
      );
      
      await t.commit();
      logger.info(`New BOM created: Product ${product_id} - Material ${material_id}`);
      
      const newBOMData = newBOM && newBOM.length > 0 ? newBOM[0] : null;
      
      return res.status(201).json({
        success: true,
        message: 'BOM created successfully',
        data: {
          id: newBOMData.id,
          product_id: newBOMData.product_id,
          material_id: newBOMData.material_id,
          quantity: newBOMData.quantity,
          product: {
            id: newBOMData.product_id,
            sku: newBOMData.product_sku,
            name: newBOMData.product_name
          },
          material: {
            id: newBOMData.material_id,
            sku: newBOMData.material_sku,
            name: newBOMData.material_name,
            unit: newBOMData.material_unit
          }
        }
      });
    }
  } catch (error) {
    await t.rollback();
    logger.error('Error creating BOM:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Update BOM
const updateBOM = async (req, res) => {
  try {
    const { id } = req.params;
    const { product_id, material_id, quantity } = req.body;
    
    const bom = await req.factoryDb.query(
      'SELECT * FROM bom WHERE id = ? LIMIT 1',
      { replacements: [id], type: QueryTypes.SELECT }
    );
    
    if (!bom || bom.length === 0) {
      logger.warn(`BOM update failed: BOM ID ${id} not found`);
      return res.status(404).json({
        success: false,
        message: 'BOM not found'
      });
    }
    
    const bomData = bom[0];
    
    // Check for duplicate if product_id or material_id is being changed
    if ((product_id && product_id !== bomData.product_id) || (material_id && material_id !== bomData.material_id)) {
      const existingBOM = await req.factoryDb.query(
        'SELECT * FROM bom WHERE product_id = ? AND material_id = ? AND id != ? LIMIT 1',
        { replacements: [product_id || bomData.product_id, material_id || bomData.material_id, id], type: QueryTypes.SELECT }
      );
      
      if (existingBOM && existingBOM.length > 0) {
        logger.warn(`BOM update failed: Duplicate entry for Product ${product_id || bomData.product_id} - Material ${material_id || bomData.material_id}`);
        return res.status(400).json({
          success: false,
          message: 'BOM entry already exists for this product-material combination'
        });
      }
    }
    
    // Update BOM
    await req.factoryDb.query(
      'UPDATE bom SET product_id = ?, material_id = ?, quantity = ?, updated_at = NOW() WHERE id = ?',
      { replacements: [product_id || bomData.product_id, material_id || bomData.material_id, quantity || bomData.quantity, id], type: QueryTypes.UPDATE }
    );
    
    // Get the updated BOM with associations
    const updatedBOM = await req.factoryDb.query(
      `SELECT b.*, 
              p.id as product_id, p.sku as product_sku, p.name as product_name,
              rm.id as material_id, rm.sku as material_sku, rm.name as material_name, rm.unit as material_unit
       FROM bom b
       LEFT JOIN products p ON b.product_id = p.id
       LEFT JOIN raw_materials rm ON b.material_id = rm.id
       WHERE b.id = ?
       LIMIT 1`,
      { replacements: [id], type: QueryTypes.SELECT }
    );
    
    const updatedBOMData = updatedBOM && updatedBOM.length > 0 ? updatedBOM[0] : null;
    
    logger.info(`BOM updated: Product ${updatedBOMData.product_id} - Material ${updatedBOMData.material_id} (ID: ${id})`);
    
    res.status(200).json({
      success: true,
      message: 'BOM updated successfully',
      data: {
        id: updatedBOMData.id,
        product_id: updatedBOMData.product_id,
        material_id: updatedBOMData.material_id,
        quantity: updatedBOMData.quantity,
        product: {
          id: updatedBOMData.product_id,
          sku: updatedBOMData.product_sku,
          name: updatedBOMData.product_name
        },
        material: {
          id: updatedBOMData.material_id,
          sku: updatedBOMData.material_sku,
          name: updatedBOMData.material_name,
          unit: updatedBOMData.material_unit
        }
      }
    });
  } catch (error) {
    logger.error(`Error updating BOM ID ${req.params.id}:`, error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Delete BOM
const deleteBOM = async (req, res) => {
  try {
    const { id } = req.params;
    
    const bom = await req.factoryDb.query(
      'SELECT * FROM bom WHERE id = ? LIMIT 1',
      { replacements: [id], type: QueryTypes.SELECT }
    );
    
    if (!bom || bom.length === 0) {
      logger.warn(`BOM deletion failed: BOM ID ${id} not found`);
      return res.status(404).json({
        success: false,
        message: 'BOM not found'
      });
    }
    
    const bomData = bom[0];
    const productId = bomData.product_id;
    const materialId = bomData.material_id;
    
    await req.factoryDb.query('DELETE FROM bom WHERE id = ?', { replacements: [id], type: QueryTypes.DELETE });
    
    logger.info(`BOM deleted: Product ${productId} - Material ${materialId} (ID: ${id})`);
    
    res.status(200).json({
      success: true,
      message: 'BOM deleted successfully'
    });
  } catch (error) {
    logger.error(`Error deleting BOM ID ${req.params.id}:`, error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Get BOM by product ID
const getBOMByProductId = async (req, res) => {
  try {
    const { productId } = req.params;
    
    const bomItems = await req.factoryDb.query(
      `SELECT b.*, 
              p.id as product_id, p.sku as product_sku, p.name as product_name,
              rm.id as material_id, rm.sku as material_sku, rm.name as material_name, rm.unit as material_unit, rm.stock as material_stock
       FROM bom b
       LEFT JOIN products p ON b.product_id = p.id
       LEFT JOIN raw_materials rm ON b.material_id = rm.id
       WHERE b.product_id = ?
       ORDER BY b.material_id ASC`,
      { 
        replacements: [productId],
        type: QueryTypes.SELECT 
      }
    );
    
    const formattedItems = bomItems.map(item => ({
      id: item.id,
      product_id: item.product_id,
      material_id: item.material_id,
      quantity: item.quantity,
      product: {
        id: item.product_id,
        sku: item.product_sku,
        name: item.product_name
      },
      material: {
        id: item.material_id,
        sku: item.material_sku,
        name: item.material_name,
        unit: item.material_unit,
        stock: item.material_stock
      }
    }));
    
    logger.info(`Retrieved ${formattedItems.length} BOM items for Product ${productId}`);
    
    res.status(200).json({
      success: true,
      data: formattedItems
    });
  } catch (error) {
    logger.error(`Error getting BOM for Product ${req.params.productId}:`, error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Calculate material requirements for production
const calculateRequirements = async (req, res) => {
  try {
    const { productId } = req.params;
    const { quantity = 1 } = req.query;
    
    // Get product
    const product = await req.factoryDb.query(
      'SELECT * FROM products WHERE id = ? LIMIT 1',
      { replacements: [productId], type: QueryTypes.SELECT }
    );
    
    if (!product || product.length === 0) {
      logger.warn(`Calculate requirements failed: Product ID ${productId} not found or no access`);
      return res.status(404).json({
        success: false,
        message: 'Product tidak ditemukan atau tidak dapat diakses'
      });
    }
    
    const productData = product[0];
    
    // Calculate requirements using helper function
    const requirements = await calculateBOMRequirements(req.factoryDb, productId, parseInt(quantity));
    
    logger.info(`Calculated material requirements for Product ${productId}, quantity: ${quantity}`);
    
    res.status(200).json({
      success: true,
      data: {
        product: {
          id: productData.id,
          name: productData.name,
          sku: product.sku
        },
        quantity: parseInt(quantity),
        requirements
      }
    });
  } catch (error) {
    logger.error(`Error calculating requirements for Product ${req.params.productId}:`, error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = {
  getBOMs,
  getBOMById,
  createBOM,
  updateBOM,
  deleteBOM,
  getBOMByProductId,
  calculateRequirements
};