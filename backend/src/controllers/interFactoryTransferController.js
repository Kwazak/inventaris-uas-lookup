const { QueryTypes } = require('sequelize');
const logger = require('../config/logger');

// Helper: Generate transfer number
const generateTransferNumber = async (factoryDb) => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const prefix = `IFT-${year}${month}${day}`;

  const lastTransfer = await factoryDb.query(
    `SELECT transfer_number FROM inter_factory_transfers 
     WHERE transfer_number LIKE ? 
     ORDER BY transfer_number DESC LIMIT 1`,
    { replacements: [`${prefix}%`], type: QueryTypes.SELECT }
  );

  let sequence = 1;
  if (lastTransfer.length > 0) {
    const lastSequence = parseInt(lastTransfer[0].transfer_number.split('-')[2]);
    sequence = lastSequence + 1;
  }

  return `${prefix}-${String(sequence).padStart(4, '0')}`;
};

// GET /api/inter-factory-transfers - Get all transfers
exports.getAllTransfers = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      status,
      from_factory_id,
      to_factory_id,
      item_type,
      search
    } = req.query;

    const offset = (page - 1) * limit;
    const conditions = [];
    const params = [];

    if (status) {
      conditions.push('t.status = ?');
      params.push(status);
    }
    if (from_factory_id) {
      conditions.push('t.from_factory_id = ?');
      params.push(from_factory_id);
    }
    if (to_factory_id) {
      conditions.push('t.to_factory_id = ?');
      params.push(to_factory_id);
    }
    if (item_type) {
      conditions.push('t.item_type = ?');
      params.push(item_type);
    }
    if (search) {
      conditions.push('t.transfer_number LIKE ?');
      params.push(`%${search}%`);
    }

    // Filter by user's factory
    const user = req.user;
    if (user.factory_id) {
      conditions.push('(t.from_factory_id = ? OR t.to_factory_id = ?)');
      params.push(user.factory_id, user.factory_id);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Get count
    const countResult = await req.factoryDb.query(
      `SELECT COUNT(*) as total FROM inter_factory_transfers t ${whereClause}`,
      { replacements: params, type: QueryTypes.SELECT }
    );
    const count = countResult[0].total;

    // Get transfers
    const rows = await req.factoryDb.query(
      `SELECT t.* FROM inter_factory_transfers t ${whereClause} ORDER BY t.requested_at DESC LIMIT ? OFFSET ?`,
      { replacements: [...params, parseInt(limit), parseInt(offset)], type: QueryTypes.SELECT }
    );

    // Get unique factory IDs
    const factoryIds = [...new Set([
      ...rows.map(r => r.from_factory_id),
      ...rows.map(r => r.to_factory_id)
    ].filter(Boolean))];

    // Get factories from auth database
    let factories = [];
    if (factoryIds.length > 0) {
      factories = await req.authDb.query(
        `SELECT id, code, name FROM factories WHERE id IN (${factoryIds.map(() => '?').join(',')})`,
        { replacements: factoryIds, type: QueryTypes.SELECT }
      );
    }
    const factoryMap = {};
    factories.forEach(f => { factoryMap[f.id] = f; });

    // Get unique user IDs
    const userIds = [...new Set([
      ...rows.map(r => r.requested_by),
      ...rows.map(r => r.approved_by)
    ].filter(Boolean))];

    // Get users from auth database
    let users = [];
    if (userIds.length > 0) {
      users = await req.authDb.query(
        `SELECT id, username, full_name FROM users WHERE id IN (${userIds.map(() => '?').join(',')})`,
        { replacements: userIds, type: QueryTypes.SELECT }
      );
    }
    const userMap = {};
    users.forEach(u => { userMap[u.id] = u; });

    // Attach relations and fetch items
    for (const transfer of rows) {
      transfer.fromFactory = factoryMap[transfer.from_factory_id] || null;
      transfer.toFactory = factoryMap[transfer.to_factory_id] || null;
      transfer.requester = userMap[transfer.requested_by] || null;
      transfer.approver = userMap[transfer.approved_by] || null;

      // Fetch item details
      if (transfer.item_type === 'material') {
        const materials = await req.factoryDb.query(
          `SELECT id, sku, name, unit FROM raw_materials WHERE id = ?`,
          { replacements: [transfer.item_id], type: QueryTypes.SELECT }
        );
        transfer.item = materials[0] || null;
      } else if (transfer.item_type === 'product') {
        const products = await req.factoryDb.query(
          `SELECT id, sku, name FROM products WHERE id = ?`,
          { replacements: [transfer.item_id], type: QueryTypes.SELECT }
        );
        transfer.item = products[0] || null;
      }
    }

    res.json({
      success: true,
      data: rows,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(count / limit),
        totalItems: count,
        itemsPerPage: parseInt(limit)
      }
    });
  } catch (error) {
    logger.error('Error getting transfers:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil data transfer',
      error: error.message
    });
  }
};

