// Controller for managing assembly orders (sandal assembly)
// Combines upper from F1 + bottom from PO

const { QueryTypes } = require('sequelize');

/**
 * Generate assembly order number
 */
function generateAssemblyOrderNumber() {
  const date = new Date();
  const year = date.getFullYear().toString().slice(-2);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
  return `ASM${year}${month}${day}${random}`;
}

/**
 * Create new assembly order
 */
const createAssemblyOrder = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    console.log('=== CREATE ASSEMBLY ORDER DEBUG ===');
    console.log('Request body:', JSON.stringify(req.body, null, 2));
    
    const {
      final_product_sku,
      final_product_name,
      quantity,
      upper_source_id,  // from inter_factory_inventory
      bottom_source_id, // from raw_materials
      notes
    } = req.body;

    console.log('Extracted values:', {
      final_product_sku,
      final_product_name,
      quantity,
      upper_source_id,
      bottom_source_id,
      notes
    });

    // Validate required fields
    if (!final_product_sku || !quantity || !upper_source_id || !bottom_source_id) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'final_product_sku, quantity, upper_source_id, and bottom_source_id are required'
      });
    }

    // Check if upper material exists in raw_materials 
    // (semi-finished from F1 are stored as raw_materials with category 'Semi-Finished Transfer')
    const [upper] = await req.factoryDb.query(
      `SELECT id, sku, stock as quantity, name
       FROM raw_materials 
       WHERE id = ? AND category = 'Semi-Finished Transfer'`,
      {
        replacements: [upper_source_id],
        type: QueryTypes.SELECT,
        transaction
      }
    );

    if (!upper) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Upper material not found in raw materials (Semi-Finished Transfer)'
      });
    }

    if (upper.quantity < quantity) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Insufficient upper quantity. Available: ${upper.quantity}, needed: ${quantity}`
      });
    }

    // Check if bottom material exists (raw_materials uses 'stock' not 'quantity')
    const [bottom] = await req.factoryDb.query(
      `SELECT id, sku, stock as quantity 
       FROM raw_materials 
       WHERE id = ?`,
      {
        replacements: [bottom_source_id],
        type: QueryTypes.SELECT,
        transaction
      }
    );

    if (!bottom) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Bottom material not found'
      });
    }

    if (bottom.quantity < quantity) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Insufficient bottom quantity. Available: ${bottom.quantity}, needed: ${quantity}`
      });
    }

    // Generate order number
    const order_number = generateAssemblyOrderNumber();

    console.log('=== BEFORE INSERT ===');
    console.log('Replacements array:', [
      order_number,
      final_product_sku,
      final_product_name,
      quantity,
      upper_source_id,
      upper.sku,
      quantity,
      bottom_source_id,
      bottom.sku,
      quantity,
      notes || null,
      req.user?.id || null
    ]);

    // Create assembly order
    const [result] = await req.factoryDb.query(
      `INSERT INTO assembly_orders 
       (order_number, final_product_sku, final_product_name, quantity,
        upper_source_id, upper_sku, upper_qty,
        bottom_source_id, bottom_sku, bottom_qty,
        planned_date, notes, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURDATE(), ?, ?)`,
      {
        replacements: [
          order_number,
          final_product_sku,
          final_product_name,
          quantity,
          upper_source_id,
          upper.sku,
          quantity,
          bottom_source_id,
          bottom.sku,
          quantity,
          notes || null,  // Convert undefined to null
          req.user?.id || null
        ],
        type: QueryTypes.INSERT,
        transaction
      }
    );

    const assemblyOrderId = result;

    // No need to reserve materials anymore since both are from raw_materials
    // Materials will be deducted when assembly starts

    await transaction.commit();

    res.status(201).json({
      success: true,
      message: 'Assembly order created successfully. Materials will be deducted when assembly starts.',
      data: {
        id: assemblyOrderId,
        order_number,
        final_product_sku,
        quantity,
        status: 'planned'
      }
    });

  } catch (error) {
    await transaction.rollback();
    console.error('Error creating assembly order:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create assembly order',
      error: error.message
    });
  }
};

/**
 * Get all assembly orders
 */
