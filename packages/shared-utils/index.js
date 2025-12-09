const { Op } = require('sequelize');
const XLSX = require('xlsx');

/**
 * Generate pagination parameters
 */
const paginate = (page = 1, limit = 10) => {
  const offset = (page - 1) * limit;
  return { limit: parseInt(limit), offset };
};

/**
 * Generate pagination metadata
 */
const paginationMeta = (page, limit, total) => {
  const totalPages = Math.ceil(total / limit);
  return {
    currentPage: parseInt(page),
    totalPages,
    totalItems: total,
    itemsPerPage: parseInt(limit),
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1
  };
};

/**
 * Build search query for Sequelize
 */
const buildSearchQuery = (searchFields, searchTerm) => {
  if (!searchTerm || !searchFields.length) return {};
  
  return {
    [Op.or]: searchFields.map(field => ({
      [field]: {
        [Op.like]: `%${searchTerm}%`
      }
    }))
  };
};

/**
 * Generate order number with prefix
 */
const generateOrderNumber = (prefix) => {
  const date = new Date();
  const year = date.getFullYear().toString().slice(-2);
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const day = date.getDate().toString().padStart(2, '0');
  const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
  
  return `${prefix}${year}${month}${day}${random}`;
};

/**
 * Export data to Excel file
 */
const exportToExcel = (data, filename) => {
  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Data');
  
  // Set column widths
  const cols = [];
  Object.keys(data[0] || {}).forEach(() => {
    cols.push({ wch: 15 });
  });
  worksheet['!cols'] = cols;
  
  // Write file
  XLSX.writeFile(workbook, filename);
  return filename;
};

/**
 * Calculate BOM requirements for production
 */
const calculateBOMRequirements = async (factoryDb, productId, quantity) => {
  const { QueryTypes } = require('sequelize');
  
  // Get BOM for the product with material details
  const bomItems = await factoryDb.query(
    `SELECT b.*, 
            rm.name as material_name, rm.sku as material_sku, rm.unit as material_unit, rm.stock as material_stock
     FROM bom b
     LEFT JOIN raw_materials rm ON b.material_id = rm.id
     WHERE b.product_id = ?`,
    { 
      replacements: [productId],
      type: QueryTypes.SELECT
    }
  );
  
  // Calculate required materials
  const requirements = bomItems.map(item => ({
    material_id: item.material_id,
    material_name: item.material_name,
    material_sku: item.material_sku,
    required_quantity: item.quantity * quantity,
    unit: item.material_unit,
    current_stock: item.material_stock,
    shortage: Math.max(0, (item.quantity * quantity) - item.material_stock)
  }));
  
  return requirements;
};

/**
 * Update stock based on movement
 */
const updateStock = async (factoryDb, itemType, itemId, movementType, quantity, transaction) => {
  const { QueryTypes } = require('sequelize');
  
  if (itemType === 'material') {
    const materials = await factoryDb.query(
      'SELECT * FROM raw_materials WHERE id = ?',
      { replacements: [itemId], type: QueryTypes.SELECT, transaction }
    );
    
    const material = materials[0];
    
    if (!material) {
      throw new Error('Material not found');
    }
    
    let newStock = material.stock;
    if (movementType === 'in') {
      newStock += quantity;
    } else if (movementType === 'out') {
      if (material.stock < quantity) {
        throw new Error('Insufficient stock');
      }
      newStock -= quantity;
    } else if (movementType === 'adjust') {
      newStock = quantity;
    }
    
    await factoryDb.query(
      'UPDATE raw_materials SET stock = ?, updated_at = NOW() WHERE id = ?',
      { replacements: [newStock, itemId], type: QueryTypes.UPDATE, transaction }
    );
    return { ...material, stock: newStock };
  } else if (itemType === 'product') {
    const products = await factoryDb.query(
      'SELECT * FROM products WHERE id = ?',
      { replacements: [itemId], type: QueryTypes.SELECT, transaction }
    );
    
    const product = products[0];
    
    if (!product) {
      throw new Error('Product not found');
    }
    
    let newStock = product.stock;
    if (movementType === 'in') {
      newStock += quantity;
    } else if (movementType === 'out') {
      if (product.stock < quantity) {
        throw new Error('Insufficient stock');
      }
      newStock -= quantity;
    } else if (movementType === 'adjust') {
      newStock = quantity;
    }
    
    await factoryDb.query(
      'UPDATE products SET stock = ?, updated_at = NOW() WHERE id = ?',
      { replacements: [newStock, itemId], type: QueryTypes.UPDATE, transaction }
    );
    return { ...product, stock: newStock };
  }
  
  throw new Error('Invalid item type');
};

/**
 * Log stock movement to stock_logs table
 */
const logStockMovement = async (
  factoryDb,
  itemType,
  itemId,
  movementType,
  quantity,
  referenceType,
  referenceId,
  notes,
  createdBy,
  transaction
) => {
  const { QueryTypes } = require('sequelize');
  
  await factoryDb.query(
    `INSERT INTO stock_logs (item_type, item_id, movement_type, quantity, reference_type, reference_id, notes, created_by, created_at, updated_at) 
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
    { 
      replacements: [itemType, itemId, movementType, quantity, referenceType, referenceId, notes, null],
      type: QueryTypes.INSERT,
      transaction 
    }
  );
};

module.exports = {
  paginate,
  paginationMeta,
  buildSearchQuery,
  generateOrderNumber,
  exportToExcel,
  calculateBOMRequirements,
  updateStock,
  logStockMovement
};
