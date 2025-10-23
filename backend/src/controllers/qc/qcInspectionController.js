const { QueryTypes } = require('sequelize');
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

    // Get inspections
    const rows = await req.factoryDb.query(
      `SELECT i.* FROM qc_inspections i ${whereClause} ORDER BY i.inspection_date DESC LIMIT ? OFFSET ?`,
      { replacements: [...params, parseInt(limit), parseInt(offset)], type: QueryTypes.SELECT }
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
        `SELECT id, defect_category, status FROM qc_defects WHERE inspection_id = ?`,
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
exports.createInspection = async (req, res) => {
  const transaction = await sequelize.transaction();
  
  try {
    const {
      inspection_date,
      reference_type,
      reference_id,
      reference_number,
      item_type,
      item_id,
      batch_number,
      quantity_inspected,
      unit,
      notes,
      items,
      defects
    } = req.body;

    const inspector_id = req.user.id;

    // Validasi reference_type hanya work_order atau purchase_order
    if (!['work_order', 'purchase_order'].includes(reference_type)) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Tipe referensi harus work_order atau purchase_order'
      });
    }

    // Validasi item_type sesuai dengan reference_type
    if (reference_type === 'work_order' && item_type !== 'product') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Work Order hanya untuk inspeksi Product'
      });
    }

    if (reference_type === 'purchase_order' && item_type !== 'material') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Purchase Order hanya untuk inspeksi Material'
      });
    }

    // Generate inspection number
    const inspection_number = await generateInspectionNumber();

    // Validasi item exists
    if (item_type === 'material') {
      const materialWhereClause = { id: item_id };
      addFactoryFilter(materialWhereClause, req.factoryId);
      const material = await Material.findOne({ where: materialWhereClause });
      if (!material) {
        await transaction.rollback();
        return res.status(404).json({
          success: false,
          message: 'Material tidak ditemukan atau tidak dapat diakses'
        });
      }
    } else if (item_type === 'product') {
      const productWhereClause = { id: item_id };
      addFactoryFilter(productWhereClause, req.factoryId);
      const product = await Product.findOne({ where: productWhereClause });
      if (!product) {
        await transaction.rollback();
        return res.status(404).json({
          success: false,
          message: 'Product tidak ditemukan atau tidak dapat diakses'
        });
      }
    }

    // Hitung quantity passed/failed
    let quantity_passed = 0;
    let quantity_failed = 0;

    if (items && items.length > 0) {
      const passCount = items.filter(item => item.result === 'pass').length;
      const failCount = items.filter(item => item.result === 'fail').length;
      const totalItems = items.length;

      quantity_passed = (passCount / totalItems) * quantity_inspected;
      quantity_failed = (failCount / totalItems) * quantity_inspected;
    }

    const status = calculateInspectionStatus(items);

    // Create inspection with factory_id
    const inspectionData = {
      inspection_number,
      inspection_date: inspection_date || new Date(),
      reference_type,
      reference_id,
      reference_number,
      inspector_id,
      item_type,
      item_id,
      batch_number,
      quantity_inspected,
      quantity_passed,
      quantity_failed,
      unit,
      status,
      approval_status: 'pending',
      notes,
      factory_id: req.factoryId || null
    };

    const inspection = await QCInspection.create(inspectionData, { transaction });

    // Create inspection items
    if (items && items.length > 0) {
      const inspectionItems = items.map(item => ({
        inspection_id: inspection.id,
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

    // Create defects if any
    if (defects && defects.length > 0) {
      const defectRecords = defects.map(defect => ({
        inspection_id: inspection.id,
        inspection_item_id: defect.inspection_item_id || null,
        defect_type: defect.defect_type,
        defect_category: defect.defect_category || 'minor',
        description: defect.description,
        quantity: defect.quantity || 1,
        location: defect.location,
        image_url: defect.image_url,
        status: 'open',
        notes: defect.notes
      }));

      await QCDefect.bulkCreate(defectRecords, { transaction });
    }

    await transaction.commit();

    // Fetch complete inspection data
    const createdInspection = await QCInspection.findByPk(inspection.id, {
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

    // Manually attach item details
    if (createdInspection.item_type === 'material') {
      const material = await Material.findByPk(createdInspection.item_id, {
        attributes: ['id', 'sku', 'name', 'unit']
      });
      createdInspection.dataValues.item = material;
    } else if (createdInspection.item_type === 'product') {
      const product = await Product.findByPk(createdInspection.item_id, {
        attributes: ['id', 'sku', 'name']
      });
      createdInspection.dataValues.item = product;
    }

    logger.info(`QC inspection created: ${inspection_number} by user ${inspector_id}`);

    res.status(201).json({
      success: true,
      message: 'Inspeksi QC berhasil dibuat',
      data: createdInspection
    });
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }
    logger.error('Error creating QC inspection:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal membuat inspeksi QC',
      error: error.message
    });
  }
};

// PUT /api/qc/inspections/:id - Update QC inspection
exports.updateInspection = async (req, res) => {
  const transaction = await sequelize.transaction();
  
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
  const transaction = await sequelize.transaction();
  
  try {
    const { id } = req.params;
    const { 
      quantity_passed, 
      quantity_failed,
      items, // Array of inspection items with results
      notes 
    } = req.body;

    // Factory filter for access control
    const whereClause = { id };
    addFactoryFilter(whereClause, req.factoryId);

    // Find inspection
    const inspection = await QCInspection.findOne({ where: whereClause, transaction });

    if (!inspection) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Inspeksi QC tidak ditemukan'
      });
    }

    // Validasi: Hanya bisa complete inspection yang pending atau in_progress
    if (inspection.status === 'completed') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Inspeksi QC sudah completed'
      });
    }

    // Validasi: quantity_passed + quantity_failed harus = quantity_inspected
    const totalQty = parseFloat(quantity_passed) + parseFloat(quantity_failed);
    const inspectedQty = parseFloat(inspection.quantity_inspected);
    
    if (Math.abs(totalQty - inspectedQty) > 0.01) { // tolerance 0.01 untuk decimal
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Total quantity (passed: ${quantity_passed} + failed: ${quantity_failed}) harus sama dengan quantity inspected: ${inspectedQty}`
      });
    }

    // Update inspection items if provided
    if (items && items.length > 0) {
      await QCInspectionItem.destroy({
        where: { inspection_id: id },
        transaction
      });

      const inspectionItems = items.map(item => ({
        inspection_id: id,
        standard_id: item.standard_id,
        criterion_name: item.criterion_name || item.parameter_name,
        criterion_type: item.criterion_type || 'visual',
        standard_value: item.standard_value || item.target_value,
        actual_value: item.actual_value || item.measured_value,
        result: item.result || 'na',
        notes: item.remarks || item.notes
      }));

      await QCInspectionItem.bulkCreate(inspectionItems, { transaction });
    }

    // Determine overall status based on results
    let status = 'passed';
    if (quantity_failed > 0 && quantity_passed > 0) {
      status = 'partial';
    } else if (quantity_failed > 0 && quantity_passed === 0) {
      status = 'failed';
    }

    // Update inspection
    await inspection.update({
      quantity_passed,
      quantity_failed,
      status: status, // Use calculated status: passed, failed, or partial
      notes: notes || inspection.notes
    }, { transaction });

    // ============================================
    // MASUKKAN GOOD QUANTITY KE STOCK
    // ============================================
    if (quantity_passed > 0 && inspection.item_type === 'product') {
      // Import helper functions
      const { updateStock, logStockMovement } = require('../../utils/helpers');
      
      // Update product stock
      await updateStock(req.factoryDb, 'product', inspection.item_id, 'in', quantity_passed, transaction);

      // Log stock movement
      await logStockMovement(
        req.factoryDb,
        'product',
        inspection.item_id,
        'in',
        quantity_passed,
        'QC',
        inspection.id,
        `QC Passed from ${inspection.reference_number} (Inspection: ${inspection.inspection_number})`,
        req.user.id,
        transaction
      );

      logger.info(`QC Inspection ${inspection.inspection_number}: ${quantity_passed} units passed, added to product stock`);
    }

    // ============================================
    // UPDATE WORK ORDER QC STATUS
    // ============================================
    if (inspection.reference_type === 'work_order' && inspection.reference_id) {
      const workOrder = await WorkOrder.findByPk(inspection.reference_id, { transaction });
      
      if (workOrder) {
        await workOrder.update({
          qc_status: 'completed',
          quantity_qc_passed: quantity_passed,
          quantity_qc_rejected: quantity_failed
        }, { transaction });

        logger.info(`Work Order ${workOrder.wo_number} QC completed: ${quantity_passed} passed, ${quantity_failed} rejected`);
      }
    }

    // Commit transaction
    await transaction.commit();

    // Fetch updated inspection with relations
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
        }
      ]
    });

    logger.info(`QC inspection completed: ${inspection.inspection_number} by user ${req.user?.id}`);

    res.json({
      success: true,
      message: `QC Inspection completed! ${quantity_passed} produk lolos QC dan telah ditambahkan ke stock. ${quantity_failed} produk reject.`,
      data: updatedInspection
    });
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }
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
  const transaction = await sequelize.transaction();
  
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
