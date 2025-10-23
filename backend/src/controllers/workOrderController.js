const logger = require('../config/logger');
// ⚠️  THIS FILE HAS BEEN AUTO-CONVERTED FROM SEQUELIZE TO RAW SQL
// ⚠️  MANUAL REVIEW AND TESTING REQUIRED
// ⚠️  All queries now use req.factoryDb.query()
// ⚠️  No factory_id filtering needed (database-level isolation)

const { paginate, paginationMeta, generateOrderNumber, calculateBOMRequirements, updateStock, logStockMovement } = require('../utils/helpers');
const { QueryTypes } = require('sequelize');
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
    
    // Get total count
    const countResult = await req.factoryDb.query(
      `SELECT COUNT(*) as total FROM work_orders wo ${whereClause}`,
      { replacements: params, type: QueryTypes.SELECT }
    );
    const count = countResult[0].total;
    
    // Get work orders with product info
    const rows = await req.factoryDb.query(
      `SELECT wo.*, p.id as product_id, p.sku as product_sku, p.name as product_name FROM work_orders wo LEFT JOIN products p ON wo.product_id = p.id ${whereClause} ORDER BY wo.created_at DESC LIMIT ? OFFSET ?`,
      { replacements: [...params, pageLimit, offset], type: QueryTypes.SELECT }
    );
    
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
      `SELECT wo.*, p.id as product_id, p.sku as product_sku, p.name as product_name, p.category as product_category, p.unit as product_unit FROM work_orders wo LEFT JOIN products p ON wo.product_id = p.id WHERE wo.id = ?`,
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
    // Generate WO number if not provided
    if (!req.body.wo_number) {
      req.body.wo_number = generateOrderNumber('WO');
    }
    
    // Set created_by and factory_id
    req.body.created_by = req.user.id;
    req.body.factory_id = req.factoryId || null;
    
    // Validate product belongs to user's factory
    const productWhereClause = { id: req.body.product_id };
    addFactoryFilter(productWhereClause, req.factoryId);
    const product = await Product.findOne({ where: productWhereClause });
    
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product tidak ditemukan atau tidak dapat diakses'
      });
    }
    
    // Create work order
    const workOrder = await WorkOrder.create(req.body);
    
    // Get the created work order with associations
    const newWorkOrder = await WorkOrder.findByPk(workOrder.id, {
      include: [
        { model: Product, as: 'product' },
        { model: User, as: 'creator', attributes: ['id', 'full_name'] }
      ]
    });
    
    logger.info(`New work order created: ${newWorkOrder.wo_number} (ID: ${newWorkOrder.id})`);
    res.status(201).json({
      success: true,
      message: 'Work order created successfully',
      data: newWorkOrder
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
    addFactoryFilter(whereClause, req.factoryId);
    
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
    
    // Factory filter for access control
    const whereClause = { id };
    addFactoryFilter(whereClause, req.factoryId);
    
    // Find work order
    const workOrder = await WorkOrder.findOne({ where: whereClause });
    
    if (!workOrder) {
      return res.status(404).json({
        success: false,
        message: 'Work order not found'
      });
    }
    
    // Check if work order can be deleted
    if (workOrder.status === 'in_progress' || workOrder.status === 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete work order with status in_progress or completed'
      });
    }
    
    // Delete work order
    await workOrder.destroy();
    
    res.status(200).json({
      success: true,
      message: 'Work order deleted successfully'
    });
  } catch (error) {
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
    
    // Factory filter for access control
    const whereClause = { id };
    addFactoryFilter(whereClause, req.factoryId);
    
    // Find work order
    const workOrder = await WorkOrder.findOne({ where: whereClause, transaction });
    
    if (!workOrder) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Work order not found'
      });
    }
    
    // Check if work order can be started
    if (workOrder.status !== 'pending') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Cannot start work order with status not pending'
      });
    }
    
    // Calculate BOM requirements
    const requirements = await calculateBOMRequirements(
      req.factoryDb,
      workOrder.product_id,
      workOrder.quantity_planned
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
        req.user.id,
        transaction
      );
    }

    // Update work order status and start date
    await workOrder.update({ status: 'in_progress', start_date: new Date() }, { transaction });

    // Commit transaction
    await transaction.commit();
    logger.info(`Work order started: ${workOrder.wo_number} (ID: ${workOrder.id})`);

    res.status(200).json({ success: true, message: 'Work order started successfully', data: workOrder });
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
    const { quantity_produced } = req.body;
    
    // Factory filter for access control
    const whereClause = { id };
    addFactoryFilter(whereClause, req.factoryId);
    
    // Find work order
    const workOrder = await WorkOrder.findOne({ 
      where: whereClause,
      include: [{ model: Product, as: 'product' }],
      transaction 
    });
    
    if (!workOrder) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Work order not found'
      });
    }
    
    // Check if work order can be completed
    if (workOrder.status !== 'in_progress') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Cannot complete work order with status not in_progress'
      });
    }
    
    // Validate quantity produced
    if (quantity_produced <= 0 || quantity_produced > workOrder.quantity_planned) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Invalid quantity produced'
      });
    }
    
    // ============================================
    // NEW FLOW: Production → QC → Stock
    // ============================================
    
    // Generate QC Inspection Number (QC-YYYYMMDD-####)
    const today = new Date();
    const dateStr = today.toISOString().slice(0, 10).replace(/-/g, '');
    
    // Find last QC number for today
    const [qcCountResult] = await req.factoryDb.query(
      `SELECT COUNT(*) as count FROM qc_inspections 
       WHERE inspection_number LIKE 'QC-${dateStr}-%'`,
      { transaction }
    );
    const qcCount = qcCountResult[0].count + 1;
    const inspectionNumber = `QC-${dateStr}-${String(qcCount).padStart(4, '0')}`;
    
    // Generate Batch Number (BATCH-YYYYMMDD-###)
    const [batchCountResult] = await req.factoryDb.query(
      `SELECT COUNT(*) as count FROM qc_inspections 
       WHERE batch_number LIKE 'BATCH-${dateStr}-%'`,
      { transaction }
    );
    const batchCount = batchCountResult[0].count + 1;
    const batchNumber = `BATCH-${dateStr}-${String(batchCount).padStart(3, '0')}`;
    
    // Create QC Inspection record
    const [qcInspection] = await req.factoryDb.query(
      `INSERT INTO qc_inspections (
        inspection_number, 
        inspection_date, 
        reference_type, 
        reference_id, 
        reference_number,
        item_type, 
        item_id, 
        batch_number,
        quantity_inspected, 
        quantity_passed, 
        quantity_failed,
        status, 
        inspector_id,
        notes,
        created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      {
        replacements: [
          inspectionNumber,
          today.toISOString().slice(0, 10),
          'work_order',
          workOrder.id,
          workOrder.wo_number,
          'product',
          workOrder.product_id,
          batchNumber,
          quantity_produced,
          0,  // quantity_passed - akan diisi saat QC
          0,  // quantity_failed - akan diisi saat QC
          'pending',
          req.user.id,
          `QC for production: ${workOrder.wo_number} - ${quantity_produced} pcs ${workOrder.product.name}`
        ],
        transaction
      }
    );
    
    const qcInspectionId = qcInspection;

    // Update work order with QC info
    await workOrder.update({ 
      status: 'completed',
      completion_date: new Date(),
      quantity_produced,
      qc_required: true,
      qc_status: 'pending',
      qc_inspection_id: qcInspectionId
    }, { transaction });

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
    
    // Factory filter for access control
    const whereClause = { id };
    addFactoryFilter(whereClause, req.factoryId);
    
    // Find work order
    const workOrder = await WorkOrder.findOne({ where: whereClause });
    
    if (!workOrder) {
      return res.status(404).json({
        success: false,
        message: 'Work order not found'
      });
    }
    
    // Check if work order can be cancelled
    if (workOrder.status === 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Cannot cancel work order with status completed'
      });
    }
    
    // Update work order status
    await workOrder.update({ status: 'cancelled' });
    
    res.status(200).json({
      success: true,
      message: 'Work order cancelled successfully',
      data: workOrder
    });
  } catch (error) {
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
      workOrder.quantity_planned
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