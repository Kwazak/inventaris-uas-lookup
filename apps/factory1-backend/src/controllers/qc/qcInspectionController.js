const { QueryTypes } = require('sequelize');
const mysql = require('mysql2/promise');
const logger = require('../../config/logger');
// ⚠️  THIS FILE HAS BEEN AUTO-CONVERTED FROM SEQUELIZE TO RAW SQL
// ⚠️  MANUAL REVIEW AND TESTING REQUIRED
// ⚠️  All queries now use req.factoryDb.query()
// ⚠️  No factory_id filtering needed (database-level isolation)

const { generateInspectionNumber, calculateInspectionStatus } = require('./qcHelpers');

// GET /api/qc/inspections - Get all QC inspections
exports.getAllInspections = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      status,
      approval_status,
      item_type,
      product_type,  // NEW: filter for finished vs semi_finished
      reference_type,
      inspector_id,
      start_date,
      end_date,
      search
    } = req.query;

    const offset = (page - 1) * limit;
    const conditions = [];
    const params = [];

    if (status) {
      conditions.push('i.status = ?');
      params.push(status);
    }
    if (approval_status) {
      conditions.push('i.approval_status = ?');
      params.push(approval_status);
    }
    if (item_type) {
      conditions.push('i.item_type = ?');
      params.push(item_type);
    }
    if (product_type) {  // NEW: filter by product_type
      conditions.push('i.product_type = ?');
      params.push(product_type);
    }
    if (reference_type) {
      conditions.push('i.reference_type = ?');
      params.push(reference_type);
    }
    if (inspector_id) {
      conditions.push('i.inspector_id = ?');
      params.push(inspector_id);
    }
    
    if (start_date && end_date) {
      conditions.push('i.inspection_date BETWEEN ? AND ?');
      params.push(start_date, end_date);
    } else if (start_date) {
      conditions.push('i.inspection_date >= ?');
      params.push(start_date);
    } else if (end_date) {
      conditions.push('i.inspection_date <= ?');
      params.push(end_date);
    }

    if (search) {
      conditions.push('(i.inspection_number LIKE ? OR i.reference_number LIKE ? OR i.batch_number LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Get count
    const countResult = await req.factoryDb.query(
      `SELECT COUNT(DISTINCT i.id) as total FROM qc_inspections i ${whereClause}`,
      { replacements: params, type: QueryTypes.SELECT }
    );
    const count = countResult[0].total;

    // Get inspections with item names
    const rows = await req.factoryDb.query(
      `SELECT 
        i.*,
        CASE 
          WHEN i.item_type = 'material' THEN m.name
          WHEN i.item_type = 'product' THEN p.name
          WHEN i.item_type = 'semi_finished' THEN p.name
          ELSE NULL
        END as item_name,
        CASE 
          WHEN i.item_type = 'material' THEN m.sku
          WHEN i.item_type = 'product' THEN p.sku
          WHEN i.item_type = 'semi_finished' THEN p.sku
          ELSE NULL
        END as item_sku,
        CASE 
          WHEN i.item_type = 'material' THEN m.unit
          ELSE 'pcs'
        END as item_unit
      FROM qc_inspections i
      LEFT JOIN raw_materials m ON i.item_type = 'material' AND i.item_id = m.id
      LEFT JOIN products p ON (i.item_type = 'product' OR i.item_type = 'semi_finished') AND i.item_id = p.id
      ${whereClause} 
      ORDER BY i.inspection_date DESC 
      LIMIT ${parseInt(limit)} OFFSET ${parseInt(offset)}`,
      { replacements: params, type: QueryTypes.SELECT }
    );

    // Get inspector/approver IDs
    const inspectorIds = [...new Set(rows.map(r => r.inspector_id).filter(Boolean))];
    const approverIds = [...new Set(rows.map(r => r.approved_by).filter(Boolean))];
    const allUserIds = [...new Set([...inspectorIds, ...approverIds])];

    // Get users from auth database
    let users = [];
    if (allUserIds.length > 0) {
      users = await req.authDb.query(
        `SELECT id, full_name, email FROM users WHERE id IN (${allUserIds.map(() => '?').join(',')})`,
        { replacements: allUserIds, type: QueryTypes.SELECT }
      );
    }

    const userMap = {};
    users.forEach(u => { userMap[u.id] = u; });

    // Get items and defects for each inspection
    for (let inspection of rows) {
      // Get items
      const items = await req.factoryDb.query(
        `SELECT id, parameter_name, result FROM qc_inspection_items WHERE inspection_id = ?`,
        { replacements: [inspection.id], type: QueryTypes.SELECT }
      );
      
      // Get defects
      const defects = await req.factoryDb.query(
        `SELECT id, defect_type, defect_category, description, quantity, corrective_action, status FROM qc_defects WHERE inspection_id = ?`,
        { replacements: [inspection.id], type: QueryTypes.SELECT }
      );

      // Attach relations
      inspection.inspector = userMap[inspection.inspector_id] || null;
      inspection.approver = userMap[inspection.approved_by] || null;
      inspection.items = items;
      inspection.defects = defects;

      // Manually fetch material/product
      if (inspection.item_type === 'material') {
        const materials = await req.factoryDb.query(
          `SELECT id, sku, name, unit FROM raw_materials WHERE id = ?`,
          { replacements: [inspection.item_id], type: QueryTypes.SELECT }
        );
        const material = materials[0];
        inspection.item = material || null;
        
        // Format material quantities based on unit type
        if (material && ['pcs', 'buah', 'unit', 'piece'].includes(material.unit.toLowerCase())) {
          inspection.quantity_inspected = parseInt(inspection.quantity_inspected);
          inspection.quantity_passed = parseInt(inspection.quantity_passed);
          inspection.quantity_failed = parseInt(inspection.quantity_failed);
        } else {
          inspection.quantity_inspected = parseFloat(parseFloat(inspection.quantity_inspected).toFixed(3));
          inspection.quantity_passed = parseFloat(parseFloat(inspection.quantity_passed).toFixed(3));
          inspection.quantity_failed = parseFloat(parseFloat(inspection.quantity_failed).toFixed(3));
        }
      } else if (inspection.item_type === 'product') {
        const products = await req.factoryDb.query(
          `SELECT id, sku, name FROM products WHERE id = ?`,
          { replacements: [inspection.item_id], type: QueryTypes.SELECT }
        );
        inspection.item = products[0] || null;
        
        // Format product quantities as integers
        inspection.quantity_inspected = parseInt(inspection.quantity_inspected);
        inspection.quantity_passed = parseInt(inspection.quantity_passed);
        inspection.quantity_failed = parseInt(inspection.quantity_failed);
      }
    }

    res.json({
      success: true,
      data: {
        inspections: rows,
        pagination: {
          total: count,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(count / limit)
        }
      }
    });
  } catch (error) {
    logger.error('Error getting QC inspections:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil data inspeksi QC',
      error: error.message
    });
  }
};

