const logger = require('../config/logger');
// ⚠️  THIS FILE HAS BEEN AUTO-CONVERTED FROM SEQUELIZE TO RAW SQL
// ⚠️  MANUAL REVIEW AND TESTING REQUIRED
// ⚠️  All queries now use req.factoryDb.query()
// ⚠️  No factory_id filtering needed (database-level isolation)

const { paginate, paginationMeta, generateOrderNumber, calculateBOMRequirements, updateStock, logStockMovement } = require('../utils/helpers');
const { QueryTypes } = require('sequelize');
// Models are no longer used - all queries are raw SQL
// const WorkOrder = require('../models/workOrder');
// const Product = require('../models/product');
// const User = require('../models/user');
// NOTE: transactions should use req.factoryDb (per-request Sequelize instance)
// const { sequelize } = require('../utils/database');

// Get all work orders with pagination and search
const getWorkOrders = async (req, res) => {
  try {
    const { page = 1, limit = 10, search, status, product_id } = req.query;
    const { limit: pageLimit, offset } = paginate(page, limit);
    
    // Build where clause
    const conditions = [];
    const params = [];
    
    if (status) {
      conditions.push('wo.status = ?');
      params.push(status);
    }
    
    if (product_id) {
      conditions.push('wo.product_id = ?');
      params.push(product_id);
    }
    
    if (search) {
      conditions.push('wo.wo_number LIKE ?');
      params.push(`%${search}%`);
    }
    
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    
    // Check if work_orders table exists
    let count = 0;
    let rows = [];
    
    try {
      // Get total count
      const countResult = await req.factoryDb.query(
        `SELECT COUNT(*) as total FROM work_orders wo ${whereClause}`,
        { replacements: params, type: QueryTypes.SELECT }
      );
      count = countResult[0].total;
      
      // Get work orders with product info
      rows = await req.factoryDb.query(
        `SELECT wo.*, p.id as product_id, p.sku as product_sku, p.name as product_name FROM work_orders wo LEFT JOIN products p ON wo.product_id = p.id ${whereClause} ORDER BY wo.created_at DESC LIMIT ${parseInt(pageLimit)} OFFSET ${parseInt(offset)}`,
        { replacements: params, type: QueryTypes.SELECT }
      );
    } catch (dbError) {
      // Table doesn't exist, return empty result
      if (dbError.parent?.code === 'ER_NO_SUCH_TABLE') {
        logger.info('work_orders table not found, returning empty result');
        return res.json({
          success: true,
          data: [],
          meta: paginationMeta(page, limit, 0)
        });
      }
      throw dbError;
    }
    
    // Get unique creator IDs
    const creatorIds = [...new Set(rows.map(r => r.created_by).filter(Boolean))];
    
    // Get creator info from auth database
    let creators = [];
    if (creatorIds.length > 0) {
      creators = await req.authDb.query(
        `SELECT id, full_name FROM users WHERE id IN (${creatorIds.map(() => '?').join(',')})`,
        { replacements: creatorIds, type: QueryTypes.SELECT }
      );
    }
    
    // Map creators by ID
    const creatorMap = {};
    creators.forEach(c => { creatorMap[c.id] = c; });
    
    // Format response with nested objects
    const formattedRows = rows.map(row => ({
      ...row,
      product: row.product_id ? { id: row.product_id, sku: row.product_sku, name: row.product_name } : null,
      creator: creatorMap[row.created_by] || null
    }));
    
    logger.info(`Retrieved ${formattedRows.length} work orders (page ${page})`);
    // Send response
    res.status(200).json({
      success: true,
      data: formattedRows,
      meta: paginationMeta(page, limit, count)
    });
  } catch (error) {
    logger.error('Error getting work orders:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Get work order by ID
const getWorkOrderById = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Get work order with product
    const orderResult = await req.factoryDb.query(
      `SELECT wo.*, p.id as product_id, p.sku as product_sku, p.name as product_name, p.category as product_category FROM work_orders wo LEFT JOIN products p ON wo.product_id = p.id WHERE wo.id = ?`,
      { replacements: [id], type: QueryTypes.SELECT }
    );
    
    if (orderResult.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Work order not found'
      });
    }
    
    const order = orderResult[0];
    
    // Get creator info from auth database
    let creator = null;
    if (order.created_by) {
      const creatorResult = await req.authDb.query(
        `SELECT id, full_name FROM users WHERE id = ?`,
        { replacements: [order.created_by], type: QueryTypes.SELECT }
      );
      creator = creatorResult[0] || null;
    }
    
    // Format response with nested objects
    const formattedOrder = {
      ...order,
      product: order.product_id ? {
        id: order.product_id,
        sku: order.product_sku,
        name: order.product_name,
        category: order.product_category,
        unit: order.product_unit
      } : null,
      creator: creator
    };
    
    res.status(200).json({
      success: true,
      data: formattedOrder
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Create new work order
const createWorkOrder = async (req, res) => {
  try {
    // Log incoming request for debugging
    logger.info('createWorkOrder called with body:', JSON.stringify(req.body));
    
    // Generate WO number if not provided
    const wo_number = req.body.wo_number || generateOrderNumber('WO');
    logger.info('Generated WO number:', wo_number);
    
    // Set created_by from authenticated user
    const createdBy = req.user?.id || null;
    logger.info('Created by user ID:', createdBy);
    
    const { product_id, quantity_planned, quantity_to_produce: qty_to_produce, status = 'pending', start_date, notes } = req.body;
    
    // Support both quantity_planned (legacy) and quantity_to_produce
    const quantity_to_produce = qty_to_produce || quantity_planned;
    
    // Validate required fields
    if (!product_id || !quantity_to_produce) {
      return res.status(400).json({
        success: false,
        message: 'product_id and quantity (quantity_planned or quantity_to_produce) are required'
      });
    }
    
    // Log for debugging
    logger.info(`Creating WO with: wo_number=${wo_number}, product_id=${product_id}, quantity=${quantity_to_produce}, status=${status}`);
    
    // Validate product exists using raw SQL
    const [products] = await req.factoryDb.query(
      'SELECT id, name, sku FROM products WHERE id = ? LIMIT 1',
      { replacements: [product_id] }
    );
    
    if (!products || products.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Product tidak ditemukan atau tidak dapat diakses'
      });
    }
    
    // Insert work order using raw SQL with proper Sequelize query format
    const replacements = [
      wo_number,
      product_id,
      quantity_to_produce,  // Map to correct column name
      status, 
      start_date || null,
      notes || null,
      createdBy
    ];    logger.info('Executing INSERT with replacements:', replacements);
    
    // Use QueryTypes.INSERT for proper handling
    const [insertId, metadata] = await req.factoryDb.query(
      `INSERT INTO work_orders (wo_number, product_id, quantity_to_produce, status, start_date, notes, created_by, created_at, updated_at) 
       VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      { 
        replacements: replacements,
        type: QueryTypes.INSERT
      }
    );
    
    logger.info('Work order created with ID:', insertId);
    
    // Get the created work order with product info using raw SQL
    const workOrders = await req.factoryDb.query(
      `SELECT wo.*, p.name as product_name, p.sku as product_sku 
       FROM work_orders wo 
       LEFT JOIN products p ON wo.product_id = p.id 
       WHERE wo.id = ?`,
      { replacements: [insertId], type: QueryTypes.SELECT }
    );
    
    logger.info('Retrieved work orders:', workOrders);
    
    const workOrder = workOrders[0];
    
    logger.info(`New work order created: ${workOrder.wo_number} (ID: ${workOrder.id})`);
    res.status(201).json({
      success: true,
      message: 'Work order created successfully',
      data: workOrder
    });
  } catch (error) {
    logger.error('Error creating work order:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Update work order
const updateWorkOrder = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Factory filter for access control
    const whereClause = { id };

    
    // Find work order
    const workOrder = await WorkOrder.findOne({ where: whereClause });
    
    if (!workOrder) {
      return res.status(404).json({
        success: false,
        message: 'Work order not found'
      });
    }
    
    // Check if work order can be updated
    if (workOrder.status === 'completed' || workOrder.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Cannot update work order with status completed or cancelled'
      });
    }
    
    // SECURITY: Prevent direct status change to bypass stock validation
    if (req.body.status && req.body.status !== workOrder.status) {
      return res.status(403).json({
        success: false,
        message: 'Cannot change work order status directly. Use /start, /complete, or /cancel endpoints instead'
      });
    }
    
    // SECURITY: Prevent changing critical fields for in_progress work orders
    if (workOrder.status === 'in_progress') {
      const allowedFields = ['notes'];
      const attemptedFields = Object.keys(req.body);
      const invalidFields = attemptedFields.filter(field => !allowedFields.includes(field));
      
      if (invalidFields.length > 0) {
        return res.status(403).json({
          success: false,
          message: `Cannot modify fields [${invalidFields.join(', ')}] for work order in progress. Only 'notes' can be updated.`
        });
      }
    }
    
    // Update work order
    await workOrder.update(req.body);
    
    // Get the updated work order with associations
    const updatedWorkOrder = await WorkOrder.findByPk(id, {
      include: [
        { model: Product, as: 'product' },
        { model: User, as: 'creator', attributes: ['id', 'full_name'] }
      ]
    });
    
    res.status(200).json({
      success: true,
      message: 'Work order updated successfully',
      data: updatedWorkOrder
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Delete work order
const deleteWorkOrder = async (req, res) => {
  try {
    const { id } = req.params;
    
    logger.info(`Deleting work order ${id}...`);
    
    // Find work order
    const workOrders = await req.factoryDb.query(
      `SELECT * FROM work_orders WHERE id = ?`,
      { replacements: [id], type: QueryTypes.SELECT }
    );
    
    if (workOrders.length === 0) {
      logger.warn(`Work order not found: ${id}`);
      return res.status(404).json({
        success: false,
        message: 'Work order not found'
      });
    }
    
    const workOrder = workOrders[0];
    
    // Check if work order can be deleted
    if (workOrder.status === 'in_progress' || workOrder.status === 'completed') {
      logger.warn(`Cannot delete work order ${id} with status ${workOrder.status}`);
      return res.status(400).json({
        success: false,
        message: 'Cannot delete work order with status in_progress or completed'
      });
    }
    
    // Delete work order using raw SQL
    await req.factoryDb.query(
      `DELETE FROM work_orders WHERE id = ?`,
      { replacements: [id], type: QueryTypes.DELETE }
    );
    
    logger.info(`Work order ${id} (${workOrder.wo_number}) deleted successfully`);
    
    res.status(200).json({
      success: true,
      message: 'Work order deleted successfully'
    });
  } catch (error) {
    logger.error(`Error deleting work order ${req.params.id}:`, error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Start work order
const startWorkOrder = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { id } = req.params;
    
    logger.info(`Starting work order ${id}...`);
    
    // Find work order with raw SQL
    const workOrders = await req.factoryDb.query(
      `SELECT * FROM work_orders WHERE id = ?`,
      { 
        replacements: [id],
        type: QueryTypes.SELECT,
        transaction 
      }
    );
    
    if (!workOrders || workOrders.length === 0) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Work order not found'
      });
    }
    
    const workOrder = workOrders[0];
    
    // Check if work order can be started (accept pending or scheduled status)
    if (!['pending', 'scheduled'].includes(workOrder.status)) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Cannot start work order with status '${workOrder.status}'. Must be 'pending' or 'scheduled'.`
      });
    }
    
    // Calculate BOM requirements
    const requirements = await calculateBOMRequirements(
      req.factoryDb,
      workOrder.product_id,
      workOrder.quantity_to_produce || workOrder.quantity_planned  // Support both column names
    );
    
    // Check if all materials are available
    const insufficientMaterials = requirements.filter(req => req.shortage > 0);
    
    if (insufficientMaterials.length > 0) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Insufficient materials',
        data: insufficientMaterials
      });
    }
    
    // Update stock for each material
    for (const r of requirements) {
      await updateStock(req.factoryDb, 'material', r.material_id, 'out', r.required_quantity, transaction);

      // Log stock movement
      await logStockMovement(
        req.factoryDb,
        'material',
        r.material_id,
        'out',
        r.required_quantity,
        'WO',
        workOrder.id,
        `Used for WO: ${workOrder.wo_number}`,
        req.user?.id || req.userId || 1,  // Fallback to admin
        transaction
      );
    }

    // Update work order status and start date
    await req.factoryDb.query(
      `UPDATE work_orders 
       SET status = ?, start_date = NOW(), updated_at = NOW() 
       WHERE id = ?`,
      { 
        replacements: ['in_progress', workOrder.id],
        type: QueryTypes.UPDATE,
        transaction 
      }
    );

    // Get updated work order
    const updatedWorkOrders = await req.factoryDb.query(
      `SELECT wo.*, p.name as product_name, p.sku as product_sku 
       FROM work_orders wo 
       LEFT JOIN products p ON wo.product_id = p.id 
       WHERE wo.id = ?`,
      { 
        replacements: [workOrder.id],
        type: QueryTypes.SELECT,
        transaction 
      }
    );

    // Commit transaction
    await transaction.commit();
    logger.info(`Work order started: ${workOrder.wo_number} (ID: ${workOrder.id})`);

    res.status(200).json({ 
      success: true, 
      message: 'Work order started successfully', 
      data: updatedWorkOrders[0] 
    });
  } catch (error) {
    await transaction.rollback();
    logger.error('Error starting work order:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Complete work order
const completeWorkOrder = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { id } = req.params;
    const { quantity_produced: qtyProducedRaw, completed_notes } = req.body;
    
    // Convert to number with default value
    const quantity_produced = Number(qtyProducedRaw) || 0;
    
    logger.info(`Completing work order ${id} with quantity ${quantity_produced}...`);
    
    // Find work order with product info using raw SQL
    const workOrders = await req.factoryDb.query(
      `SELECT wo.*, p.name as product_name, p.sku as product_sku, p.product_type as product_type
       FROM work_orders wo 
       LEFT JOIN products p ON wo.product_id = p.id 
       WHERE wo.id = ?`,
      { 
        replacements: [id],
        type: QueryTypes.SELECT,
        transaction 
      }
    );
    
    if (!workOrders || workOrders.length === 0) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Work order not found'
      });
    }
    
    const workOrder = workOrders[0];
    
    // Check if work order can be completed
    if (workOrder.status !== 'in_progress') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Cannot complete work order with status not in_progress'
      });
    }
    
    // Validate quantity produced
    const planned_qty = workOrder.quantity_to_produce || workOrder.quantity_planned;
    if (quantity_produced <= 0 || quantity_produced > planned_qty) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Invalid quantity produced: ${quantity_produced} (must be 1-${planned_qty})`
      });
    }
    
    // ============================================
    // NEW FLOW: Production → QC → Stock
    // ============================================
    
    // Generate QC Inspection Number (QC-YYYYMMDD-####)
    const today = new Date();
    const dateStr = today.toISOString().slice(0, 10).replace(/-/g, '');
    
    // Find last QC number for today
    const qcCountResult = await req.factoryDb.query(
      `SELECT COUNT(*) as count FROM qc_inspections 
       WHERE inspection_number LIKE 'QC-${dateStr}-%'`,
      { type: QueryTypes.SELECT, transaction }
    );
    const qcCount = qcCountResult[0].count + 1;
    const inspectionNumber = `QC-${dateStr}-${String(qcCount).padStart(4, '0')}`;
    
    // Generate Batch Number (BATCH-YYYYMMDD-###)
    const batchCountResult = await req.factoryDb.query(
      `SELECT COUNT(*) as count FROM qc_inspections 
       WHERE batch_number LIKE 'BATCH-${dateStr}-%'`,
      { type: QueryTypes.SELECT, transaction }
    );
    const batchCount = batchCountResult[0].count + 1;
    const batchNumber = `BATCH-${dateStr}-${String(batchCount).padStart(3, '0')}`;
    
    // Determine item_type based on product_type
    // semi_finished products → item_type: 'semi_finished' 
    // finished products → item_type: 'product'
    const itemType = workOrder.product_type === 'semi_finished' ? 'semi_finished' : 'product';
    const productType = workOrder.product_type || 'finished';
    
    logger.info(`Creating QC Inspection: product_type=${productType}, item_type=${itemType}`);
    
    // Create QC Inspection record
    const [qcInspectionId] = await req.factoryDb.query(
      `INSERT INTO qc_inspections (
        inspection_number, 
        inspection_date, 
        reference_type, 
        reference_id, 
        reference_number,
        item_type, 
        item_id,
        product_type,
        batch_number,
        quantity_inspected, 
        quantity_passed, 
        quantity_failed,
        status, 
        inspector_id,
        notes,
        created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      {
        replacements: [
          inspectionNumber,
          today.toISOString().slice(0, 10),
          'work_order',
          workOrder.id,
          workOrder.wo_number,
          itemType,  // 'semi_finished' or 'product' based on product_type
          workOrder.product_id,
          productType,  // 'semi_finished' or 'finished'
          batchNumber,
          quantity_produced,
          0,  // quantity_passed - akan diisi saat QC
          0,  // quantity_failed - akan diisi saat QC
          'pending',
          req.user?.id || req.userId || 1,  // inspector_id - default to admin
          `QC for production: ${workOrder.wo_number} - ${quantity_produced} pcs ${workOrder.product_name}`
        ],
        type: QueryTypes.INSERT,
        transaction
      }
    );
    

    // Update work order with completion info using raw SQL
    await req.factoryDb.query(
      `UPDATE work_orders 
       SET status = ?, 
           actual_end_date = NOW(), 
           quantity_produced = ?,
           updated_at = NOW()
       WHERE id = ?`,
      { 
        replacements: ['completed', quantity_produced, workOrder.id],
        type: QueryTypes.UPDATE,
        transaction 
      }
    );

    // ============================================
    // TIDAK LANGSUNG MASUK STOCK!
    // Stock akan masuk setelah QC completed
    // ============================================

    // Commit transaction
    await transaction.commit();
    logger.info(`Work order completed: ${workOrder.wo_number} (ID: ${workOrder.id}), produced: ${quantity_produced}, QC Inspection: ${inspectionNumber}`);

    res.status(200).json({ 
      success: true, 
      message: 'Work order completed! Produk akan masuk QC inspection terlebih dahulu sebelum masuk stock.', 
      data: {
        workOrder,
        qcInspection: {
          id: qcInspectionId,
          inspection_number: inspectionNumber,
          batch_number: batchNumber,
          status: 'pending'
        }
      }
    });
  } catch (error) {
    await transaction.rollback();
    logger.error('Error completing work order:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Cancel work order
const cancelWorkOrder = async (req, res) => {
  try {
    const { id } = req.params;
    
    logger.info(`Cancelling work order ${id}...`);
    
    // Find work order
    const workOrders = await req.factoryDb.query(
      `SELECT * FROM work_orders WHERE id = ?`,
      { replacements: [id], type: QueryTypes.SELECT }
    );
    
    if (workOrders.length === 0) {
      logger.warn(`Work order not found: ${id}`);
      return res.status(404).json({
        success: false,
        message: 'Work order not found'
      });
    }
    
    const workOrder = workOrders[0];
    
    // Check if work order can be cancelled
    if (workOrder.status === 'completed') {
      logger.warn(`Cannot cancel work order ${id} with status completed`);
      return res.status(400).json({
        success: false,
        message: 'Cannot cancel work order with status completed'
      });
    }
    
    // Update work order status using raw SQL
    await req.factoryDb.query(
      `UPDATE work_orders SET status = ?, updated_at = NOW() WHERE id = ?`,
      { replacements: ['cancelled', id], type: QueryTypes.UPDATE }
    );
    
    // Get updated work order
    const updatedWorkOrders = await req.factoryDb.query(
      `SELECT * FROM work_orders WHERE id = ?`,
      { replacements: [id], type: QueryTypes.SELECT }
    );
    
    logger.info(`Work order ${id} (${workOrder.wo_number}) cancelled successfully`);
    
    res.status(200).json({
      success: true,
      message: 'Work order cancelled successfully',
      data: updatedWorkOrders[0]
    });
  } catch (error) {
    logger.error(`Error cancelling work order ${req.params.id}:`, error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Get BOM requirements for work order
const getWorkOrderBOMRequirements = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Get work order
    const orderResult = await req.factoryDb.query(
      `SELECT * FROM work_orders WHERE id = ?`,
      { replacements: [id], type: QueryTypes.SELECT }
    );
    
    if (orderResult.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Work order not found'
      });
    }
    
    const workOrder = orderResult[0];
    
    // Calculate BOM requirements
    const requirements = await calculateBOMRequirements(
      req.factoryDb,
      workOrder.product_id,
      workOrder.quantity_to_produce || workOrder.quantity_planned
    );
    
    res.status(200).json({
      success: true,
      data: requirements
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = {
  getWorkOrders,
  getWorkOrderById,
  createWorkOrder,
  updateWorkOrder,
  deleteWorkOrder,
  startWorkOrder,
  completeWorkOrder,
  cancelWorkOrder,
  getWorkOrderBOMRequirements
};
