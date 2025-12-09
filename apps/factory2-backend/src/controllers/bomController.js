const { calculateBOMRequirements } = require('../utils/helpers');
const { paginate, paginationMeta } = require('../utils/helpers');
const { QueryTypes } = require('sequelize');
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
      `SELECT b.*, p.id as product_id, p.sku as product_sku, p.name as product_name, rm.id as material_id, rm.sku as material_sku, rm.name as material_name, rm.unit as material_unit FROM bom b LEFT JOIN products p ON b.product_id = p.id LEFT JOIN raw_materials rm ON b.material_id = rm.id ${whereClause} ORDER BY b.product_id ASC, b.material_id ASC LIMIT ${parseInt(pageLimit)} OFFSET ${parseInt(offset)}`,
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
    
    const boms = await req.factoryDb.query(
      `SELECT b.*, 
              p.id as product_id, p.sku as product_sku, p.name as product_name,
              rm.id as material_id, rm.sku as material_sku, rm.name as material_name, rm.unit as material_unit
       FROM bom b
       LEFT JOIN products p ON b.product_id = p.id
       LEFT JOIN raw_materials rm ON b.material_id = rm.id
       WHERE b.id = ?
       LIMIT 1`,
      {
        replacements: [id],
        type: QueryTypes.SELECT
      }
    );
    
    const bom = boms[0];
    
    if (!bom) {
      logger.warn(`BOM not found: ID ${id}`);
      return res.status(404).json({
        success: false,
        message: 'BOM not found'
      });
    }
    
    const formattedBOM = {
      id: bom.id,
      product_id: bom.product_id,
      material_id: bom.material_id,
      quantity: bom.quantity,
      product: {
        id: bom.product_id,
        sku: bom.product_sku,
        name: bom.product_name
      },
      material: {
        id: bom.material_id,
        sku: bom.material_sku,
        name: bom.material_name,
        unit: bom.material_unit
      }
    };
    
    logger.info(`Retrieved BOM: Product ${bom.product_id} - Material ${bom.material_id} (ID: ${id})`);
    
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