// GET /api/inter-factory-transfers/:id - Get transfer by ID
exports.getTransferById = async (req, res) => {
  try {
    const { id } = req.params;

    const rows = await req.factoryDb.query(
      `SELECT * FROM inter_factory_transfers WHERE id = ?`,
      { replacements: [id], type: QueryTypes.SELECT }
    );

    const transfer = rows[0];
    if (!transfer) {
      return res.status(404).json({
        success: false,
        message: 'Transfer tidak ditemukan'
      });
    }

    // Check access
    const user = req.user;
    if (user.factory_id && 
        transfer.from_factory_id !== user.factory_id && 
        transfer.to_factory_id !== user.factory_id) {
      return res.status(403).json({
        success: false,
        message: 'Akses ditolak'
      });
    }

    // Get factories from auth database
    const factoryIds = [transfer.from_factory_id, transfer.to_factory_id].filter(Boolean);
    let factories = [];
    if (factoryIds.length > 0) {
      factories = await req.authDb.query(
        `SELECT id, code, name FROM factories WHERE id IN (${factoryIds.map(() => '?').join(',')})`,
        { replacements: factoryIds, type: QueryTypes.SELECT }
      );
    }
    const factoryMap = {};
    factories.forEach(f => { factoryMap[f.id] = f; });

    transfer.fromFactory = factoryMap[transfer.from_factory_id] || null;
    transfer.toFactory = factoryMap[transfer.to_factory_id] || null;

    // Get users from auth database
    const userIds = [transfer.requested_by, transfer.approved_by].filter(Boolean);
    let users = [];
    if (userIds.length > 0) {
      users = await req.authDb.query(
        `SELECT id, username, full_name FROM users WHERE id IN (${userIds.map(() => '?').join(',')})`,
        { replacements: userIds, type: QueryTypes.SELECT }
      );
    }
    const userMap = {};
    users.forEach(u => { userMap[u.id] = u; });

    transfer.requester = userMap[transfer.requested_by] || null;
    transfer.approver = userMap[transfer.approved_by] || null;

    // Fetch item details
    if (transfer.item_type === 'material') {
      const materials = await req.factoryDb.query(
        `SELECT id, sku, name, unit, stock FROM raw_materials WHERE id = ?`,
        { replacements: [transfer.item_id], type: QueryTypes.SELECT }
      );
      transfer.item = materials[0] || null;
    } else if (transfer.item_type === 'product') {
      const products = await req.factoryDb.query(
        `SELECT id, sku, name, stock FROM products WHERE id = ?`,
        { replacements: [transfer.item_id], type: QueryTypes.SELECT }
      );
      transfer.item = products[0] || null;
    }

    res.json({
      success: true,
      data: transfer
    });
  } catch (error) {
    logger.error('Error getting transfer:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil data transfer',
      error: error.message
    });
  }
};

