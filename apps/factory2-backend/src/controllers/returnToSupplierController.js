// Controller for Return to Supplier functionality
// Handles returning defective materials back to suppliers

const { QueryTypes } = require('sequelize');

/**
 * Generate return note number
 * Format: RN-YYYYMMDD-XXXX
 */
function generateReturnNumber() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  return `RN-${year}${month}${day}-${random}`;
}

/**
 * Create return to supplier
 * POST /api/return-to-supplier
 */
exports.createReturn = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const {
      defect_id,
      material_id,
      supplier_id,
      quantity,
      reason,
      notes
    } = req.body;

    const created_by = req.user?.id || 1;

    // Validate required fields
    if (!defect_id || !material_id || !supplier_id || !quantity) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'defect_id, material_id, supplier_id, and quantity are required'
      });
    }

    // Verify defect exists
    const [defect] = await req.factoryDb.query(
      `SELECT * FROM qc_defects WHERE id = ?`,
      { replacements: [defect_id], type: QueryTypes.SELECT, transaction }
    );

    if (!defect) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Defect not found'
      });
    }

    // Verify material exists
    const [material] = await req.factoryDb.query(
      `SELECT * FROM raw_materials WHERE id = ?`,
      { replacements: [material_id], type: QueryTypes.SELECT, transaction }
    );

    if (!material) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Material not found'
      });
    }

    // Verify supplier exists
    const [supplier] = await req.factoryDb.query(
      `SELECT * FROM suppliers WHERE id = ?`,
      { replacements: [supplier_id], type: QueryTypes.SELECT, transaction }
    );

    if (!supplier) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Supplier not found'
      });
    }

    // Check if quantity is available in stock
    if (material.stock < quantity) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Insufficient stock. Available: ${material.stock}, requested return: ${quantity}`
      });
    }

    // Generate return number
    const return_number = generateReturnNumber();

    // Create return record
    const [result] = await req.factoryDb.query(
      `INSERT INTO return_to_supplier 
       (return_number, defect_id, material_id, supplier_id, quantity, reason, notes, 
        status, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, NOW())`,
      {
        replacements: [
          return_number,
          defect_id,
          material_id,
          supplier_id,
          quantity,
          reason,
          notes,
          created_by
        ],
        type: QueryTypes.INSERT,
        transaction
      }
    );

    const returnId = result;

    // Update defect status to returned_to_supplier
    await req.factoryDb.query(
      `UPDATE qc_defects 
       SET status = 'returned_to_supplier', 
           corrective_action = 'Return to supplier for replacement',
           action_taken_by = ?,
           action_taken_at = NOW()
       WHERE id = ?`,
      {
        replacements: [created_by, defect_id],
        type: QueryTypes.UPDATE,
        transaction
      }
    );

    // Deduct stock from material
    await req.factoryDb.query(
      `UPDATE raw_materials 
       SET stock = stock - ? 
       WHERE id = ?`,
      {
        replacements: [quantity, material_id],
        type: QueryTypes.UPDATE,
        transaction
      }
    );

    // Create stock log
    await req.factoryDb.query(
      `INSERT INTO stock_logs 
       (item_type, item_id, transaction_type, quantity, reference_type, reference_id, 
        notes, created_by, created_at)
       VALUES ('material', ?, 'return_to_supplier', ?, 'return_note', ?, ?, ?, NOW())`,
      {
        replacements: [
          material_id,
          -quantity, // Negative for return
          returnId,
          `Return to supplier: ${return_number}`,
          created_by
        ],
        type: QueryTypes.INSERT,
        transaction
      }
    );

    await transaction.commit();

    res.status(201).json({
      success: true,
      message: 'Return to supplier created successfully',
      data: {
        id: returnId,
        return_number,
        material_id,
        supplier_id,
        quantity,
        status: 'pending'
      }
    });

  } catch (error) {
    await transaction.rollback();
    console.error('Error creating return to supplier:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create return to supplier',
      error: error.message
    });
  }
};

/**
 * Get all returns to supplier
 * GET /api/return-to-supplier
 */
exports.getReturns = async (req, res) => {
  try {
    const { status, supplier_id, page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    const conditions = [];
    const params = [];

    if (status) {
      conditions.push('rts.status = ?');
      params.push(status);
    }
    if (supplier_id) {
      conditions.push('rts.supplier_id = ?');
      params.push(supplier_id);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Get count
    const countResult = await req.factoryDb.query(
      `SELECT COUNT(*) as total FROM return_to_supplier rts ${whereClause}`,
      { replacements: params, type: QueryTypes.SELECT }
    );
    const total = countResult[0].total;

    // Get returns with details
    const returns = await req.factoryDb.query(
      `SELECT 
         rts.*,
         rm.sku as material_sku,
         rm.name as material_name,
         rm.unit as unit,
         s.name as supplier_name,
         s.contact as supplier_contact,
         s.address as supplier_address,
         d.defect_code,
         d.defect_category
       FROM return_to_supplier rts
       LEFT JOIN raw_materials rm ON rts.material_id = rm.id
       LEFT JOIN suppliers s ON rts.supplier_id = s.id
       LEFT JOIN qc_defects d ON rts.defect_id = d.id
       ${whereClause}
       ORDER BY rts.created_at DESC
       LIMIT ? OFFSET ?`,
      {
        replacements: [...params, parseInt(limit), parseInt(offset)],
        type: QueryTypes.SELECT
      }
    );

    res.json({
      success: true,
      data: {
        returns,
        pagination: {
          total,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(total / limit)
        }
      }
    });

  } catch (error) {
    console.error('Error getting returns:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get returns',
      error: error.message
    });
  }
};

/**
 * Update return status
 * PATCH /api/return-to-supplier/:id
 */
exports.updateReturnStatus = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { id } = req.params;
    const { status, notes } = req.body;
    const updated_by = req.user?.id || 1;

    // Validate status
    const validStatuses = ['pending', 'approved', 'shipped', 'received_by_supplier', 'resolved', 'cancelled'];
    if (!validStatuses.includes(status)) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Invalid status. Must be one of: ${validStatuses.join(', ')}`
      });
    }

    // Get return record
    const [returnRecord] = await req.factoryDb.query(
      `SELECT * FROM return_to_supplier WHERE id = ?`,
      { replacements: [id], type: QueryTypes.SELECT, transaction }
    );

    if (!returnRecord) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Return record not found'
      });
    }

    // Update return status
    await req.factoryDb.query(
      `UPDATE return_to_supplier 
       SET status = ?, notes = ?, updated_at = NOW()
       WHERE id = ?`,
      {
        replacements: [status, notes, id],
        type: QueryTypes.UPDATE,
        transaction
      }
    );

    // If resolved, update defect status
    if (status === 'resolved') {
      await req.factoryDb.query(
        `UPDATE qc_defects 
         SET status = 'closed'
         WHERE id = ?`,
        {
          replacements: [returnRecord.defect_id],
          type: QueryTypes.UPDATE,
          transaction
        }
      );
    }

    await transaction.commit();

    res.json({
      success: true,
      message: `Return status updated to ${status}`,
      data: { id, status }
    });

  } catch (error) {
    await transaction.rollback();
    console.error('Error updating return status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update return status',
      error: error.message
    });
  }
};

