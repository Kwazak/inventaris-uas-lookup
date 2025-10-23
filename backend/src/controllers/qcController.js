const { QueryTypes } = require('sequelize');
const logger = require('../config/logger');

/**
 * Generate nomor inspeksi QC otomatis
 * Format: QC-YYYYMMDD-XXXX
 */
const generateInspectionNumber = async (factoryDb) => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const prefix = `QC-${year}${month}${day}`;

  // Cari nomor terakhir hari ini
  const lastInspections = await factoryDb.query(
    `SELECT inspection_number FROM qc_inspections WHERE inspection_number LIKE ? ORDER BY inspection_number DESC LIMIT 1`,
    { replacements: [`${prefix}%`], type: QueryTypes.SELECT }
  );

  let sequence = 1;
  if (lastInspections.length > 0) {
    const lastNumber = lastInspections[0].inspection_number.split('-')[2];
    sequence = parseInt(lastNumber) + 1;
  }

  return `${prefix}-${String(sequence).padStart(4, '0')}`;
};

/**
 * Kalkulasi status inspeksi berdasarkan hasil item
 */
const calculateInspectionStatus = (items) => {
  if (!items || items.length === 0) return 'pending';
  
  const passCount = items.filter(item => item.result === 'pass').length;
  const failCount = items.filter(item => item.result === 'fail').length;
  const totalCount = items.length;

  if (failCount === 0) return 'passed';
  if (passCount === 0) return 'failed';
  return 'partial';
};

/**
 * QC Standards Controller
 */

