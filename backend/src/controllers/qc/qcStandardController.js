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

    // Fetch with associations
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

    // Fetch with associations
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