const getAssemblyOrders = async (req, res) => {
  try {
    const { status, page = 1, limit = 10, search } = req.query;

    let whereClause = '1=1';
    const replacements = [];

    if (status) {
      whereClause += ' AND status = ?';
      replacements.push(status);
    }

    if (search) {
      whereClause += ' AND (ao.order_number LIKE ? OR ao.final_product_sku LIKE ?)';
      replacements.push(`%${search}%`);
      replacements.push(`%${search}%`);
    }

    // Calculate pagination
    const offset = (parseInt(page) - 1) * parseInt(limit);

    // Get total count
    const countResult = await req.factoryDb.query(
      `SELECT COUNT(*) as total FROM assembly_orders ao WHERE ${whereClause}`,
      {
        replacements,
        type: QueryTypes.SELECT
      }
    );
    
    const total = countResult[0]?.total || 0;

    console.log('=== GET ASSEMBLY ORDERS DEBUG ===');
    console.log('Count result:', countResult);
    console.log('Total:', total);
    console.log('Page:', page, 'Limit:', limit, 'Offset:', offset);

    const orders = await req.factoryDb.query(
      `SELECT 
         ao.*,
         rm_upper.name as upper_name,
         rm_upper.sku as upper_sku_full,
         rm_bottom.name as bottom_name
       FROM assembly_orders ao
       LEFT JOIN raw_materials rm_upper ON ao.upper_source_id = rm_upper.id
       LEFT JOIN raw_materials rm_bottom ON ao.bottom_source_id = rm_bottom.id
       WHERE ${whereClause}
       ORDER BY ao.created_at DESC
       LIMIT ? OFFSET ?`,
      {
        replacements: [...replacements, parseInt(limit), offset],
        type: QueryTypes.SELECT
      }
    );

    console.log(`Retrieved ${orders.length} assembly orders (page ${page}, total ${total})`);

    res.json({
      success: true,
      data: orders,
      meta: {
        total: total,
        totalItems: total,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(total / parseInt(limit))
      }
    });

  } catch (error) {
    console.error('Error getting assembly orders:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get assembly orders',
      error: error.message
    });
  }
};

/**
 * Start assembly process
 */
const startAssembly = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { id } = req.params;

    // Get assembly order
    const [order] = await req.factoryDb.query(
      `SELECT * FROM assembly_orders WHERE id = ?`,
      {
        replacements: [id],
        type: QueryTypes.SELECT,
        transaction
      }
    );

    if (!order) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Assembly order not found'
      });
    }

    if (order.status !== 'planned') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Cannot start assembly. Current status: ${order.status}`
      });
    }

    // Deduct upper from raw_materials (semi-finished from F1 stored as raw_materials)
    await req.factoryDb.query(
      `UPDATE raw_materials 
       SET stock = stock - ?
       WHERE id = ?`,
      {
        replacements: [order.upper_qty, order.upper_source_id],
        type: QueryTypes.UPDATE,
        transaction
      }
    );

    // Deduct bottom from raw_materials (uses 'stock' not 'quantity')
    await req.factoryDb.query(
      `UPDATE raw_materials 
       SET stock = stock - ?
       WHERE id = ?`,
      {
        replacements: [order.bottom_qty, order.bottom_source_id],
        type: QueryTypes.UPDATE,
        transaction
      }
    );

    // Update assembly order status
    await req.factoryDb.query(
      `UPDATE assembly_orders 
       SET status = 'in_progress',
           started_at = NOW()
       WHERE id = ?`,
      {
        replacements: [id],
        type: QueryTypes.UPDATE,
        transaction
      }
    );

    await transaction.commit();

    res.json({
      success: true,
      message: 'Assembly started',
      data: {
        id,
        order_number: order.order_number,
        status: 'in_progress'
      }
    });

  } catch (error) {
    await transaction.rollback();
    console.error('Error starting assembly:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to start assembly',
      error: error.message
    });
  }
};

/**
 * Complete assembly and create finished product
 */
const completeAssembly = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { id } = req.params;
    const { actual_quantity } = req.body; // Allow partial completion

    // Get assembly order
    const [order] = await req.factoryDb.query(
      `SELECT * FROM assembly_orders WHERE id = ?`,
      {
        replacements: [id],
        type: QueryTypes.SELECT,
        transaction
      }
    );

    if (!order) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Assembly order not found'
      });
    }

    if (order.status !== 'in_progress') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Cannot complete assembly. Current status: ${order.status}`
      });
    }

    const completed_qty = actual_quantity || order.quantity;

    // Check if product exists
    const [existing] = await req.factoryDb.query(
      `SELECT id, stock FROM products WHERE sku = ?`,
      {
        replacements: [order.final_product_sku],
        type: QueryTypes.SELECT,
        transaction
      }
    );

    let productId;

    if (existing) {
      // Update existing product
      await req.factoryDb.query(
        `UPDATE products 
         SET stock = stock + ?,
             source_type = 'assembly',
             source_id = ?,
             source_factory = 'factory2'
         WHERE sku = ?`,
        {
          replacements: [completed_qty, id, order.final_product_sku],
          type: QueryTypes.UPDATE,
          transaction
        }
      );
      productId = existing.id;
    } else {
      // Create new product (products table doesn't have description column)
      const [result] = await req.factoryDb.query(
        `INSERT INTO products 
         (sku, name, stock, source_type, source_id, source_factory, created_at)
         VALUES (?, ?, ?, 'assembly', ?, 'factory2', NOW())`,
        {
          replacements: [
            order.final_product_sku,
            order.final_product_name,
            completed_qty,
            id
          ],
          type: QueryTypes.INSERT,
          transaction
        }
      );
      productId = result;
    }

    // Update assembly order to qc_pending (not completed yet)
    await req.factoryDb.query(
      `UPDATE assembly_orders 
       SET status = 'qc_pending',
           completed_at = NOW()
       WHERE id = ?`,
      {
        replacements: [id],
        type: QueryTypes.UPDATE,
        transaction
      }
    );

    // Auto-create QC inspection for assembly output
    const inspectionNumber = `QC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(Math.random() * 10000).toString().padStart(4, '0')}`;
    
    await req.factoryDb.query(
      `INSERT INTO qc_inspections 
       (inspection_number, inspection_date, reference_type, reference_id, reference_number,
        inspector_id, item_type, item_id, batch_number, quantity_inspected, unit, 
        status, approval_status, notes, created_at)
       VALUES (?, NOW(), 'work_order', ?, ?, ?, 'product', ?, ?, ?, 'pcs', 
               'pending', 'pending', 'Auto-created from assembly completion', NOW())`,
      {
        replacements: [
          inspectionNumber,
          id,
          order.order_number,
          req.user?.id || 1, // inspector_id
          productId,
          order.order_number,
          completed_qty
        ],
        type: QueryTypes.INSERT,
        transaction
      }
    );

    await transaction.commit();

    res.json({
      success: true,
      message: 'Assembly completed and QC inspection created',
      data: {
        id,
        order_number: order.order_number,
        final_product_sku: order.final_product_sku,
        completed_quantity: completed_qty,
        product_id: productId,
        status: 'qc_pending',
        qc_inspection_number: inspectionNumber,
        next_step: 'Perform QC inspection before adding to product stock'
      }
    });

  } catch (error) {
    await transaction.rollback();
    console.error('Error completing assembly:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to complete assembly',
      error: error.message
    });
  }
};