// POST /api/inter-factory-transfers - Create transfer request
exports.createTransfer = async (req, res) => {
  const transaction = await sequelize.transaction();

  try {
    const {
      from_factory_id,
      to_factory_id,
      item_type,
      item_id,
      quantity,
      request_notes
    } = req.body;

    const user = req.user;

    // Validate: requester must be from to_factory (the one requesting)
    if (user.factory_id && user.factory_id !== to_factory_id) {
      await transaction.rollback();
      return res.status(403).json({
        success: false,
        message: 'Anda hanya bisa membuat request untuk pabrik Anda sendiri'
      });
    }

    // Validate factories exist
    const [fromFactory, toFactory] = await Promise.all([
      Factory.findByPk(from_factory_id),
      Factory.findByPk(to_factory_id)
    ]);

    if (!fromFactory || !toFactory) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Pabrik tidak ditemukan'
      });
    }

    // Validate item exists
    let item, unit;
    if (item_type === 'material') {
      item = await Material.findByPk(item_id);
      unit = item?.unit;
    } else if (item_type === 'product') {
      item = await Product.findByPk(item_id);
      unit = 'pcs';
    }

    if (!item) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Item tidak ditemukan'
      });
    }

    // Generate transfer number
    const transfer_number = await generateTransferNumber();

    // Create transfer
    const transfer = await InterFactoryTransfer.create({
      transfer_number,
      from_factory_id,
      to_factory_id,
      item_type,
      item_id,
      quantity,
      unit,
      status: 'pending',
      requested_by: user.id,
      requested_at: new Date(),
      request_notes
    }, { transaction });

    await transaction.commit();

    // Fetch complete transfer data
    const completeTransfer = await InterFactoryTransfer.findByPk(transfer.id, {
      include: [
        { model: Factory, as: 'fromFactory', attributes: ['id', 'code', 'name'] },
        { model: Factory, as: 'toFactory', attributes: ['id', 'code', 'name'] },
        { model: User, as: 'requester', attributes: ['id', 'username', 'full_name'] }
      ]
    });

    completeTransfer.dataValues.item = {
      id: item.id,
      sku: item.sku,
      name: item.name,
      unit: unit
    };

    logger.info(`Transfer request created: ${transfer_number} by user ${user.id}`);

    res.status(201).json({
      success: true,
      message: 'Transfer request berhasil dibuat',
      data: completeTransfer
    });
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }
    logger.error('Error creating transfer:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal membuat transfer request',
      error: error.message
    });
  }
};

// PUT /api/inter-factory-transfers/:id/approve - Approve transfer
exports.approveTransfer = async (req, res) => {
  const transaction = await sequelize.transaction();

  try {
    const { id } = req.params;
    const { approval_notes } = req.body;
    const user = req.user;

    const transfer = await InterFactoryTransfer.findByPk(id, { transaction });

    if (!transfer) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Transfer tidak ditemukan'
      });
    }

    // Validate: approver must be from from_factory
    if (user.factory_id && user.factory_id !== transfer.from_factory_id) {
      await transaction.rollback();
      return res.status(403).json({
        success: false,
        message: 'Anda hanya bisa approve transfer dari pabrik Anda sendiri'
      });
    }

    // Validate status
    if (transfer.status !== 'pending') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Transfer tidak bisa diapprove (status: ${transfer.status})`
      });
    }

    // Check stock availability at source factory
    let item;
    if (transfer.item_type === 'material') {
      item = await Material.findOne({
        where: { id: transfer.item_id, factory_id: transfer.from_factory_id },
        transaction
      });
    } else if (transfer.item_type === 'product') {
      item = await Product.findOne({
        where: { id: transfer.item_id, factory_id: transfer.from_factory_id },
        transaction
      });
    }

    if (!item) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Item tidak ditemukan di pabrik sumber'
      });
    }

    if (item.stock < transfer.quantity) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Stok tidak cukup. Tersedia: ${item.stock}, Diminta: ${transfer.quantity}`
      });
    }

    // Update transfer status
    await transfer.update({
      status: 'approved',
      approved_by: user.id,
      approved_at: new Date(),
      approval_notes
    }, { transaction });

    await transaction.commit();

    // Fetch complete transfer data
    const completeTransfer = await InterFactoryTransfer.findByPk(id, {
      include: [
        { model: Factory, as: 'fromFactory', attributes: ['id', 'code', 'name'] },
        { model: Factory, as: 'toFactory', attributes: ['id', 'code', 'name'] },
        { model: User, as: 'requester', attributes: ['id', 'username', 'full_name'] },
        { model: User, as: 'approver', attributes: ['id', 'username', 'full_name'] }
      ]
    });

    logger.info(`Transfer approved: ${transfer.transfer_number} by user ${user.id}`);

    res.json({
      success: true,
      message: 'Transfer berhasil diapprove. Stock akan dipindahkan saat complete.',
      data: completeTransfer
    });
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }
    logger.error('Error approving transfer:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal approve transfer',
      error: error.message
    });
  }
};