// GET /api/qc/standards - Get all QC standards
exports.getAllStandards = async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      item_type, 
      item_id, 
      is_active,
      search 
    } = req.query;

    const offset = (page - 1) * limit;
    const conditions = [];
    const params = [];

    if (item_type) {
      conditions.push('item_type = ?');
      params.push(item_type);
    }
    if (item_id) {
      conditions.push('item_id = ?');
      params.push(item_id);
    }
    if (is_active !== undefined) {
      conditions.push('is_active = ?');
      params.push(is_active === 'true' ? 1 : 0);
    }
    if (search) {
      conditions.push('(standard_code LIKE ? OR parameter_name LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Get count
    const countResult = await req.factoryDb.query(
      `SELECT COUNT(*) as total FROM qc_standards ${whereClause}`,
      { replacements: params, type: QueryTypes.SELECT }
    );
    const count = countResult[0].total;

    // Get standards
    const rows = await req.factoryDb.query(
      `SELECT * FROM qc_standards ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      { replacements: [...params, parseInt(limit), parseInt(offset)], type: QueryTypes.SELECT }
    );

    // Manually fetch material/product for each standard (polymorphic relationship)
    for (let standard of rows) {
      if (standard.item_type === 'material') {
        const materials = await req.factoryDb.query(
          `SELECT id, sku, name, unit FROM raw_materials WHERE id = ?`,
          { replacements: [standard.item_id], type: QueryTypes.SELECT }
        );
        standard.item = materials[0] || null;
      } else if (standard.item_type === 'product') {
        const products = await req.factoryDb.query(
          `SELECT id, sku, name FROM products WHERE id = ?`,
          { replacements: [standard.item_id], type: QueryTypes.SELECT }
        );
        standard.item = products[0] || null;
      }
    }

    res.json({
      success: true,
      data: {
        standards: rows,
        pagination: {
          total: count,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(count / limit)
        }
      }
    });
  } catch (error) {
    logger.error('Error getting QC standards:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil data standar QC',
      error: error.message
    });
  }
};

// GET /api/qc/standards/:id - Get QC standard by ID
exports.getStandardById = async (req, res) => {
  try {
    const { id } = req.params;

    const standards = await req.factoryDb.query(
      `SELECT * FROM qc_standards WHERE id = ?`,
      { replacements: [id], type: QueryTypes.SELECT }
    );

    if (standards.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Standar QC tidak ditemukan'
      });
    }

    const standard = standards[0];

    // Manually fetch material/product (polymorphic relationship)
    if (standard.item_type === 'material') {
      const materials = await req.factoryDb.query(
        `SELECT id, sku, name, unit FROM raw_materials WHERE id = ?`,
        { replacements: [standard.item_id], type: QueryTypes.SELECT }
      );
      standard.item = materials[0] || null;
    } else if (standard.item_type === 'product') {
      const products = await req.factoryDb.query(
        `SELECT id, sku, name FROM products WHERE id = ?`,
        { replacements: [standard.item_id], type: QueryTypes.SELECT }
      );
      standard.item = products[0] || null;
    }

    res.json({
      success: true,
      data: standard
    });
  } catch (error) {
    logger.error('Error getting QC standard by ID:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil data standar QC',
      error: error.message
    });
  }
};

// GET /api/qc/standards/:item_type/:item_id - Get standards for specific item
exports.getStandardsByItem = async (req, res) => {
  try {
    const { item_type, item_id } = req.params;

    const standards = await req.factoryDb.query(
      `SELECT * FROM qc_standards WHERE item_type = ? AND item_id = ? AND is_active = 1 ORDER BY parameter_name ASC`,
      { replacements: [item_type, item_id], type: QueryTypes.SELECT }
    );

    res.json({
      success: true,
      data: standards
    });
  } catch (error) {
    logger.error('Error getting QC standards by item:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil data standar QC',
      error: error.message
    });
  }
};

// POST /api/qc/standards - Create new QC standard
exports.createStandard = async (req, res) => {
  const transaction = await sequelize.transaction();
  
  try {
    const {
      standard_code,
      item_type,
      item_id,
      parameter_name,
      specification,
      min_value,
      max_value,
      target_value,
      unit,
      test_method,
      sampling_size,
      is_active,
      notes
    } = req.body;

    // Validasi item exists
    if (item_type === 'material') {
      const material = await Material.findByPk(item_id);
      if (!material) {
        await transaction.rollback();
        return res.status(404).json({
          success: false,
          message: 'Material tidak ditemukan'
        });
      }
    } else if (item_type === 'product') {
      const product = await Product.findByPk(item_id);
      if (!product) {
        await transaction.rollback();
        return res.status(404).json({
          success: false,
          message: 'Product tidak ditemukan'
        });
      }
    }

    // Check duplicate standard_code
    const existingStandard = await QCStandard.findOne({
      where: { standard_code }
    });

    if (existingStandard) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Kode standar sudah digunakan'
      });
    }

    const standard = await QCStandard.create({
      standard_code,
      item_type,
      item_id,
      parameter_name,
      specification,
      min_value,
      max_value,
      target_value,
      unit,
      test_method,
      sampling_size,
      is_active: is_active !== undefined ? is_active : true,
      notes
    }, { transaction });

    await transaction.commit();

    // Fetch with associations - manual fetch to avoid polymorphic issues
    const createdStandard = await QCStandard.findByPk(standard.id);
    
    // Manually attach item details
    if (createdStandard.item_type === 'material') {
      const material = await Material.findByPk(createdStandard.item_id, {
        attributes: ['id', 'sku', 'name', 'unit']
      });
      createdStandard.dataValues.item = material;
    } else if (createdStandard.item_type === 'product') {
      const product = await Product.findByPk(createdStandard.item_id, {
        attributes: ['id', 'sku', 'name']
      });
      createdStandard.dataValues.item = product;
    }

    logger.info(`QC standard created: ${standard_code} by user ${req.user?.id}`);

    res.status(201).json({
      success: true,
      message: 'Standar QC berhasil dibuat',
      data: createdStandard
    });
  } catch (error) {
    // Only rollback if transaction is still active
    if (!transaction.finished) {
      await transaction.rollback();
    }
    logger.error('Error creating QC standard:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal membuat standar QC',
      error: error.message
    });
  }
};

// PUT /api/qc/standards/:id - Update QC standard
exports.updateStandard = async (req, res) => {
  const transaction = await sequelize.transaction();
  
  try {
    const { id } = req.params;
    const {
      standard_code,
      parameter_name,
      specification,
      min_value,
      max_value,
      target_value,
      unit,
      test_method,
      sampling_size,
      is_active,
      notes
    } = req.body;

    const standard = await QCStandard.findByPk(id);

    if (!standard) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Standar QC tidak ditemukan'
      });
    }

    // Check duplicate standard_code if changed
    if (standard_code && standard_code !== standard.standard_code) {
      const existingStandard = await QCStandard.findOne({
        where: { 
          standard_code,
          id: { [Op.ne]: id }
        }
      });

      if (existingStandard) {
        await transaction.rollback();
        return res.status(400).json({
          success: false,
          message: 'Kode standar sudah digunakan'
        });
      }
    }

    await standard.update({
      standard_code: standard_code || standard.standard_code,
      parameter_name: parameter_name || standard.parameter_name,
      specification,
      min_value,
      max_value,
      target_value,
      unit,
      test_method,
      sampling_size,
      is_active: is_active !== undefined ? is_active : standard.is_active,
      notes
    }, { transaction });

    await transaction.commit();

    // Fetch with associations - manual fetch to avoid polymorphic issues
    const updatedStandard = await QCStandard.findByPk(id);
    
    // Manually attach item details
    if (updatedStandard.item_type === 'material') {
      const material = await Material.findByPk(updatedStandard.item_id, {
        attributes: ['id', 'sku', 'name', 'unit']
      });
      updatedStandard.dataValues.item = material;
    } else if (updatedStandard.item_type === 'product') {
      const product = await Product.findByPk(updatedStandard.item_id, {
        attributes: ['id', 'sku', 'name']
      });
      updatedStandard.dataValues.item = product;
    }

    logger.info(`QC standard updated: ${id} by user ${req.user?.id}`);

    res.json({
      success: true,
      message: 'Standar QC berhasil diperbarui',
      data: updatedStandard
    });
  } catch (error) {
    // Only rollback if transaction is still active
    if (!transaction.finished) {
      await transaction.rollback();
    }
    logger.error('Error updating QC standard:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal memperbarui standar QC',
      error: error.message
    });
  }
};

// DELETE /api/qc/standards/:id - Delete QC standard
exports.deleteStandard = async (req, res) => {
  const transaction = await sequelize.transaction();
  
  try {
    const { id } = req.params;

    const standard = await QCStandard.findByPk(id);

    if (!standard) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Standar QC tidak ditemukan'
      });
    }

    // Check if standard is used in any inspection
    const usedInspection = await QCInspectionItem.findOne({
      where: { standard_id: id }
    });

    if (usedInspection) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Standar QC tidak dapat dihapus karena sudah digunakan dalam inspeksi'
      });
    }

    await standard.destroy({ transaction });
    await transaction.commit();

    logger.info(`QC standard deleted: ${id} by user ${req.user?.id}`);

    res.json({
      success: true,
      message: 'Standar QC berhasil dihapus'
    });
  } catch (error) {
    await transaction.rollback();
    logger.error('Error deleting QC standard:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal menghapus standar QC',
      error: error.message
    });
  }
};

/**
 * QC Inspections Controller
 */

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

      // Manually fetch material/product (polymorphic relationship)
      if (inspection.item_type === 'material') {
        const materials = await req.factoryDb.query(
          `SELECT id, sku, name, unit FROM raw_materials WHERE id = ?`,
          { replacements: [inspection.item_id], type: QueryTypes.SELECT }
        );
        inspection.item = materials[0] || null;
      } else if (inspection.item_type === 'product') {
        const products = await req.factoryDb.query(
          `SELECT id, sku, name FROM products WHERE id = ?`,
          { replacements: [inspection.item_id], type: QueryTypes.SELECT }
        );
        inspection.item = products[0] || null;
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
    const inspections = await req.factoryDb.query(
      `SELECT * FROM qc_inspections WHERE id = ?`,
      { replacements: [id], type: QueryTypes.SELECT }
    );

    if (inspections.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Inspeksi QC tidak ditemukan'
      });
    }

    const inspection = inspections[0];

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

    // Get work order or purchase order if referenced
    if (inspection.reference_type === 'work_order' && inspection.reference_id) {
      const wos = await req.factoryDb.query(
        `SELECT id, wo_number, status FROM work_orders WHERE id = ?`,
        { replacements: [inspection.reference_id], type: QueryTypes.SELECT }
      );
      inspection.workOrder = wos[0] || null;
    } else if (inspection.reference_type === 'purchase_order' && inspection.reference_id) {
      const pos = await req.factoryDb.query(
        `SELECT id, po_number, status FROM purchase_orders WHERE id = ?`,
        { replacements: [inspection.reference_id], type: QueryTypes.SELECT }
      );
      inspection.purchaseOrder = pos[0] || null;
    }

    // Get inspection items with standards
    const items = await req.factoryDb.query(
      `SELECT ii.*, qs.id as standard_id, qs.standard_code, qs.specification, qs.test_method FROM qc_inspection_items ii LEFT JOIN qc_standards qs ON ii.standard_id = qs.id WHERE ii.inspection_id = ? ORDER BY ii.id`,
      { replacements: [id], type: QueryTypes.SELECT }
    );

    // Format items with nested standard
    inspection.items = items.map(item => ({
      id: item.id,
      inspection_id: item.inspection_id,
      standard_id: item.standard_id,
      parameter_name: item.parameter_name,
      measurement_value: item.measurement_value,
      measurement_unit: item.measurement_unit,
      result: item.result,
      notes: item.notes,
      standard: item.standard_id ? {
        id: item.standard_id,
        standard_code: item.standard_code,
        specification: item.specification,
        test_method: item.test_method
      } : null
    }));

    // Get defects with action takers
    const defects = await req.factoryDb.query(
      `SELECT * FROM qc_defects WHERE inspection_id = ? ORDER BY id`,
      { replacements: [id], type: QueryTypes.SELECT }
    );

    // Get action taker IDs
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

    // Format defects with action taker
    inspection.defects = defects.map(defect => ({
      ...defect,
      actionTaker: actionTakerMap[defect.action_taken_by] || null
    }));

    // Manually fetch material/product (polymorphic relationship)
    if (inspection.item_type === 'material') {
      const materials = await req.factoryDb.query(
        `SELECT id, sku, name, unit, stock FROM raw_materials WHERE id = ?`,
        { replacements: [inspection.item_id], type: QueryTypes.SELECT }
      );
      inspection.item = materials[0] || null;
    } else if (inspection.item_type === 'product') {
      const products = await req.factoryDb.query(
        `SELECT id, sku, name, stock FROM products WHERE id = ?`,
        { replacements: [inspection.item_id], type: QueryTypes.SELECT }
      );
      inspection.item = products[0] || null;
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
      items, // Array of inspection items
      defects // Array of defects (optional)
    } = req.body;

    const inspector_id = req.user.id;

    // Generate inspection number
    const inspection_number = await generateInspectionNumber(req.factoryDb);

    // Validasi item exists
    if (item_type === 'material') {
      const material = await Material.findByPk(item_id);
      if (!material) {
        await transaction.rollback();
        return res.status(404).json({
          success: false,
          message: 'Material tidak ditemukan'
        });
      }
    } else if (item_type === 'product') {
      const product = await Product.findByPk(item_id);
      if (!product) {
        await transaction.rollback();
        return res.status(404).json({
          success: false,
          message: 'Product tidak ditemukan'
        });
      }
    }

    // Hitung quantity passed/failed dari items
    let quantity_passed = 0;
    let quantity_failed = 0;

    if (items && items.length > 0) {
      const passCount = items.filter(item => item.result === 'pass').length;
      const failCount = items.filter(item => item.result === 'fail').length;
      const totalItems = items.length;

      // Proportional calculation
      quantity_passed = (passCount / totalItems) * quantity_inspected;
      quantity_failed = (failCount / totalItems) * quantity_inspected;
    }

    // Determine status
    const status = calculateInspectionStatus(items);

    // Create inspection
    const inspection = await QCInspection.create({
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
      notes
    }, { transaction });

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

    // Fetch complete inspection data - manual fetch to avoid polymorphic issues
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
    // Only rollback if transaction is still active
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

    const inspection = await QCInspection.findByPk(id);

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

    // Hitung ulang quantity passed/failed jika items diupdate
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
      // Delete existing items
      await QCInspectionItem.destroy({
        where: { inspection_id: id },
        transaction
      });

      // Create new items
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
      // Delete existing defects
      await QCDefect.destroy({
        where: { inspection_id: id },
        transaction
      });

      // Create new defects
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
          model: Material,
          as: 'material',
          attributes: ['id', 'sku', 'name', 'unit'],
          required: false
        },
        {
          model: Product,
          as: 'product',
          attributes: ['id', 'sku', 'name', 'unit'],
          required: false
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
    await transaction.rollback();
    logger.error('Error updating QC inspection:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal memperbarui inspeksi QC',
      error: error.message
    });
  }
};

// DELETE /api/qc/inspections/:id - Delete QC inspection
exports.deleteInspection = async (req, res) => {
  const transaction = await sequelize.transaction();
  
  try {
    const { id } = req.params;

    const inspection = await QCInspection.findByPk(id);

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

    // Delete akan cascade ke items dan defects karena foreign key
    await inspection.destroy({ transaction });
    await transaction.commit();

    logger.info(`QC inspection deleted: ${id} by user ${req.user?.id}`);

    res.json({
      success: true,
      message: 'Inspeksi QC berhasil dihapus'
    });
  } catch (error) {
    await transaction.rollback();
    logger.error('Error deleting QC inspection:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal menghapus inspeksi QC',
      error: error.message
    });
  }
};

// PATCH /api/qc/inspections/:id/approve - Approve/reject QC inspection
exports.approveInspection = async (req, res) => {
  const transaction = await sequelize.transaction();
  
  try {
    const { id } = req.params;
    const { approval_status, rejection_reason } = req.body;
    const approved_by = req.user.id;

    // Validasi approval_status
    if (!['approved', 'rejected'].includes(approval_status)) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Status approval harus approved atau rejected'
      });
    }

    // Validasi rejection_reason jika rejected
    if (approval_status === 'rejected' && !rejection_reason) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Alasan penolakan harus diisi'
      });
    }

    const inspection = await QCInspection.findByPk(id);

    if (!inspection) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Inspeksi QC tidak ditemukan'
      });
    }

    // Validasi: hanya pending yang bisa diapprove/reject
    if (inspection.approval_status !== 'pending') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Inspeksi QC sudah ${inspection.approval_status}`
      });
    }

    // Update approval status
    await inspection.update({
      approval_status,
      approved_by,
      approved_at: new Date(),
      rejection_reason: approval_status === 'rejected' ? rejection_reason : null
    }, { transaction });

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
          model: User,
          as: 'approver',
          attributes: ['id', 'full_name', 'email']
        }
      ]
    });

    logger.info(`QC inspection ${approval_status}: ${id} by user ${approved_by}`);

    res.json({
      success: true,
      message: `Inspeksi QC berhasil ${approval_status === 'approved' ? 'disetujui' : 'ditolak'}`,
      data: updatedInspection
    });
  } catch (error) {
    await transaction.rollback();
    logger.error('Error approving QC inspection:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal memproses approval inspeksi QC',
      error: error.message
    });
  }
};