/**
 * Get assembly order by ID
 */
const getAssemblyOrderById = async (req, res) => {
  try {
    const { id } = req.params;

    const [order] = await req.factoryDb.query(
      `SELECT 
         ao.*,
         ifi.description as upper_description,
         ifi.available_qty as upper_available,
         rm.name as bottom_name,
         rm.stock as bottom_available,
         p.stock as product_stock
       FROM assembly_orders ao
       LEFT JOIN inter_factory_inventory ifi ON ao.upper_source_id = ifi.id
       LEFT JOIN raw_materials rm ON ao.bottom_source_id = rm.id
       LEFT JOIN products p ON ao.output_finished_goods_id = p.id
       WHERE ao.id = ?`,
      {
        replacements: [id],
        type: QueryTypes.SELECT
      }
    );

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Assembly order not found'
      });
    }

    res.json({
      success: true,
      data: order
    });

  } catch (error) {
    console.error('Error getting assembly order:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get assembly order',
      error: error.message
    });
  }
};

/**
 * Cancel assembly order
 */
const cancelAssemblyOrder = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { id } = req.params;

    // Get assembly order
    const [order] = await req.factoryDb.query(
      `SELECT * FROM assembly_orders WHERE id = ?`,
      {
        replacements: [id],
        type: QueryTypes.SELECT,
        transaction
      }
    );

    if (!order) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Assembly order not found'
      });
    }

    if (!['planned', 'materials_reserved'].includes(order.status)) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Cannot cancel assembly. Current status: ${order.status}`
      });
    }

    // Release upper reservation
    await req.factoryDb.query(
      `UPDATE inter_factory_inventory 
       SET reserved_qty = GREATEST(0, reserved_qty - ?)
       WHERE id = ?`,
      {
        replacements: [order.upper_qty, order.upper_source_id],
        type: QueryTypes.UPDATE,
        transaction
      }
    );

    // Update status
    await req.factoryDb.query(
      `UPDATE assembly_orders 
       SET status = 'cancelled'
       WHERE id = ?`,
      {
        replacements: [id],
        type: QueryTypes.UPDATE,
        transaction
      }
    );

    await transaction.commit();

    res.json({
      success: true,
      message: 'Assembly order cancelled',
      data: {
        id,
        order_number: order.order_number,
        status: 'cancelled'
      }
    });

  } catch (error) {
    await transaction.rollback();
    console.error('Error cancelling assembly order:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to cancel assembly order',
      error: error.message
    });
  }
};

module.exports = {
  createAssemblyOrder,
  getAssemblyOrders,
  startAssembly,
  completeAssembly,
  getAssemblyOrderById,
  cancelAssemblyOrder
};
