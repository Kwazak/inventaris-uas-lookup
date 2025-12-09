const { QueryTypes } = require('sequelize');
const logger = require('../../config/logger');
const axios = require('axios');

const F1_BACKEND_URL = process.env.F1_BACKEND_URL || 'http://localhost:5001/api';

/**
 * POST /api/qc/inspections/:id/return-to-f1
 * Return failed items from F2 QC back to F1 for rework
 */
exports.returnToF1 = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { id } = req.params;
    const { 
      quantity_to_return, 
      reason, 
      notes,
      request_rework = true 
    } = req.body;

    // Validate input
    if (!quantity_to_return || quantity_to_return <= 0) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Quantity to return harus lebih dari 0'
      });
    }

    if (!reason) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Alasan return harus diisi'
      });
    }

    // Get QC inspection
    const [inspection] = await req.factoryDb.query(
      `SELECT * FROM qc_inspections WHERE id = ?`,
      { replacements: [id], type: QueryTypes.SELECT, transaction }
    );

    if (!inspection) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Inspeksi QC tidak ditemukan'
      });
    }

    // Validate inspection is approved and has failed items
    if (inspection.approval_status !== 'approved') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Hanya inspeksi yang sudah diapprove yang bisa di-return'
      });
    }

    const qtyFailed = parseFloat(inspection.quantity_failed || 0);
    if (qtyFailed <= 0) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Tidak ada item yang fail untuk di-return'
      });
    }

    if (quantity_to_return > qtyFailed) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Quantity to return (${quantity_to_return}) melebihi quantity failed (${qtyFailed})`
      });
    }

    // Check if item is from inter-factory transfer
    const transferRef = inspection.reference_id || inspection.reference_number;
    if (!transferRef || !transferRef.startsWith('TRF-')) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'QC inspection bukan dari inter-factory transfer, tidak bisa di-return ke F1'
      });
    }

    // Get material info from QC inspection
    // Note: item_id might reference F1 material ID, not F2
    // We use the inspection's item details for the return transfer
    const materialId = inspection.item_id;
    const materialUnit = inspection.unit || 'pcs';
    
    // Try to get material name from F2, otherwise use a default
    let materialName = `Material ID ${materialId} (from F1)`;
    const [material] = await req.factoryDb.query(
      `SELECT id, name, unit FROM raw_materials WHERE id = ?`,
      { replacements: [materialId], type: QueryTypes.SELECT, transaction }
    );

    if (material) {
      materialName = material.name;
    }

    // Create return transfer record in F2
    const returnNumber = `RTN-${Date.now()}`;
    const transferDate = new Date();

    await req.factoryDb.query(
      `INSERT INTO inter_factory_transfers 
       (transfer_number, from_factory, to_factory, transfer_date, status, 
        item_type, item_id, quantity, unit, reference_type, reference_id, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      {
        replacements: [
          returnNumber,
          2, // From F2
          1, // To F1
          transferDate,
          'pending_approval', // Need F1 approval to accept return
          'material',
          materialId,
          quantity_to_return,
          materialUnit,
          'qc_return',
          inspection.inspection_number,
          `${reason}\n${notes || ''}`
        ],
        type: QueryTypes.INSERT,
        transaction
      }
    );

    // Update QC inspection with return info
    await req.factoryDb.query(
      `UPDATE qc_inspections 
       SET return_status = ?,
           return_quantity = ?,
           return_transfer_number = ?,
           return_reason = ?,
           return_requested_at = NOW(),
           updated_at = NOW()
       WHERE id = ?`,
      {
        replacements: [
          'pending_approval',
          quantity_to_return,
          returnNumber,
          reason,
          id
        ],
        type: QueryTypes.UPDATE,
        transaction
      }
    );

    // Note: We don't reduce F2 stock here because the material might not exist in F2 raw_materials
    // (it could be a semi-finished product from F1 with different ID mapping)
    // The stock was never added to F2 for failed items anyway

    await transaction.commit();

    logger.info(`Return to F1 created: ${returnNumber} for ${quantity_to_return} units of material ${materialId}`);

    res.json({
      success: true,
      message: `Return request berhasil dibuat. Menunggu approval dari F1.`,
      data: {
        return_number: returnNumber,
        from_factory: 2,
        to_factory: 1,
        status: 'pending_approval',
        material: {
          id: materialId,
          name: materialName
        },
        quantity: quantity_to_return,
        unit: materialUnit,
        reason: reason,
        notes: notes,
        qc_inspection: inspection.inspection_number
      }
    });

  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }
    logger.error('Error creating return to F1:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal membuat return request ke F1',
      error: error.message
    });
  }
};

/**
 * GET /api/qc/inspections/:id/return-status
 * Check return to F1 status
 */
exports.getReturnStatus = async (req, res) => {
  try {
    const { id } = req.params;

    const [inspection] = await req.factoryDb.query(
      `SELECT 
        id, inspection_number, quantity_failed, 
        return_status, return_quantity, return_transfer_number, 
        return_reason, return_requested_at, return_approved_at
       FROM qc_inspections 
       WHERE id = ?`,
      { replacements: [id], type: QueryTypes.SELECT }
    );

    if (!inspection) {
      return res.status(404).json({
        success: false,
        message: 'Inspeksi QC tidak ditemukan'
      });
    }

    if (!inspection.return_status) {
      return res.json({
        success: true,
        message: 'Tidak ada return request untuk inspeksi ini',
        data: {
          has_return: false,
          quantity_failed: inspection.quantity_failed
        }
      });
    }

    // Get transfer details
    const [transfer] = await req.factoryDb.query(
      `SELECT * FROM inter_factory_transfers WHERE transfer_number = ?`,
      { replacements: [inspection.return_transfer_number], type: QueryTypes.SELECT }
    );

    res.json({
      success: true,
      data: {
        has_return: true,
        inspection_number: inspection.inspection_number,
        return_status: inspection.return_status,
        return_quantity: inspection.return_quantity,
        return_transfer_number: inspection.return_transfer_number,
        return_reason: inspection.return_reason,
        return_requested_at: inspection.return_requested_at,
        return_approved_at: inspection.return_approved_at,
        transfer: transfer
      }
    });

  } catch (error) {
    logger.error('Error getting return status:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil status return',
      error: error.message
    });
  }
};

/**
 * GET /api/qc/returns/pending
 * Get all pending return requests to F1
 */
exports.getPendingReturns = async (req, res) => {
  try {
    const returns = await req.factoryDb.query(
      `SELECT 
        i.id, i.inspection_number, i.return_status, i.return_quantity, 
        i.return_transfer_number, i.return_reason, i.return_requested_at,
        m.id as material_id, m.name as material_name, m.unit
       FROM qc_inspections i
       LEFT JOIN raw_materials m ON i.item_id = m.id
       WHERE i.return_status = 'pending_approval'
       ORDER BY i.return_requested_at DESC`,
      { type: QueryTypes.SELECT }
    );

    res.json({
      success: true,
      count: returns.length,
      data: returns
    });

  } catch (error) {
    logger.error('Error getting pending returns:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil pending returns',
      error: error.message
    });
  }
};

module.exports = exports;
