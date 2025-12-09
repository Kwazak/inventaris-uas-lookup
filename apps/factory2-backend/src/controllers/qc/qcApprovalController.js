const { 
  QCInspection,
  User,
  sequelize
} = require('../../models');
const { QueryTypes } = require('sequelize');
const logger = require('../../config/logger');
// ⚠️  THIS FILE HAS BEEN AUTO-CONVERTED FROM SEQUELIZE TO RAW SQL
// ⚠️  MANUAL REVIEW AND TESTING REQUIRED
// ⚠️  All queries now use req.factoryDb.query()
// ⚠️  No factory_id filtering needed (database-level isolation)


// PATCH /api/qc/inspections/:id/approve - Approve/reject QC inspection
exports.approveInspection = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { id } = req.params;
    const { approval_status, rejection_reason } = req.body;
    
    // Get user ID - either from req.user (if auth middleware is present) or from a default
    const approved_by = req.user ? req.user.id : 1; // Default to user ID 1 for testing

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

    // Get inspection
    const [inspections] = await req.factoryDb.query(
      `SELECT * FROM qc_inspections WHERE id = ?`,
      { replacements: [id], type: QueryTypes.SELECT, transaction }
    );

    if (!inspections) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Inspeksi QC tidak ditemukan'
      });
    }

    // Validasi: hanya pending yang bisa diapprove/reject
    if (inspections.approval_status !== 'pending') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Inspeksi QC sudah ${inspections.approval_status}`
      });
    }

    // Update approval status
    await req.factoryDb.query(
      `UPDATE qc_inspections 
       SET approval_status = ?,
           approved_by = ?,
           approved_at = NOW(),
           rejection_reason = ?
       WHERE id = ?`,
      {
        replacements: [
          approval_status,
          approved_by,
          approval_status === 'rejected' ? rejection_reason : null,
          id
        ],
        type: QueryTypes.UPDATE,
        transaction
      }
    );

    // If approved, add passed items to raw materials (for transferred items)
    console.log('🔍 Approval status:', approval_status);
    console.log('🔍 Item type:', inspections.item_type);
    console.log('🔍 Full inspection:', JSON.stringify(inspections, null, 2));
    
    if (approval_status === 'approved' && inspections.item_type === 'material') {
      const qtyPassed = parseFloat(inspections.quantity_passed || 0);
      console.log('✅ Entering material processing, qty_passed:', qtyPassed, 'item_id:', inspections.item_id);
      
      if (qtyPassed > 0 && inspections.item_id) {
        logger.info(`Adding ${qtyPassed} units of material ${inspections.item_id} to raw materials`);
        
        // Check if this is from transfer (semi_finished product)
        const isFromTransfer = inspections.reference_type === 'transfer' && 
                               inspections.reference_number && 
                               inspections.reference_number.startsWith('TRF-');
        
        console.log('🔍 Is from transfer?', isFromTransfer);
        console.log('🔍 Reference type:', inspections.reference_type);
        console.log('🔍 Reference number:', inspections.reference_number);
        
        if (isFromTransfer) {
          // This is semi_finished from transfer - need to create new raw material entry
          logger.info(`Semi-finished from transfer detected, creating new raw material...`);
          
          // Get product details
          const [product] = await req.factoryDb.query(
            `SELECT id, sku, name, product_type FROM products WHERE id = ?`,
            { replacements: [inspections.item_id], type: QueryTypes.SELECT, transaction }
          );
          
          if (product) {
            // Generate new material SKU and name for F2
            const materialSku = `BB-${product.sku}`;
            const materialName = `Bahan Baku - ${product.name}`;
            
            // Check if material already exists with this SKU
            const [existingMaterial] = await req.factoryDb.query(
              `SELECT id, stock FROM raw_materials WHERE sku = ?`,
              { replacements: [materialSku], type: QueryTypes.SELECT, transaction }
            );
            
            if (existingMaterial) {
              // Update existing material stock
              await req.factoryDb.query(
                `UPDATE raw_materials 
                 SET stock = stock + ?,
                     updated_at = NOW()
                 WHERE id = ?`,
                {
                  replacements: [qtyPassed, existingMaterial.id],
                  type: QueryTypes.UPDATE,
                  transaction
                }
              );
              logger.info(`✅ Updated existing material ${existingMaterial.id} (${materialSku}) stock by +${qtyPassed}`);
            } else {
              // Create new raw material entry
              await req.factoryDb.query(
                `INSERT INTO raw_materials 
                 (sku, name, category, stock, min_stock, unit, unit_price, status, factory_id, created_at, updated_at)
                 VALUES (?, ?, 'Semi-Finished Transfer', ?, 100, 'pcs', 0, 'active', 2, NOW(), NOW())`,
                {
                  replacements: [materialSku, materialName, qtyPassed],
                  type: QueryTypes.INSERT,
                  transaction
                }
              );
              logger.info(`✅ Created new raw material: ${materialName} (${materialSku}) with stock ${qtyPassed}`);
            }
          } else {
            logger.warn(`Product ${inspections.item_id} not found, cannot create raw material`);
          }
        } else {
          // Regular material (not from transfer)
          // Check if material exists
          const [existingMaterial] = await req.factoryDb.query(
            `SELECT id, stock FROM raw_materials WHERE id = ?`,
            { replacements: [inspections.item_id], type: QueryTypes.SELECT, transaction }
          );

          if (existingMaterial) {
            // Update existing material stock
            await req.factoryDb.query(
              `UPDATE raw_materials 
               SET stock = stock + ?,
                   updated_at = NOW()
               WHERE id = ?`,
              {
                replacements: [qtyPassed, inspections.item_id],
                type: QueryTypes.UPDATE,
                transaction
              }
            );
            logger.info(`Updated material ${inspections.item_id} stock by +${qtyPassed}`);
          } else {
            logger.warn(`Material ${inspections.item_id} not found in raw_materials, cannot add stock`);
          }
        }
      }
    }

    await transaction.commit();

    // Fetch updated inspection
    const [updatedInspection] = await req.factoryDb.query(
      `SELECT 
        i.*,
        insp.full_name as inspector_name,
        insp.email as inspector_email,
        apr.full_name as approver_name,
        apr.email as approver_email
       FROM qc_inspections i
       LEFT JOIN users insp ON i.inspector_id = insp.id
       LEFT JOIN users apr ON i.approved_by = apr.id
       WHERE i.id = ?`,
      { replacements: [id], type: QueryTypes.SELECT }
    );

    logger.info(`QC inspection ${approval_status}: ${id} by user ${approved_by}`);

    res.json({
      success: true,
      message: `Inspeksi QC berhasil ${approval_status === 'approved' ? 'disetujui' : 'ditolak'}`,
      data: updatedInspection
    });
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }
    logger.error('Error approving QC inspection:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal memproses approval inspeksi QC',
      error: error.message
    });
  }
};
