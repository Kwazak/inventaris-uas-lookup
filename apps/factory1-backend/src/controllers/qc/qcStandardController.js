const { QueryTypes } = require('sequelize');
const logger = require('../../config/logger');
// ⚠️  THIS FILE HAS BEEN AUTO-CONVERTED FROM SEQUELIZE TO RAW SQL
// ⚠️  MANUAL REVIEW AND TESTING REQUIRED
// ⚠️  All queries now use req.factoryDb.query()
// ⚠️  No factory_id filtering needed (database-level isolation)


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

    // Get standards with item names
    const rows = await req.factoryDb.query(
      `SELECT 
        s.*,
        CASE 
          WHEN s.item_type = 'material' THEN m.name
          WHEN s.item_type = 'product' THEN p.name
          ELSE NULL
        END as item_name,
        CASE 
          WHEN s.item_type = 'material' THEN m.sku
          WHEN s.item_type = 'product' THEN p.sku
          ELSE NULL
        END as item_sku
      FROM qc_standards s
      LEFT JOIN raw_materials m ON s.item_type = 'material' AND s.item_id = m.id
      LEFT JOIN products p ON s.item_type = 'product' AND s.item_id = p.id
      ${whereClause} 
      ORDER BY s.created_at DESC 
      LIMIT ${parseInt(limit)} OFFSET ${parseInt(offset)}`,
      { replacements: params, type: QueryTypes.SELECT }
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
    logger.error('Error getting QC standard:', error);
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
  const transaction = await req.factoryDb.transaction();
  
  try {
    // Check if batch creation with criteria array
    if (req.body.criteria) {
      const { item_type, item_id, criteria, standard_name } = req.body;
      
      // Validate item exists
      if (item_type === 'material') {
        const materials = await req.factoryDb.query(
          `SELECT id FROM raw_materials WHERE id = ?`,
          { replacements: [item_id], type: QueryTypes.SELECT, transaction }
        );
        if (materials.length === 0) {
          await transaction.rollback();
          return res.status(404).json({
            success: false,
            message: 'Material tidak ditemukan'
          });
        }
      } else if (item_type === 'product') {
        const products = await req.factoryDb.query(
          `SELECT id FROM products WHERE id = ?`,
          { replacements: [item_id], type: QueryTypes.SELECT, transaction }
        );
        if (products.length === 0) {
          await transaction.rollback();
          return res.status(404).json({
            success: false,
            message: 'Product tidak ditemukan'
          });
        }
      }
      
      // Parse criteria if it's a string
      const criteriaArray = typeof criteria === 'string' ? JSON.parse(criteria) : criteria;
      
      // Create multiple standards from criteria array
      const createdStandards = [];
      for (let i = 0; i < criteriaArray.length; i++) {
        const criterion = criteriaArray[i];
        const standard_code = `QCS-${item_type.toUpperCase()}-${item_id}-${Date.now()}-${i}`;
        
        const [result] = await req.factoryDb.query(
          `INSERT INTO qc_standards 
          (standard_code, item_type, item_id, parameter_name, specification, 
           min_value, max_value, target_value, unit, test_method, 
           sampling_size, is_active, notes, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
          { 
            replacements: [
              standard_code,
              item_type,
              item_id,
              criterion.name || criterion.parameter_name,
              criterion.specification,
              criterion.min_value || null,
              criterion.max_value || null,
              criterion.target_value || null,
              criterion.unit || null,
              criterion.test_method,
              criterion.sampling_size || 1,
              true,
              criterion.tolerance || criterion.notes || null
            ],
            type: QueryTypes.INSERT,
            transaction
          }
        );
        
        createdStandards.push({ id: result, standard_code });
      }
      
      await transaction.commit();
      
      logger.info(`Created ${createdStandards.length} QC standards for ${item_type} ${item_id}`);
      
      return res.status(201).json({
        success: true,
        message: `${createdStandards.length} standar QC berhasil dibuat`,
        data: createdStandards
      });
    }
    
    // Original single standard creation logic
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
      const materials = await req.factoryDb.query(
        `SELECT id FROM raw_materials WHERE id = ?`,
        { replacements: [item_id], type: QueryTypes.SELECT, transaction }
      );
      if (materials.length === 0) {
        await transaction.rollback();
        return res.status(404).json({
          success: false,
          message: 'Material tidak ditemukan'
        });
      }
    } else if (item_type === 'product') {
      const products = await req.factoryDb.query(
        `SELECT id FROM products WHERE id = ?`,
        { replacements: [item_id], type: QueryTypes.SELECT, transaction }
      );
      if (products.length === 0) {
        await transaction.rollback();
        return res.status(404).json({
          success: false,
          message: 'Product tidak ditemukan'
        });
      }
    }

    // Check duplicate standard_code
    const existingStandards = await req.factoryDb.query(
      `SELECT id FROM qc_standards WHERE standard_code = ?`,
      { replacements: [standard_code], type: QueryTypes.SELECT, transaction }
    );

    if (existingStandards.length > 0) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Kode standar sudah digunakan'
      });
    }

    const [result] = await req.factoryDb.query(
      `INSERT INTO qc_standards 
      (standard_code, item_type, item_id, parameter_name, specification, 
       min_value, max_value, target_value, unit, test_method, 
       sampling_size, is_active, notes, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      { 
        replacements: [
          standard_code, item_type, item_id, parameter_name, specification,
          min_value, max_value, target_value, unit, test_method,
          sampling_size, is_active !== undefined ? is_active : true, notes
        ],
        type: QueryTypes.INSERT,
        transaction
      }
    );

    await transaction.commit();

    // Fetch created standard
    const createdStandards = await req.factoryDb.query(
      `SELECT * FROM qc_standards WHERE id = ?`,
      { replacements: [result], type: QueryTypes.SELECT }
    );
    const createdStandard = createdStandards[0];
    
    // Manually attach item details
    if (createdStandard.item_type === 'material') {
      const materials = await req.factoryDb.query(
        `SELECT id, sku, name, unit FROM raw_materials WHERE id = ?`,
        { replacements: [createdStandard.item_id], type: QueryTypes.SELECT }
      );
      createdStandard.item = materials[0] || null;
    } else if (createdStandard.item_type === 'product') {
      const products = await req.factoryDb.query(
        `SELECT id, sku, name FROM products WHERE id = ?`,
        { replacements: [createdStandard.item_id], type: QueryTypes.SELECT }
      );
      createdStandard.item = products[0] || null;
    }

    logger.info(`QC standard created: ${standard_code} by user ${req.user?.id}`);

    res.status(201).json({
      success: true,
      message: 'Standar QC berhasil dibuat',
      data: createdStandard
    });
  } catch (error) {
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
  const transaction = await req.factoryDb.transaction();
  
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

    const standards = await req.factoryDb.query(
      `SELECT * FROM qc_standards WHERE id = ?`,
      { replacements: [id], type: QueryTypes.SELECT, transaction }
    );

    if (standards.length === 0) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Standar QC tidak ditemukan'
      });
    }

    const standard = standards[0];

    // Check duplicate standard_code if changed
    if (standard_code && standard_code !== standard.standard_code) {
      const existingStandards = await req.factoryDb.query(
        `SELECT id FROM qc_standards WHERE standard_code = ? AND id != ?`,
        { replacements: [standard_code, id], type: QueryTypes.SELECT, transaction }
      );

      if (existingStandards.length > 0) {
        await transaction.rollback();
        return res.status(400).json({
          success: false,
          message: 'Kode standar sudah digunakan'
        });
      }
    }

    await req.factoryDb.query(
      `UPDATE qc_standards 
       SET standard_code = ?, parameter_name = ?, specification = ?,
           min_value = ?, max_value = ?, target_value = ?,
           unit = ?, test_method = ?, sampling_size = ?,
           is_active = ?, notes = ?, updated_at = NOW()
       WHERE id = ?`,
      { 
        replacements: [
          standard_code || standard.standard_code,
          parameter_name || standard.parameter_name,
          specification,
          min_value,
          max_value,
          target_value,
          unit,
          test_method,
          sampling_size,
          is_active !== undefined ? is_active : standard.is_active,
          notes,
          id
        ],
        type: QueryTypes.UPDATE,
        transaction
      }
    );

    await transaction.commit();

    // Fetch updated standard
    const updatedStandards = await req.factoryDb.query(
      `SELECT * FROM qc_standards WHERE id = ?`,
      { replacements: [id], type: QueryTypes.SELECT }
    );
    const updatedStandard = updatedStandards[0];
    
    // Manually attach item details
    if (updatedStandard.item_type === 'material') {
      const materials = await req.factoryDb.query(
        `SELECT id, sku, name, unit FROM raw_materials WHERE id = ?`,
        { replacements: [updatedStandard.item_id], type: QueryTypes.SELECT }
      );
      updatedStandard.item = materials[0] || null;
    } else if (updatedStandard.item_type === 'product') {
      const products = await req.factoryDb.query(
        `SELECT id, sku, name FROM products WHERE id = ?`,
        { replacements: [updatedStandard.item_id], type: QueryTypes.SELECT }
      );
      updatedStandard.item = products[0] || null;
    }

    logger.info(`QC standard updated: ${id} by user ${req.user?.id}`);

    res.json({
      success: true,
      message: 'Standar QC berhasil diperbarui',
      data: updatedStandard
    });
  } catch (error) {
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
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { id } = req.params;

    const standards = await req.factoryDb.query(
      `SELECT * FROM qc_standards WHERE id = ?`,
      { replacements: [id], type: QueryTypes.SELECT, transaction }
    );

    if (standards.length === 0) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Standar QC tidak ditemukan'
      });
    }

    // Check if standard is used in any inspection
    const usedInspections = await req.factoryDb.query(
      `SELECT id FROM qc_inspection_items WHERE standard_id = ? LIMIT 1`,
      { replacements: [id], type: QueryTypes.SELECT, transaction }
    );

    if (usedInspections.length > 0) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Standar QC tidak dapat dihapus karena sudah digunakan dalam inspeksi'
      });
    }

    await req.factoryDb.query(
      `DELETE FROM qc_standards WHERE id = ?`,
      { replacements: [id], type: QueryTypes.DELETE, transaction }
    );
    
    await transaction.commit();

    logger.info(`QC standard deleted: ${id} by user ${req.user?.id}`);

    res.json({
      success: true,
      message: 'Standar QC berhasil dihapus'
    });
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }
    logger.error('Error deleting QC standard:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal menghapus standar QC',
      error: error.message
    });
  }
};