// GET /api/qc/inspections/:id - Get QC inspection by ID
exports.getInspectionById = async (req, res) => {
  try {
    const { id } = req.params;

    // Get inspection
    const rows = await req.factoryDb.query(
      `SELECT * FROM qc_inspections WHERE id = ?`,
      { replacements: [id], type: QueryTypes.SELECT }
    );

    const inspection = rows[0];
    if (!inspection) {
      return res.status(404).json({
        success: false,
        message: 'Inspeksi QC tidak ditemukan'
      });
    }

    // Get users from auth database
    const userIds = [inspection.inspector_id, inspection.approved_by].filter(Boolean);
    let users = [];
    if (userIds.length > 0) {
      users = await req.authDb.query(
        `SELECT id, full_name, email FROM users WHERE id IN (${userIds.map(() => '?').join(',')})`,
        { replacements: userIds, type: QueryTypes.SELECT }
      );
    }
    const userMap = {};
    users.forEach(u => { userMap[u.id] = u; });

    inspection.inspector = userMap[inspection.inspector_id] || null;
    inspection.approver = userMap[inspection.approved_by] || null;

    // Get work order or purchase order
    if (inspection.reference_type === 'work_order' && inspection.reference_id) {
      const wos = await req.factoryDb.query(
        `SELECT id, wo_number, status FROM work_orders WHERE id = ?`,
        { replacements: [inspection.reference_id], type: QueryTypes.SELECT }
      );
      inspection.workOrder = wos[0] || null;
      inspection.purchaseOrder = null;
    } else if (inspection.reference_type === 'purchase_order' && inspection.reference_id) {
      const pos = await req.factoryDb.query(
        `SELECT id, po_number, status FROM purchase_orders WHERE id = ?`,
        { replacements: [inspection.reference_id], type: QueryTypes.SELECT }
      );
      inspection.purchaseOrder = pos[0] || null;
      inspection.workOrder = null;
    } else {
      inspection.workOrder = null;
      inspection.purchaseOrder = null;
    }

    // Get inspection items with standards
    const items = await req.factoryDb.query(
      `SELECT * FROM qc_inspection_items WHERE inspection_id = ?`,
      { replacements: [inspection.id], type: QueryTypes.SELECT }
    );

    for (let item of items) {
      if (item.standard_id) {
        const standards = await req.factoryDb.query(
          `SELECT id, standard_code, specification, test_method FROM qc_standards WHERE id = ?`,
          { replacements: [item.standard_id], type: QueryTypes.SELECT }
        );
        item.standard = standards[0] || null;
      } else {
        item.standard = null;
      }
    }
    inspection.items = items;

    // Get defects with action taker
    const defects = await req.factoryDb.query(
      `SELECT * FROM qc_defects WHERE inspection_id = ?`,
      { replacements: [inspection.id], type: QueryTypes.SELECT }
    );

    const actionTakerIds = [...new Set(defects.map(d => d.action_taken_by).filter(Boolean))];
    let actionTakers = [];
    if (actionTakerIds.length > 0) {
      actionTakers = await req.authDb.query(
        `SELECT id, full_name, email FROM users WHERE id IN (${actionTakerIds.map(() => '?').join(',')})`,
        { replacements: actionTakerIds, type: QueryTypes.SELECT }
      );
    }
    const actionTakerMap = {};
    actionTakers.forEach(u => { actionTakerMap[u.id] = u; });

    for (let defect of defects) {
      defect.actionTaker = actionTakerMap[defect.action_taken_by] || null;
    }
    inspection.defects = defects;

    // Manually fetch material/product
    if (inspection.item_type === 'material') {
      const materials = await req.factoryDb.query(
        `SELECT id, sku, name, unit, stock FROM raw_materials WHERE id = ?`,
        { replacements: [inspection.item_id], type: QueryTypes.SELECT }
      );
      const material = materials[0];
      inspection.item = material || null;
      
      // Format material quantities based on unit type
      if (material && ['pcs', 'buah', 'unit', 'piece'].includes(material.unit.toLowerCase())) {
        inspection.quantity_inspected = parseInt(inspection.quantity_inspected);
        inspection.quantity_passed = parseInt(inspection.quantity_passed);
        inspection.quantity_failed = parseInt(inspection.quantity_failed);
      } else {
        inspection.quantity_inspected = parseFloat(parseFloat(inspection.quantity_inspected).toFixed(3));
        inspection.quantity_passed = parseFloat(parseFloat(inspection.quantity_passed).toFixed(3));
        inspection.quantity_failed = parseFloat(parseFloat(inspection.quantity_failed).toFixed(3));
      }
    } else if (inspection.item_type === 'product') {
      const products = await req.factoryDb.query(
        `SELECT id, sku, name, stock FROM products WHERE id = ?`,
        { replacements: [inspection.item_id], type: QueryTypes.SELECT }
      );
      inspection.item = products[0] || null;
      
      // Format product quantities as integers
      inspection.quantity_inspected = parseInt(inspection.quantity_inspected);
      inspection.quantity_passed = parseInt(inspection.quantity_passed);
      inspection.quantity_failed = parseInt(inspection.quantity_failed);
    }

    res.json({
      success: true,
      data: inspection
    });
  } catch (error) {
    logger.error('Error getting QC inspection:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil data inspeksi QC',
      error: error.message
    });
  }
};