// PUT /api/inter-factory-transfers/:id/reject - Reject transfer
exports.rejectTransfer = async (req, res) => {
  const transaction = await sequelize.transaction();

  try {
    const { id } = req.params;
    const { approval_notes } = req.body;
    const user = req.user;

    const transfer = await InterFactoryTransfer.findByPk(id, { transaction });

    if (!transfer) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Transfer tidak ditemukan'
      });
    }

    // Validate: only from_factory can reject
    if (user.factory_id && user.factory_id !== transfer.from_factory_id) {
      await transaction.rollback();
      return res.status(403).json({
        success: false,
        message: 'Anda hanya bisa reject transfer dari pabrik Anda sendiri'
      });
    }

    // Validate status
    if (transfer.status !== 'pending') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Transfer tidak bisa direject (status: ${transfer.status})`
      });
    }

    await transfer.update({
      status: 'rejected',
      approved_by: user.id,
      approved_at: new Date(),
      approval_notes
    }, { transaction });

    await transaction.commit();

    logger.info(`Transfer rejected: ${transfer.transfer_number} by user ${user.id}`);

    res.json({
      success: true,
      message: 'Transfer berhasil direject',
      data: transfer
    });
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }
    logger.error('Error rejecting transfer:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal reject transfer',
      error: error.message
    });
  }
};

// PUT /api/inter-factory-transfers/:id/complete - Complete transfer (move stock)
exports.completeTransfer = async (req, res) => {
  const transaction = await sequelize.transaction();

  try {
    const { id } = req.params;
    const user = req.user;

    const transfer = await InterFactoryTransfer.findByPk(id, { transaction });

    if (!transfer) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Transfer tidak ditemukan'
      });
    }

    // Validate status
    if (transfer.status !== 'approved') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Transfer harus approved dulu (status: ${transfer.status})`
      });
    }

    // Get item from source factory
    let sourceItem, destItem;
    if (transfer.item_type === 'material') {
      sourceItem = await Material.findOne({
        where: { id: transfer.item_id, factory_id: transfer.from_factory_id },
        transaction
      });
      destItem = await Material.findOne({
        where: { id: transfer.item_id, factory_id: transfer.to_factory_id },
        transaction
      });
    } else if (transfer.item_type === 'product') {
      sourceItem = await Product.findOne({
        where: { id: transfer.item_id, factory_id: transfer.from_factory_id },
        transaction
      });
      destItem = await Product.findOne({
        where: { id: transfer.item_id, factory_id: transfer.to_factory_id },
        transaction
      });
    }

    if (!sourceItem) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Item tidak ditemukan di pabrik sumber'
      });
    }

    // Check stock availability
    if (sourceItem.stock < transfer.quantity) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Stok tidak cukup. Tersedia: ${sourceItem.stock}, Diminta: ${transfer.quantity}`
      });
    }

    // Deduct stock from source
    await sourceItem.decrement('stock', { by: transfer.quantity, transaction });

    // Add stock to destination (if item exists in dest factory)
    if (destItem) {
      await destItem.increment('stock', { by: transfer.quantity, transaction });
    } else {
      // TODO: Create new item in destination factory or handle as needed
      logger.warn(`Item ${transfer.item_id} not found in destination factory ${transfer.to_factory_id}`);
    }

    // Update transfer status
    await transfer.update({
      status: 'completed',
      completed_at: new Date()
    }, { transaction });

    await transaction.commit();

    logger.info(`Transfer completed: ${transfer.transfer_number} - ${transfer.quantity} ${transfer.unit} moved from F${transfer.from_factory_id} to F${transfer.to_factory_id}`);

    res.json({
      success: true,
      message: 'Transfer selesai. Stock berhasil dipindahkan.',
      data: transfer
    });
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }
    logger.error('Error completing transfer:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal complete transfer',
      error: error.message
    });
  }
};

// PUT /api/inter-factory-transfers/:id/cancel - Cancel transfer
exports.cancelTransfer = async (req, res) => {
  try {
    const { id } = req.params;
    const user = req.user;

    const transfer = await InterFactoryTransfer.findByPk(id);

    if (!transfer) {
      return res.status(404).json({
        success: false,
        message: 'Transfer tidak ditemukan'
      });
    }

    // Only requester can cancel, and only if pending
    if (transfer.requested_by !== user.id) {
      return res.status(403).json({
        success: false,
        message: 'Hanya requester yang bisa cancel transfer'
      });
    }

    if (transfer.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: `Transfer tidak bisa dicancel (status: ${transfer.status})`
      });
    }

    await transfer.update({ status: 'cancelled' });

    logger.info(`Transfer cancelled: ${transfer.transfer_number} by user ${user.id}`);

    res.json({
      success: true,
      message: 'Transfer berhasil dicancel',
      data: transfer
    });
  } catch (error) {
    logger.error('Error cancelling transfer:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal cancel transfer',
      error: error.message
    });
  }
};