// GET /api/qc/statistics - Get QC statistics
exports.getStatistics = async (req, res) => {
  try {
    const { start_date, end_date, item_type } = req.query;

    const conditions = [];
    const params = [];
    
    if (start_date && end_date) {
      conditions.push('inspection_date BETWEEN ? AND ?');
      params.push(start_date, end_date);
    }

    if (item_type) {
      conditions.push('item_type = ?');
      params.push(item_type);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Total inspections
    const totalResult = await req.factoryDb.query(
      `SELECT COUNT(*) as total FROM qc_inspections ${whereClause}`,
      { replacements: params, type: QueryTypes.SELECT }
    );
    const totalInspections = totalResult[0].total;

    // Inspections by status
    const inspectionsByStatus = await req.factoryDb.query(
      `SELECT status, COUNT(*) as count FROM qc_inspections ${whereClause} GROUP BY status`,
      { replacements: params, type: QueryTypes.SELECT }
    );

    // Inspections by approval status
    const inspectionsByApproval = await req.factoryDb.query(
      `SELECT approval_status, COUNT(*) as count FROM qc_inspections ${whereClause} GROUP BY approval_status`,
      { replacements: params, type: QueryTypes.SELECT }
    );

    // Defects by category - need to JOIN with inspections
    let defectsByCategory = [];
    if (whereClause) {
      defectsByCategory = await req.factoryDb.query(
        `SELECT d.defect_category, COUNT(d.id) as count FROM qc_defects d INNER JOIN qc_inspections i ON d.inspection_id = i.id ${whereClause} GROUP BY d.defect_category`,
        { replacements: params, type: QueryTypes.SELECT }
      );
    } else {
      defectsByCategory = await req.factoryDb.query(
        `SELECT defect_category, COUNT(id) as count FROM qc_defects GROUP BY defect_category`,
        { replacements: [], type: QueryTypes.SELECT }
      );
    }

    // Pass rate calculation
    const passedConditions = [...conditions, "status = 'passed'"];
    const passedParams = [...params, 'passed'];
    const passedWhereClause = `WHERE ${passedConditions.join(' AND ')}`;
    
    const passedResult = await req.factoryDb.query(
      `SELECT COUNT(*) as total FROM qc_inspections ${passedWhereClause}`,
      { replacements: passedParams, type: QueryTypes.SELECT }
    );
    const passedInspections = passedResult[0].total;
    const passRate = totalInspections > 0 
      ? ((passedInspections / totalInspections) * 100).toFixed(2)
      : 0;

    // Recent inspections
    const recentInspections = await req.factoryDb.query(
      `SELECT * FROM qc_inspections ${whereClause} ORDER BY inspection_date DESC LIMIT 10`,
      { replacements: params, type: QueryTypes.SELECT }
    );

    // Get inspector IDs
    const inspectorIds = [...new Set(recentInspections.map(r => r.inspector_id).filter(Boolean))];
    let inspectors = [];
    if (inspectorIds.length > 0) {
      inspectors = await req.authDb.query(
        `SELECT id, full_name FROM users WHERE id IN (${inspectorIds.map(() => '?').join(',')})`,
        { replacements: inspectorIds, type: QueryTypes.SELECT }
      );
    }
    const inspectorMap = {};
    inspectors.forEach(u => { inspectorMap[u.id] = u; });

    // Manually fetch material/product for recent inspections
    for (let inspection of recentInspections) {
      inspection.inspector = inspectorMap[inspection.inspector_id] || null;
      
      if (inspection.item_type === 'material') {
        const materials = await req.factoryDb.query(
          `SELECT id, sku, name, unit FROM raw_materials WHERE id = ?`,
          { replacements: [inspection.item_id], type: QueryTypes.SELECT }
        );
        inspection.item = materials[0] || null;
      } else if (inspection.item_type === 'product') {
        const products = await req.factoryDb.query(
          `SELECT id, sku, name FROM products WHERE id = ?`,
          { replacements: [inspection.item_id], type: QueryTypes.SELECT }
        );
        inspection.item = products[0] || null;
      }
    }

    res.json({
      success: true,
      data: {
        summary: {
          total_inspections: totalInspections,
          pass_rate: parseFloat(passRate),
          passed_count: passedInspections
        },
        by_status: inspectionsByStatus,
        by_approval: inspectionsByApproval,
        defects_by_category: defectsByCategory,
        recent_inspections: recentInspections
      }
    });
  } catch (error) {
    logger.error('Error getting QC statistics:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil statistik QC',
      error: error.message
    });
  }
};