// POST /api/qc/inspections - Create new QC inspection
// POST /api/qc/inspections - Create new QC inspection - Using mysql2 to avoid Sequelize parameter binding issues
exports.createInspection = async (req, res) => {
  let connection;
  
  try {
    const {
      inspection_date,
      reference_type,
      reference_id,
      item_type,
      item_id,
      batch_number,
      quantity_inspected,
      quantity_passed = 0,
      quantity_failed = 0,
      unit = 'pcs',
      status,
      notes,
      inspector_name
    } = req.body;

    const inspector_id = req.user?.id || req.userId || 1;

    // Validasi reference_type
    if (!['work_order', 'purchase_order'].includes(reference_type)) {
      return res.status(400).json({
        success: false,
        message: 'Tipe referensi harus work_order atau purchase_order'
      });
    }

    // Validasi item_type sesuai reference_type
    if (reference_type === 'work_order' && item_type !== 'product') {
      return res.status(400).json({
        success: false,
        message: 'Work Order hanya untuk inspeksi Product'
      });
    }

    if (reference_type === 'purchase_order' && item_type !== 'material') {
      return res.status(400).json({
        success: false,
        message: 'Purchase Order hanya untuk inspeksi Material'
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
      // Generate inspection number
      const inspection_number = await generateInspectionNumber();

      // Status: pending = belum selesai, completed = sudah selesai QC
      const inspection_status = 'pending';

      // Create inspection
      const [result] = await connection.execute(
        `INSERT INTO qc_inspections (
          inspection_number, inspection_date, reference_type, reference_id,
          inspector_id, item_type, item_id, batch_number, quantity_inspected, 
          quantity_passed, quantity_failed, unit, status, approval_status, notes,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, NOW(), NOW())`,
        [
          inspection_number,
          inspection_date || new Date().toISOString().split('T')[0],
          reference_type,
          reference_id,
          inspector_id,
          item_type,
          item_id,
          batch_number,
          quantity_inspected || 0,
          quantity_passed,
          quantity_failed,
          unit,
          inspection_status,
          notes || null
        ]
      );

      const inspectionId = result.insertId;

      // ============================================
      // UPDATE PRODUCT STOCK AFTER QC
      // ============================================
      // If this is QC for work_order (production), update product stock
      // Only passed quantity goes to stock, failed quantity is discarded
      if (reference_type === 'work_order' && item_type === 'product' && quantity_passed > 0) {
        await connection.execute(
          `UPDATE products SET stock = stock + ?, updated_at = NOW() WHERE id = ?`,
          [quantity_passed, item_id]
        );
        logger.info(`Product stock updated: Product ID ${item_id} + ${quantity_passed} units`);
      }

      await connection.commit();

      logger.info(`QC Inspection created: ${inspection_number} (ID: ${inspectionId})`);

      // Get created inspection
      const [rows] = await connection.execute(
        `SELECT * FROM qc_inspections WHERE id = ?`,
        [inspectionId]
      );

      res.status(201).json({
        success: true,
        message: 'QC Inspection berhasil dibuat',
        data: rows[0]
      });
    } catch (error) {
      await connection.rollback();
      throw error;
    }
  } catch (error) {
    logger.error('Error creating QC inspection:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal membuat inspeksi QC',
      error: error.message
    });
  } finally {
    if (connection) {
      await connection.end();
    }
  }
};

// PUT /api/qc/inspections/:id - Update QC inspection
exports.updateInspection = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { id } = req.params;
    const {
      inspection_date,
      reference_type,
      reference_id,
      reference_number,
      batch_number,
      quantity_inspected,
      unit,
      notes,
      items,
      defects
    } = req.body;

    // Factory filter for access control
    const whereClause = { id };
    addFactoryFilter(whereClause, req.factoryId);

    const inspection = await QCInspection.findOne({ where: whereClause });

    if (!inspection) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Inspeksi QC tidak ditemukan'
      });
    }

    // Validasi: inspeksi yang sudah diapprove tidak dapat diubah
    if (inspection.approval_status === 'approved') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Inspeksi QC yang sudah disetujui tidak dapat diubah'
      });
    }

    // Validasi reference_type jika diubah
    if (reference_type && !['work_order', 'purchase_order'].includes(reference_type)) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Tipe referensi harus work_order atau purchase_order'
      });
    }

    // Hitung ulang quantity passed/failed
    let quantity_passed = inspection.quantity_passed;
    let quantity_failed = inspection.quantity_failed;
    let status = inspection.status;

    if (items && items.length > 0) {
      const passCount = items.filter(item => item.result === 'pass').length;
      const failCount = items.filter(item => item.result === 'fail').length;
      const totalItems = items.length;

      const qty_inspected = quantity_inspected || inspection.quantity_inspected;
      quantity_passed = (passCount / totalItems) * qty_inspected;
      quantity_failed = (failCount / totalItems) * qty_inspected;
      status = calculateInspectionStatus(items);
    }

    // Update inspection
    await inspection.update({
      inspection_date: inspection_date || inspection.inspection_date,
      reference_type: reference_type || inspection.reference_type,
      reference_id: reference_id !== undefined ? reference_id : inspection.reference_id,
      reference_number: reference_number || inspection.reference_number,
      batch_number: batch_number || inspection.batch_number,
      quantity_inspected: quantity_inspected || inspection.quantity_inspected,
      quantity_passed,
      quantity_failed,
      unit: unit || inspection.unit,
      status,
      notes
    }, { transaction });

    // Update inspection items if provided
    if (items && items.length > 0) {
      await QCInspectionItem.destroy({
        where: { inspection_id: id },
        transaction
      });

      const inspectionItems = items.map(item => ({
        inspection_id: id,
        standard_id: item.standard_id,
        parameter_name: item.parameter_name,
        measured_value: item.measured_value,
        min_value: item.min_value,
        max_value: item.max_value,
        target_value: item.target_value,
        unit: item.unit,
        result: item.result || 'na',
        remarks: item.remarks
      }));

      await QCInspectionItem.bulkCreate(inspectionItems, { transaction });
    }

    // Update defects if provided
    if (defects && defects.length > 0) {
      await QCDefect.destroy({
        where: { inspection_id: id },
        transaction
      });

      const defectRecords = defects.map(defect => ({
        inspection_id: id,
        inspection_item_id: defect.inspection_item_id || null,
        defect_type: defect.defect_type,
        defect_category: defect.defect_category || 'minor',
        description: defect.description,
        quantity: defect.quantity || 1,
        location: defect.location,
        image_url: defect.image_url,
        corrective_action: defect.corrective_action,
        status: defect.status || 'open',
        notes: defect.notes
      }));

      await QCDefect.bulkCreate(defectRecords, { transaction });
    }

    await transaction.commit();

    // Fetch updated inspection
    const updatedInspection = await QCInspection.findByPk(id, {
      include: [
        {
          model: User,
          as: 'inspector',
          attributes: ['id', 'full_name', 'email']
        },
        {
          model: QCInspectionItem,
          as: 'items'
        },
        {
          model: QCDefect,
          as: 'defects'
        }
      ]
    });

    logger.info(`QC inspection updated: ${id} by user ${req.user?.id}`);

    res.json({
      success: true,
      message: 'Inspeksi QC berhasil diperbarui',
      data: updatedInspection
    });
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }
    logger.error('Error updating QC inspection:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal memperbarui inspeksi QC',
      error: error.message
    });
  }
};

