// Controller for managing inter-factory inventory
// Handles boots and uppers received from Factory 1

const { QueryTypes } = require('sequelize');

/**
 * Receive transfer from Factory 1
 * Creates inter_factory_inventory record and auto-create product for boots
 */
const receiveTransfer = async (req, res) => {
  try {
    const {
      transfer_id,
      product_type, // 'boot' only (uppers come via PO)
      sku,
      description,
      quantity,
      unit = 'pcs'
    } = req.body;

    // Validate input
    if (!product_type || !sku || !quantity) {
      return res.status(400).json({
        success: false,
        message: 'product_type, sku, and quantity are required'
      });
    }

    // Only accept boots from Factory 1
    if (product_type !== 'boot') {
      return res.status(400).json({
        success: false,
        message: 'Only boots can be received from Factory 1. Uppers should be ordered via Purchase Orders.'
      });
    }

    // Insert into inter_factory_inventory for tracking
    const [result] = await req.factoryDb.query(
      `INSERT INTO inter_factory_inventory 
       (transfer_id, product_type, sku, description, quantity, unit, status, received_date)
       VALUES (?, ?, ?, ?, ?, ?, 'received', NOW())`,
      {
        replacements: [transfer_id || null, product_type, sku, description || null, quantity, unit],
        type: QueryTypes.INSERT
      }
    );

    const inventoryId = result;

    // BOOTS: Auto-add to products table (finished goods)
    const [existing] = await req.factoryDb.query(
      `SELECT id FROM products WHERE sku = ?`,
      { replacements: [sku], type: QueryTypes.SELECT }
    );

    if (existing) {
      // Update existing product quantity
      await req.factoryDb.query(
        `UPDATE products 
         SET stock = stock + ?,
             source_type = 'inter_factory_transfer',
             source_id = ?,
             source_factory = 'factory1'
         WHERE sku = ?`,
        {
          replacements: [quantity, inventoryId, sku],
          type: QueryTypes.UPDATE
        }
      );
    } else {
      // Create new product
      await req.factoryDb.query(
        `INSERT INTO products 
         (sku, name, stock, source_type, source_id, source_factory, created_at)
         VALUES (?, ?, ?, 'inter_factory_transfer', ?, 'factory1', NOW())`,
        {
          replacements: [sku, description || `Boot ${sku}`, quantity, inventoryId],
          type: QueryTypes.INSERT
        }
      );
    }
    
    return res.json({
      success: true,
      message: 'Boot received from Factory 1 and added to finished goods (products)',
      data: {
        inventory_id: inventoryId,
        destination: 'products',
        product_type,
        sku,
        quantity
      }
    });

  } catch (error) {
    console.error('Error receiving transfer:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to receive transfer',
      error: error.message
    });
  }
};

/**
 * Get all inter-factory inventory
 * Optional filters: product_type, status
 */
const getInventory = async (req, res) => {
  try {
    const { product_type, status } = req.query;

    let whereClause = '1=1';
    const replacements = [];

    if (product_type) {
      whereClause += ' AND product_type = ?';
      replacements.push(product_type);
    }

    if (status) {
      whereClause += ' AND status = ?';
      replacements.push(status);
    }

    const inventory = await req.factoryDb.query(
      `SELECT 
         id,
         transfer_id,
         product_type,
         sku,
         description,
         quantity,
         reserved_qty,
         available_qty,
         unit,
         status,
         source_factory,
         received_date,
         created_at
       FROM inter_factory_inventory
       WHERE ${whereClause}
       ORDER BY created_at DESC`,
      {
        replacements,
        type: QueryTypes.SELECT
      }
    );

    res.json({
      success: true,
      count: inventory.length,
      data: inventory
    });

  } catch (error) {
    console.error('Error getting inventory:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get inventory',
      error: error.message
    });
  }
};

/**
 * Reserve upper for assembly order
 */
const reserveForAssembly = async (req, res) => {
  try {
    const { id } = req.params;
    const { quantity } = req.body;

    if (!quantity || quantity <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Valid quantity is required'
      });
    }

    // Check if upper exists and has enough available quantity
    const [upper] = await req.factoryDb.query(
      `SELECT id, sku, available_qty, product_type 
       FROM inter_factory_inventory 
       WHERE id = ?`,
      {
        replacements: [id],
        type: QueryTypes.SELECT
      }
    );

    if (!upper) {
      return res.status(404).json({
        success: false,
        message: 'Upper not found'
      });
    }

    if (upper.product_type !== 'upper') {
      return res.status(400).json({
        success: false,
        message: 'Can only reserve uppers for assembly'
      });
    }

    if (upper.available_qty < quantity) {
      return res.status(400).json({
        success: false,
        message: `Insufficient available quantity. Available: ${upper.available_qty}, requested: ${quantity}`
      });
    }

    // Reserve the quantity
    await req.factoryDb.query(
      `UPDATE inter_factory_inventory 
       SET reserved_qty = reserved_qty + ?
       WHERE id = ?`,
      {
        replacements: [quantity, id],
        type: QueryTypes.UPDATE
      }
    );

    res.json({
      success: true,
      message: 'Upper reserved for assembly',
      data: {
        id,
        sku: upper.sku,
        reserved_quantity: quantity
      }
    });

  } catch (error) {
    console.error('Error reserving upper:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to reserve upper',
      error: error.message
    });
  }
};

/**
 * Release reservation (cancel assembly)
 */
const releaseReservation = async (req, res) => {
  try {
    const { id } = req.params;
    const { quantity } = req.body;

    if (!quantity || quantity <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Valid quantity is required'
      });
    }

    // Update reserved_qty
    await req.factoryDb.query(
      `UPDATE inter_factory_inventory 
       SET reserved_qty = GREATEST(0, reserved_qty - ?)
       WHERE id = ?`,
      {
        replacements: [quantity, id],
        type: QueryTypes.UPDATE
      }
    );

    res.json({
      success: true,
      message: 'Reservation released'
    });

  } catch (error) {
    console.error('Error releasing reservation:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to release reservation',
      error: error.message
    });
  }
};

/**
 * Get inventory by ID
 */
const getInventoryById = async (req, res) => {
  try {
    const { id } = req.params;

    const [inventory] = await req.factoryDb.query(
      `SELECT * FROM inter_factory_inventory WHERE id = ?`,
      {
        replacements: [id],
        type: QueryTypes.SELECT
      }
    );

    if (!inventory) {
      return res.status(404).json({
        success: false,
        message: 'Inventory not found'
      });
    }

    res.json({
      success: true,
      data: inventory
    });

  } catch (error) {
    console.error('Error getting inventory:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get inventory',
      error: error.message
    });
  }
};

module.exports = {
  receiveTransfer,
  getInventory,
  reserveForAssembly,
  releaseReservation,
  getInventoryById
};
