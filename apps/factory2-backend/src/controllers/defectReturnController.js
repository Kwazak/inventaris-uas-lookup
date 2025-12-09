const { QueryTypes } = require('sequelize');
const logger = require('../config/logger');
const databases = require('../config/database');

/**
 * POST /api/qc/defects/:id/return-to-f1
 * Create return transfer for defective items back to F1
 */
exports.createDefectReturn = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { id } = req.params;
    const { notes } = req.body;
    const userId = req.user?.id || 1;

    // Get defect details
    const [defect] = await req.factoryDb.query(
      `SELECT d.*, i.reference_number, i.reference_type, i.item_id, i.item_type
       FROM qc_defects d
       JOIN qc_inspections i ON d.inspection_id = i.id
       WHERE d.id = ?`,
      {
        replacements: [id],
        type: QueryTypes.SELECT,
        transaction
      }
    );

    if (!defect) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Defect not found'
      });
    }

    // Check if this defect is from inter-factory transfer
    if (defect.reference_type !== 'transfer') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'This defect is not from inter-factory transfer'
      });
    }

    // Check if already returned
    const [existingReturn] = await req.factoryDb.query(
      `SELECT id FROM inter_factory_transfers
       WHERE from_factory_id = 2
       AND to_factory_id = 1
       AND reference_type = 'defect_return'
       AND reference_id = ?`,
      {
        replacements: [id],
        type: QueryTypes.SELECT,
        transaction
      }
    );

    if (existingReturn) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Defect already has return transfer'
      });
    }

    // Generate transfer number
    const transferNumber = `RTN-${Date.now()}`;

    // Create return transfer (pending approval)
    const [result] = await req.factoryDb.query(
      `INSERT INTO inter_factory_transfers 
       (transfer_number, from_factory_id, to_factory_id, item_type, item_id, 
        quantity, unit, status, requested_by, requested_at, request_notes,
        reference_type, reference_id, created_at, updated_at)
       VALUES (?, 2, 1, ?, ?, ?, 'pcs', 'pending', ?, NOW(), ?, 'defect_return', ?, NOW(), NOW())`,
      {
        replacements: [
          transferNumber,
          defect.item_type || 'semi_finished',
          defect.item_id,
          defect.quantity,
          userId,
          notes || `Return defect: ${defect.defect_type} - ${defect.defect_category}`,
          id
        ],
        type: QueryTypes.INSERT,
        transaction
      }
    );

    const returnId = result;

    // Update defect with return transfer info
    await req.factoryDb.query(
      `UPDATE qc_defects 
       SET corrective_action = 'returned_to_f1',
           updated_at = NOW()
       WHERE id = ?`,
      {
        replacements: [id],
        type: QueryTypes.UPDATE,
        transaction
      }
    );

    await transaction.commit();

    logger.info(`✅ Defect return created: ${transferNumber} for defect ${id} (${defect.quantity} units)`);

    res.json({
      success: true,
      message: 'Return transfer created successfully',
      data: {
        transfer_id: returnId,
        transfer_number: transferNumber,
        quantity: defect.quantity,
        status: 'pending'
      }
    });

  } catch (error) {
    await transaction.rollback();
    logger.error('Error creating defect return:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * GET /api/qc/defects/returns
 * Get all defect returns (transfers from F2 to F1 with type defect_return)
 */
exports.getDefectReturns = async (req, res) => {
  try {
    const { status, limit = 100 } = req.query;

    let whereClause = `WHERE from_factory_id = 2 AND to_factory_id = 1 AND reference_type = 'defect_return'`;
    const replacements = [];

    if (status) {
      whereClause += ` AND status = ?`;
      replacements.push(status);
    }

    const [returns] = await req.factoryDb.query(
      `SELECT t.*, 
              p.sku, p.name as item_name,
              d.defect_type, d.defect_category
       FROM inter_factory_transfers t
       LEFT JOIN products p ON t.item_id = p.id
       LEFT JOIN qc_defects d ON t.reference_id = d.id
       ${whereClause}
       ORDER BY t.created_at DESC
       LIMIT ?`,
      {
        replacements: [...replacements, parseInt(limit)],
        type: QueryTypes.SELECT
      }
    );

    res.json({
      success: true,
      data: returns
    });

  } catch (error) {
    logger.error('Error getting defect returns:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * POST /api/qc/defects/returns/:id/approve
 * Approve defect return and generate surat jalan
 */
exports.approveDefectReturn = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { id } = req.params;
    const { approval_notes } = req.body;
    const userId = req.user?.id || 1;

    // Get return transfer
    const [transfer] = await req.factoryDb.query(
      `SELECT * FROM inter_factory_transfers WHERE id = ?`,
      {
        replacements: [id],
        type: QueryTypes.SELECT,
        transaction
      }
    );

    if (!transfer) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Return transfer not found'
      });
    }

    if (transfer.status !== 'pending') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Cannot approve transfer with status: ${transfer.status}`
      });
    }

    // Update transfer status to approved
    await req.factoryDb.query(
      `UPDATE inter_factory_transfers 
       SET status = 'approved',
           approved_by = ?,
           approved_at = NOW(),
           approval_notes = ?,
           updated_at = NOW()
       WHERE id = ?`,
      {
        replacements: [userId, approval_notes, id],
        type: QueryTypes.UPDATE,
        transaction
      }
    );

    await transaction.commit();

    logger.info(`✅ Defect return approved: ${transfer.transfer_number}`);

    res.json({
      success: true,
      message: 'Return transfer approved',
      data: {
        transfer_number: transfer.transfer_number,
        status: 'approved'
      }
    });

  } catch (error) {
    await transaction.rollback();
    logger.error('Error approving defect return:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * POST /api/qc/defects/returns/:id/ship
 * Ship defect return and generate surat jalan
 */
exports.shipDefectReturn = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { id } = req.params;
    const { driver_name, vehicle_number, shipping_notes } = req.body;
    const userId = req.user?.id || 1;

    // Get return transfer
    const [transfer] = await req.factoryDb.query(
      `SELECT t.*, p.sku, p.name as item_name, d.defect_type, d.defect_category
       FROM inter_factory_transfers t
       LEFT JOIN products p ON t.item_id = p.id
       LEFT JOIN qc_defects d ON t.reference_id = d.id
       WHERE t.id = ?`,
      {
        replacements: [id],
        type: QueryTypes.SELECT,
        transaction
      }
    );

    if (!transfer) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Return transfer not found'
      });
    }

    if (transfer.status !== 'approved') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Cannot ship transfer with status: ${transfer.status}`
      });
    }

    // Reduce stock in F2
    await req.factoryDb.query(
      `UPDATE products 
       SET stock = stock - ?,
           updated_at = NOW()
       WHERE id = ?`,
      {
        replacements: [transfer.quantity, transfer.item_id],
        type: QueryTypes.UPDATE,
        transaction
      }
    );

    // Update transfer status to shipped
    await req.factoryDb.query(
      `UPDATE inter_factory_transfers 
       SET status = 'shipped',
           shipped_by = ?,
           shipped_at = NOW(),
           quantity_shipped = ?,
           shipping_notes = ?,
           driver_name = ?,
           vehicle_number = ?,
           updated_at = NOW()
       WHERE id = ?`,
      {
        replacements: [
          userId,
          transfer.quantity,
          shipping_notes,
          driver_name,
          vehicle_number,
          id
        ],
        type: QueryTypes.UPDATE,
        transaction
      }
    );

    // Sync to F1 database
    try {
      await databases.factory1.query(
        `UPDATE inter_factory_transfers 
         SET status = 'shipped',
             shipped_by = ?,
             shipped_at = NOW(),
             quantity_shipped = ?,
             shipping_notes = ?,
             driver_name = ?,
             vehicle_number = ?,
             updated_at = NOW()
         WHERE transfer_number = ?`,
        {
          replacements: [
            userId,
            transfer.quantity,
            shipping_notes,
            driver_name,
            vehicle_number,
            transfer.transfer_number
          ],
          type: QueryTypes.UPDATE
        }
      );
      logger.info(`✅ Defect return synced to F1: ${transfer.transfer_number}`);
    } catch (syncError) {
      logger.error('Failed to sync to F1:', syncError.message);
    }

    await transaction.commit();

    // Generate surat jalan data
    const suratJalan = {
      nomor_surat: transfer.transfer_number,
      tanggal: new Date().toLocaleDateString('id-ID'),
      dari: 'Factory 2 - Retail Hub',
      tujuan: 'Factory 1 - Manufacturing Hub',
      pengirim: 'Admin F2',
      driver_name: driver_name || '-',
      vehicle_number: vehicle_number || '-',
      items: [{
        nama_barang: transfer.item_name,
        sku: transfer.sku,
        quantity: transfer.quantity,
        unit: transfer.unit,
        keterangan: `Return Defect: ${transfer.defect_type} (${transfer.defect_category})`
      }],
      notes: shipping_notes || transfer.request_notes,
      defect_info: {
        type: transfer.defect_type,
        category: transfer.defect_category,
        quantity: transfer.quantity
      }
    };

    logger.info(`✅ Defect return shipped: ${transfer.transfer_number} - Stock reduced by ${transfer.quantity}`);

    res.json({
      success: true,
      message: 'Return transfer shipped successfully',
      data: {
        transfer_number: transfer.transfer_number,
        status: 'shipped',
        surat_jalan: suratJalan
      }
    });

  } catch (error) {
    await transaction.rollback();
    logger.error('Error shipping defect return:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};