// POST /api/qc/inspections/:id/complete - Complete QC inspection and move good products to stock
exports.completeInspection = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { id } = req.params;
    const { 
      overall_result,  // 'passed', 'failed', or 'partial'
      quantity_passed,  // ✅ Accept from frontend
      quantity_failed,  // ✅ Accept from frontend
      notes 
    } = req.body;

    logger.info(`Completing QC Inspection ${id} with result: ${overall_result}, passed: ${quantity_passed}, failed: ${quantity_failed}`);

    // Find inspection using raw SQL
    const [inspections] = await req.factoryDb.query(
      `SELECT * FROM qc_inspections WHERE id = ? LIMIT 1`,
      { 
        replacements: [id],
        type: QueryTypes.SELECT,
        transaction 
      }
    );

    if (!inspections) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Inspeksi QC tidak ditemukan'
      });
    }

    // Validasi: Hanya bisa complete inspection yang pending
    if (inspections.status !== 'pending') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Inspeksi QC sudah ${inspections.status}`
      });
    }

    // ✅ Use quantity_passed and quantity_failed from request body (user input)
    // Determine approval_status based on quantities (approved/rejected)
    let approval_status = 'rejected';  // default
    
    if (parseFloat(quantity_passed) > 0 && parseFloat(quantity_failed) === 0) {
      approval_status = 'approved';  // All passed
    } else if (parseFloat(quantity_passed) > 0 && parseFloat(quantity_failed) > 0) {
      approval_status = 'approved';  // Partial - still approved with note
    } else {
      approval_status = 'rejected';  // All failed
    }

    // Update inspection - status = 'completed', approval_status based on QC result
    await req.factoryDb.query(
      `UPDATE qc_inspections 
       SET status = 'completed',
           quantity_passed = ?,
           quantity_failed = ?,
           notes = ?,
           approval_status = ?,
           approved_by = ?,
           approved_at = NOW(),
           updated_at = NOW()
       WHERE id = ?`,
      { 
        replacements: [
          quantity_passed, 
          quantity_failed, 
          notes || inspections.notes,
          approval_status,
          req.user?.id || req.userId || 1,  // Set approver to current user
          id
        ],
        type: QueryTypes.UPDATE,
        transaction 
      }
    );

    // ============================================
    // MASUKKAN GOOD QUANTITY KE STOCK (if passed)
    // ============================================
    if (quantity_passed > 0) {
      // Import helper functions
      const { updateStock, logStockMovement } = require('../../utils/helpers');
      
      // Update stock based on item_type (material or product)
      await updateStock(
        req.factoryDb, 
        inspections.item_type,  // ✅ Use item_type from inspection (material/product)
        inspections.item_id, 
        'in', 
        quantity_passed, 
        transaction
      );

      // Log stock movement
      await logStockMovement(
        req.factoryDb,
        inspections.item_type,  // ✅ Use item_type from inspection
        inspections.item_id,
        'in',
        quantity_passed,
        'QC',
        inspections.id,
        `QC Passed - Inspection: ${inspections.inspection_number}`,
        req.user?.id || req.userId || 1,  // Fallback to admin
        transaction
      );

      logger.info(`QC Inspection ${inspections.inspection_number}: ${quantity_passed} units passed, added to ${inspections.item_type} stock`);
    }

    // ============================================
    // CREATE BATCH & GENEALOGY FOR TRACEABILITY
    // ============================================
    if (quantity_passed > 0 && (inspections.reference_type === 'work_order' || inspections.reference_type === 'purchase_order')) {
      // Determine item_type for batch based on inspection
      let batchItemType;
      if (inspections.item_type === 'material') {
        batchItemType = 'raw_material';
      } else if (inspections.product_type === 'semi_finished' || inspections.item_type === 'semi_finished') {
        batchItemType = 'semi_finished';
      } else {
        batchItemType = 'finished_goods';
      }
      
      // Use batch number from inspection (generated during WO/PO completion)
      const batchNumber = inspections.batch_number;
      
      // Determine source_type based on reference_type
      const sourceType = inspections.reference_type === 'purchase_order' ? 'purchase' : 'production';
      
      logger.info(`Creating batch for traceability: ${batchNumber} (${batchItemType}), qty: ${quantity_passed}, source: ${sourceType}`);
      
      // Create batch record
      const [batchResult] = await req.factoryDb.query(
        `INSERT INTO batches (
          batch_number, 
          product_id,
          material_id,
          item_type,
          initial_quantity,
          current_quantity,
          manufactured_date,
          factory_id,
          source_type,
          source_reference_id,
          source_reference_type,
          status,
          created_by,
          created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
        {
          replacements: [
            batchNumber,
            inspections.item_type !== 'material' ? inspections.item_id : null,
            inspections.item_type === 'material' ? inspections.item_id : null,
            batchItemType,
            quantity_passed,
            quantity_passed,
            new Date().toISOString().split('T')[0],
            req.factoryId || 1,
            sourceType,  // 'purchase' for PO, 'production' for WO
            inspections.reference_id,  // work_order_id or purchase_order_id
            inspections.reference_type,  // 'work_order' or 'purchase_order'
            'available',
            req.user?.id || req.userId || 1
          ],
          type: QueryTypes.INSERT,
          transaction
        }
      );
      
      const outputBatchId = batchResult[0];
      logger.info(`✅ Batch created: ID ${outputBatchId}, batch_number: ${batchNumber}`);
      
      // ============================================
      // CREATE GENEALOGY LINKS (Link to input batches)
      // ============================================
      if (batchItemType !== 'raw_material') {
        // Try to get work order materials first (if table exists)
        let woMaterials = [];
        try {
          const [materials] = await req.factoryDb.query(
            `SELECT 
              wom.material_id,
              wom.required_quantity,
              wom.quantity_used,
              rm.name as material_name,
              b.id as batch_id, 
              b.batch_number,
              b.item_type as batch_item_type
             FROM work_order_materials wom
             LEFT JOIN raw_materials rm ON wom.material_id = rm.id
             LEFT JOIN batches b ON b.material_id = wom.material_id 
               AND b.status IN ('available', 'consumed', 'reserved')
               AND b.created_at <= NOW()
             WHERE wom.wo_id = ?
             ORDER BY b.created_at DESC`,
            {
              replacements: [inspections.reference_id],
              type: QueryTypes.SELECT,
              transaction
            }
          );
          woMaterials = materials;
        } catch (err) {
          // Table might not exist, try bill_of_materials
          logger.info('work_order_materials table not found, trying bill_of_materials');
          try {
            const [bom] = await req.factoryDb.query(
              `SELECT 
                bom.material_id,
                bom.quantity_required as required_quantity,
                bom.quantity_required as quantity_used,
                rm.name as material_name,
                b.id as batch_id, 
                b.batch_number,
                b.item_type as batch_item_type
               FROM bill_of_materials bom
               LEFT JOIN raw_materials rm ON bom.material_id = rm.id
               LEFT JOIN batches b ON b.material_id = bom.material_id 
                 AND b.status IN ('available', 'consumed', 'reserved')
                 AND b.created_at <= NOW()
               WHERE bom.product_id = ?
               ORDER BY b.created_at DESC`,
              {
                replacements: [inspections.item_id],
                type: QueryTypes.SELECT,
                transaction
              }
            );
            woMaterials = bom;
          } catch (err2) {
            logger.warn('Could not find material requirements, skipping genealogy creation');
          }
        }
        
        logger.info(`Found ${woMaterials.length} materials for genealogy linking`);
        
        // Create genealogy link for each material
        let genealogyCount = 0;
        for (const mat of woMaterials) {
          // Use first available batch for this material (most recent)
          if (mat.batch_id) {
            await req.factoryDb.query(
              `INSERT INTO product_genealogy (
                parent_batch_id,
                parent_batch_number,
                parent_product_id,
                child_batch_id,
                child_batch_number,
                child_material_id,
                child_item_type,
                child_item_name,
                quantity_used,
                work_order_id,
                assembly_date,
                assembled_by,
                factory_id
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, ?)`,
              {
                replacements: [
                  outputBatchId,
                  batchNumber,
                  inspections.item_type !== 'material' ? inspections.item_id : null,
                  mat.batch_id,
                  mat.batch_number,
                  mat.material_id,
                  mat.batch_item_type || 'raw_material',
                  mat.material_name,
                  mat.quantity_used || mat.required_quantity,
                  inspections.reference_id,
                  req.user?.id || req.userId || 1,
                  req.factoryId || 1
                ],
                type: QueryTypes.INSERT,
                transaction
              }
            );
            
            genealogyCount++;
            logger.info(`  ✅ Genealogy link created: ${batchNumber} (parent) ← ${mat.batch_number} (child), qty: ${mat.quantity_used || mat.required_quantity}`);
          } else {
            logger.warn(`  ⚠️ No batch found for material_id ${mat.material_id} (${mat.material_name})`);
          }
        }
        
        logger.info(`✅ Created ${genealogyCount} genealogy links for batch ${batchNumber}`);
      }
    }

    // ============================================
    // CREATE DEFECT TRACKING (if failed)
    // ============================================
    if (parseFloat(quantity_failed) > 0) {
      // ✅ Delete existing defects for this inspection first (in case of re-complete)
      await req.factoryDb.query(
        `DELETE FROM qc_defects WHERE inspection_id = ?`,
        {
          replacements: [id],
          type: QueryTypes.DELETE,
          transaction
        }
      );
      
      // Import generateDefectCode helper
      const { generateDefectCode } = require('./qcHelpers');
      
      // Generate unique defect code
      const defectCode = await generateDefectCode();
      
      // Random root cause from 6M analysis
      const rootCauses = [
        { category: 'Man', detail: 'Operator error or insufficient training' },
        { category: 'Machine', detail: 'Equipment malfunction or calibration issue' },
        { category: 'Material', detail: 'Raw material quality below specification' },
        { category: 'Method', detail: 'Process parameter deviation or improper procedure' },
        { category: 'Mother Nature', detail: 'Environmental condition (temperature/humidity)' },
        { category: 'Measurement', detail: 'Inspection tool error or measurement inaccuracy' }
      ];
      
      const randomRootCause = rootCauses[Math.floor(Math.random() * rootCauses.length)];
      
      // Corrective action: Different based on item type
      let correctiveAction;
      
      if (inspections.item_type === 'material') {
        // Material defect: default to "Return to supplier"
        correctiveAction = 'Return to supplier for replacement';
      } else {
        // Product defect: 2 options only
        const productActions = [
          'Rework defective items',
          'Waste/Scrap defective materials'
        ];
        correctiveAction = productActions[Math.floor(Math.random() * productActions.length)];
      }
      
      // Create defect record for failed items
      await req.factoryDb.query(
        `INSERT INTO qc_defects (
          defect_code,
          inspection_id,
          defect_type,
          defect_category,
          quantity,
          description,
          location,
          corrective_action,
          status,
          notes,
          created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
        {
          replacements: [
            defectCode,  // ✅ Auto-generated defect code
            id,
            'quality_issue',  // default type
            'major',  // defect_category enum: 'critical','major','minor'
            quantity_failed,
            notes || `Quality inspection failed for ${inspections.inspection_number}`,
            inspections.batch_number || 'QC Area',  // location from batch number
            correctiveAction,  // Material: return to supplier, Product: random action
            'open',  // status enum: 'open','in_progress','resolved','closed'
            `${randomRootCause.category}: ${randomRootCause.detail}`  // random root cause from 6M
          ],
          type: QueryTypes.INSERT,
          transaction
        }
      );

      logger.info(`QC Defect created for Inspection ${inspections.inspection_number}: Code ${defectCode}, ${quantity_failed} units failed, Root cause: ${randomRootCause.category}, Action: ${correctiveAction}`);
    }

    await transaction.commit();

    // Get updated inspection
    const [updatedInspections] = await req.factoryDb.query(
      `SELECT * FROM qc_inspections WHERE id = ? LIMIT 1`,
      { 
        replacements: [id],
        type: QueryTypes.SELECT
      }
    );

    logger.info(`QC Inspection ${id} completed successfully with result: ${overall_result}`);

    res.status(200).json({
      success: true,
      message: 'Inspeksi QC berhasil diselesaikan',
      data: updatedInspections
    });

  } catch (error) {
    await transaction.rollback();
    logger.error('Error completing QC inspection:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal menyelesaikan inspeksi QC',
      error: error.message
    });
  }
};

// DELETE /api/qc/inspections/:id - Delete QC inspection
exports.deleteInspection = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { id } = req.params;

    // Factory filter for access control
    const whereClause = { id };
    addFactoryFilter(whereClause, req.factoryId);

    const inspection = await QCInspection.findOne({ where: whereClause });

    if (!inspection) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Inspeksi QC tidak ditemukan'
      });
    }

    // Validasi: inspeksi yang sudah diapprove tidak dapat dihapus
    if (inspection.approval_status === 'approved') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Inspeksi QC yang sudah disetujui tidak dapat dihapus'
      });
    }

    await inspection.destroy({ transaction });
    await transaction.commit();

    logger.info(`QC inspection deleted: ${id} by user ${req.user?.id}`);

    res.json({
      success: true,
      message: 'Inspeksi QC berhasil dihapus'
    });
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }
    logger.error('Error deleting QC inspection:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal menghapus inspeksi QC',
      error: error.message
    });
  }
};