// Create new BOM
const createBOM = async (req, res) => {
  const t = await req.factoryDb.transaction();
  
  try {
    const { product_id, material_id, materials, quantity } = req.body;
    
    // Validate product exists
    const products = await req.factoryDb.query(
      'SELECT * FROM products WHERE id = ?',
      { replacements: [product_id], type: QueryTypes.SELECT, transaction: t }
    );
    
    const product = products[0];
    
    if (!product) {
      await t.rollback();
      return res.status(404).json({
        success: false,
        message: 'Product tidak ditemukan atau tidak dapat diakses'
      });
    }
    
    // Check if batch creation (multiple materials) or single BOM
    if (materials && Array.isArray(materials) && materials.length > 0) {
      // BATCH CREATION MODE - Create multiple BOM entries for one product
      logger.info(`Batch BOM creation for Product ${product_id} with ${materials.length} materials`);
      
      const createdBOMs = [];
      const errors = [];
      
      for (const material of materials) {
        const { material_id: mat_id, quantity: mat_quantity } = material;
        
        // Check for duplicate
        const existingBOMs = await req.factoryDb.query(
          'SELECT * FROM bom WHERE product_id = ? AND material_id = ?',
          { replacements: [product_id, mat_id], type: QueryTypes.SELECT, transaction: t }
        );
        
        const existingBOM = existingBOMs[0];
        
        if (existingBOM) {
          const mats = await req.factoryDb.query(
            'SELECT name, sku FROM raw_materials WHERE id = ?',
            { replacements: [mat_id], type: QueryTypes.SELECT, transaction: t }
          );
          const mat = mats[0];
          errors.push(`Material ${mat?.name || mat_id} (${mat?.sku || ''}) sudah ada dalam BOM produk ini`);
          continue;
        }
        
        // Create BOM entry
        await req.factoryDb.query(
          'INSERT INTO bom (product_id, material_id, quantity, created_at, updated_at) VALUES (?, ?, ?, NOW(), NOW())',
          { replacements: [product_id, mat_id, mat_quantity], transaction: t }
        );
        
        // Get the created BOM with details
        const newBOMs = await req.factoryDb.query(
          `SELECT b.*, 
                  p.id as product_id, p.sku as product_sku, p.name as product_name,
                  rm.id as material_id, rm.sku as material_sku, rm.name as material_name, rm.unit as material_unit
           FROM bom b
           LEFT JOIN products p ON b.product_id = p.id
           LEFT JOIN raw_materials rm ON b.material_id = rm.id
           WHERE b.product_id = ? AND b.material_id = ?`,
          { replacements: [product_id, mat_id], type: QueryTypes.SELECT, transaction: t }
        );
        
        const newBOM = newBOMs[0];
        
        createdBOMs.push({
          id: newBOM.id,
          product_id: newBOM.product_id,
          material_id: newBOM.material_id,
          quantity: newBOM.quantity,
          product: {
            id: newBOM.product_id,
            sku: newBOM.product_sku,
            name: newBOM.product_name
          },
          material: {
            id: newBOM.material_id,
            sku: newBOM.material_sku,
            name: newBOM.material_name,
            unit: newBOM.material_unit
          }
        });
        logger.info(`BOM created: Product ${product_id} - Material ${mat_id}`);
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
      const existingBOMs = await req.factoryDb.query(
        'SELECT * FROM bom WHERE product_id = ? AND material_id = ?',
        { replacements: [product_id, material_id], type: QueryTypes.SELECT, transaction: t }
      );
      
      const existingBOM = existingBOMs[0];
      
      if (existingBOM) {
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
        { replacements: [product_id, material_id, quantity], transaction: t }
      );
      
      // Get the created BOM with associations
      const newBOMs = await req.factoryDb.query(
        `SELECT b.*, 
                p.id as product_id, p.sku as product_sku, p.name as product_name,
                rm.id as material_id, rm.sku as material_sku, rm.name as material_name, rm.unit as material_unit
         FROM bom b
         LEFT JOIN products p ON b.product_id = p.id
         LEFT JOIN raw_materials rm ON b.material_id = rm.id
         WHERE b.product_id = ? AND b.material_id = ?`,
        { replacements: [product_id, material_id], type: QueryTypes.SELECT, transaction: t }
      );
      
      const newBOM = newBOMs[0];
      
      await t.commit();
      logger.info(`New BOM created: Product ${product_id} - Material ${material_id}`);
      
      return res.status(201).json({
        success: true,
        message: 'BOM created successfully',
        data: {
          id: newBOM.id,
          product_id: newBOM.product_id,
          material_id: newBOM.material_id,
          quantity: newBOM.quantity,
          product: {
            id: newBOM.product_id,
            sku: newBOM.product_sku,
            name: newBOM.product_name
          },
          material: {
            id: newBOM.material_id,
            sku: newBOM.material_sku,
            name: newBOM.material_name,
            unit: newBOM.material_unit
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
    
    const boms = await req.factoryDb.query(
      'SELECT * FROM bom WHERE id = ?',
      { 
        replacements: [id], 
        type: QueryTypes.SELECT 
      }
    );
    
    const bom = boms[0];
    
    if (!bom) {
      logger.warn(`BOM update failed: BOM ID ${id} not found`);
      return res.status(404).json({
        success: false,
        message: 'BOM not found'
      });
    }
    
    // Check for duplicate if product_id or material_id is being changed
    if ((product_id && product_id !== bom.product_id) || (material_id && material_id !== bom.material_id)) {
      const existingBOMs = await req.factoryDb.query(
        'SELECT * FROM bom WHERE product_id = ? AND material_id = ? AND id != ?',
        { 
          replacements: [product_id || bom.product_id, material_id || bom.material_id, id],
          type: QueryTypes.SELECT
        }
      );
      
      const existingBOM = existingBOMs[0];
      
      if (existingBOM) {
        logger.warn(`BOM update failed: Duplicate entry for Product ${product_id || bom.product_id} - Material ${material_id || bom.material_id}`);
        return res.status(400).json({
          success: false,
          message: 'BOM entry already exists for this product-material combination'
        });
      }
    }
    
    // Update BOM
    await req.factoryDb.query(
      'UPDATE bom SET product_id = ?, material_id = ?, quantity = ?, updated_at = NOW() WHERE id = ?',
      { 
        replacements: [product_id || bom.product_id, material_id || bom.material_id, quantity || bom.quantity, id],
        type: QueryTypes.UPDATE
      }
    );
    
    // Get the updated BOM with associations
    const updatedBOMs = await req.factoryDb.query(
      `SELECT b.*, 
              p.id as product_id, p.sku as product_sku, p.name as product_name,
              rm.id as material_id, rm.sku as material_sku, rm.name as material_name, rm.unit as material_unit
       FROM bom b
       LEFT JOIN products p ON b.product_id = p.id
       LEFT JOIN raw_materials rm ON b.material_id = rm.id
       WHERE b.id = ?`,
      {
        replacements: [id],
        type: QueryTypes.SELECT
      }
    );
    
    const updatedBOM = updatedBOMs[0];
    
    logger.info(`BOM updated: Product ${updatedBOM.product_id} - Material ${updatedBOM.material_id} (ID: ${id})`);
    
    res.status(200).json({
      success: true,
      message: 'BOM updated successfully',
      data: {
        id: updatedBOM.id,
        product_id: updatedBOM.product_id,
        material_id: updatedBOM.material_id,
        quantity: updatedBOM.quantity,
        product: {
          id: updatedBOM.product_id,
          sku: updatedBOM.product_sku,
          name: updatedBOM.product_name
        },
        material: {
          id: updatedBOM.material_id,
          sku: updatedBOM.material_sku,
          name: updatedBOM.material_name,
          unit: updatedBOM.material_unit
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
    
    const boms = await req.factoryDb.query(
      'SELECT * FROM bom WHERE id = ?',
      {
        replacements: [id],
        type: QueryTypes.SELECT
      }
    );
    
    const bom = boms[0];
    
    if (!bom) {
      logger.warn(`BOM deletion failed: BOM ID ${id} not found`);
      return res.status(404).json({
        success: false,
        message: 'BOM not found'
      });
    }
    
    const productId = bom.product_id;
    const materialId = bom.material_id;
    
    await req.factoryDb.query(
      'DELETE FROM bom WHERE id = ?',
      {
        replacements: [id],
        type: QueryTypes.DELETE
      }
    );
    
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
    const products = await req.factoryDb.query(
      'SELECT * FROM products WHERE id = ?',
      {
        replacements: [productId],
        type: QueryTypes.SELECT
      }
    );
    
    const product = products[0];
    
    if (!product) {
      logger.warn(`Calculate requirements failed: Product ID ${productId} not found or no access`);
      return res.status(404).json({
        success: false,
        message: 'Product tidak ditemukan atau tidak dapat diakses'
      });
    }
    
    // Calculate requirements using helper function
    const requirements = await calculateBOMRequirements(req.factoryDb, productId, parseInt(quantity));
    
    logger.info(`Calculated material requirements for Product ${productId}, quantity: ${quantity}`);
    
    res.status(200).json({
      success: true,
      data: {
        product: {
          id: product.id,
          name: product.name,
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