/**
 * Upload delivery note for return
 * POST /api/return-to-supplier/:id/upload-document
 */
exports.uploadDeliveryNote = async (req, res) => {
  const transaction = await req.factoryDb.transaction();

  try {
    const { id } = req.params;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded'
      });
    }

    // Check if return record exists
    const [returnRecord] = await req.factoryDb.query(
      `SELECT * FROM return_to_supplier WHERE id = ?`,
      { replacements: [id], type: QueryTypes.SELECT, transaction }
    );

    if (!returnRecord) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Return record not found'
      });
    }

    const delivery_note_url = `/uploads/delivery-notes/${req.file.filename}`;

    // Update return with delivery note URL
    await req.factoryDb.query(
      `UPDATE return_to_supplier 
       SET delivery_note_url = ?, updated_at = NOW()
       WHERE id = ?`,
      {
        replacements: [delivery_note_url, id],
        type: QueryTypes.UPDATE,
        transaction
      }
    );

    await transaction.commit();

    console.log(`Delivery note uploaded for return ${id}: ${delivery_note_url}`);

    res.json({
      success: true,
      message: 'Delivery note uploaded successfully',
      data: {
        id,
        delivery_note_url,
        filename: req.file.originalname
      }
    });

  } catch (error) {
    await transaction.rollback();
    console.error('Error uploading delivery note:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to upload delivery note',
      error: error.message
    });
  }
};

/**
 * Ship return to supplier (approve and ship in one action)
 * PUT /api/return-to-supplier/:id/ship
 */
exports.shipReturn = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { id } = req.params;
    const shipped_by = req.user?.id || 1;

    // Get return record
    const [returnRecord] = await req.factoryDb.query(
      `SELECT * FROM return_to_supplier WHERE id = ?`,
      { replacements: [id], type: QueryTypes.SELECT, transaction }
    );

    if (!returnRecord) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Return record not found'
      });
    }

    if (returnRecord.status !== 'pending' && returnRecord.status !== 'approved') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Cannot ship return with status: ${returnRecord.status}`
      });
    }

    // Update status to shipped with timestamp
    await req.factoryDb.query(
      `UPDATE return_to_supplier 
       SET status = 'shipped', 
           shipped_at = NOW(), 
           shipped_by = ?,
           updated_at = NOW()
       WHERE id = ?`,
      {
        replacements: [shipped_by, id],
        type: QueryTypes.UPDATE,
        transaction
      }
    );

    await transaction.commit();

    console.log(`Return ${id} shipped to supplier at ${new Date().toISOString()}`);

    res.json({
      success: true,
      message: 'Return shipped to supplier successfully',
      data: {
        id,
        status: 'shipped',
        shipped_at: new Date().toISOString(),
        shipped_by
      }
    });

  } catch (error) {
    await transaction.rollback();
    console.error('Error shipping return:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to ship return',
      error: error.message
    });
  }
};

module.exports = {
  createReturn: exports.createReturn,
  getReturns: exports.getReturns,
  updateReturnStatus: exports.updateReturnStatus,
  uploadDeliveryNote: exports.uploadDeliveryNote,
  shipReturn: exports.shipReturn
};
