/**
 * Receiving QC Controller - Factory 2
 * Handles QC inspection for items received from Factory 1
 * Implements blind spot protection - products cannot be sold until QC passed
 */
const { v4: uuidv4 } = require('uuid');

const INSPECTION_STATUSES = ['pending', 'in_progress', 'passed', 'failed', 'partial'];

/**
 * Generate QC number: RQC-F2-{YYYYMMDD}-{SEQ}
 */
async function generateQCNumber(db) {
  const today = new Date();
  const dateStr = today.toISOString().slice(0, 10).replace(/-/g, '');
  const prefix = `RQC-F2-${dateStr}`;

  const [rows] = await db.query(
    `SELECT MAX(CAST(SUBSTRING(qc_number, LENGTH(?) + 2) AS UNSIGNED)) as max_seq 
     FROM receiving_qc_inspections 
     WHERE qc_number LIKE CONCAT(?, '-%')`,
    [prefix, prefix]
  );

  const nextSeq = (rows[0]?.max_seq || 0) + 1;
  return `${prefix}-${String(nextSeq).padStart(4, '0')}`;
}

/**
 * Create a new receiving QC inspection
 * Automatically triggered when transfer is received
 */
const createInspection = async (req, res) => {
  try {
    const db = req.factoryDb;
    const {
      transfer_id,
      batch_id,
      product_id,
      product_sku,
      quantity_received,
      notes
    } = req.body;

    if (!transfer_id || !quantity_received) {
      return res.status(400).json({
        success: false,
        message: 'transfer_id and quantity_received are required'
      });
    }

    const qc_number = await generateQCNumber(db);
    const id = uuidv4();

    await db.query(
      `INSERT INTO receiving_qc_inspections (
        id, qc_number, transfer_id, batch_id, product_id, product_sku,
        quantity_received, quantity_passed, quantity_failed,
        status, notes, inspector_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, 'pending', ?, ?, NOW())`,
      [id, qc_number, transfer_id, batch_id, product_id, product_sku,
       quantity_received, notes, req.user?.id]
    );

    // Update batch status to indicate QC pending
    if (batch_id) {
      await db.query(
        `UPDATE batches SET qc_status = 'pending', updated_at = NOW() WHERE id = ?`,
        [batch_id]
      );
    }

    res.status(201).json({
      success: true,
      message: 'Receiving QC inspection created',
      data: {
        id,
        qc_number,
        status: 'pending'
      }
    });
  } catch (error) {
    console.error('Error creating QC inspection:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create QC inspection',
      error: error.message
    });
  }
};

/**
 * Get all QC inspections
 */
const getInspections = async (req, res) => {
  try {
    const db = req.factoryDb;
    const { status, transfer_id, page = 1, limit = 50 } = req.query;

    let query = `SELECT * FROM receiving_qc_inspections WHERE 1=1`;
    const params = [];

    if (status) {
      query += ` AND status = ?`;
      params.push(status);
    }
    if (transfer_id) {
      query += ` AND transfer_id = ?`;
      params.push(transfer_id);
    }

    query += ` ORDER BY created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), (parseInt(page) - 1) * parseInt(limit));

    const [inspections] = await db.query(query, params);

    res.json({
      success: true,
      data: inspections,
      pagination: { page: parseInt(page), limit: parseInt(limit) }
    });
  } catch (error) {
    console.error('Error fetching QC inspections:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch QC inspections',
      error: error.message
    });
  }
};

/**
 * Get QC inspection by ID
 */
const getInspectionById = async (req, res) => {
  try {
    const db = req.factoryDb;
    const { id } = req.params;

    const [inspections] = await db.query(
      `SELECT * FROM receiving_qc_inspections WHERE id = ?`,
      [id]
    );

    if (inspections.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'QC inspection not found'
      });
    }

    res.json({
      success: true,
      data: inspections[0]
    });
  } catch (error) {
    console.error('Error fetching QC inspection:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch QC inspection',
      error: error.message
    });
  }
};

/**
 * Update QC inspection (while in progress)
 */
const updateInspection = async (req, res) => {
  try {
    const db = req.factoryDb;
    const { id } = req.params;
    const {
      quantity_passed,
      quantity_failed,
      defect_categories,
      defect_notes,
      notes
    } = req.body;

    const [inspections] = await db.query(
      `SELECT * FROM receiving_qc_inspections WHERE id = ?`,
      [id]
    );

    if (inspections.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'QC inspection not found'
      });
    }

    const inspection = inspections[0];
    if (inspection.status === 'passed' || inspection.status === 'failed') {
      return res.status(400).json({
        success: false,
        message: 'Cannot update completed inspection'
      });
    }

    // Validate quantities
    const totalQC = (quantity_passed || 0) + (quantity_failed || 0);
    if (totalQC > inspection.quantity_received) {
      return res.status(400).json({
        success: false,
        message: 'Total QC quantity cannot exceed received quantity'
      });
    }

    await db.query(
      `UPDATE receiving_qc_inspections SET
        quantity_passed = COALESCE(?, quantity_passed),
        quantity_failed = COALESCE(?, quantity_failed),
        defect_categories = COALESCE(?, defect_categories),
        defect_notes = COALESCE(?, defect_notes),
        notes = COALESCE(?, notes),
        status = 'in_progress',
        updated_at = NOW()
      WHERE id = ?`,
      [quantity_passed, quantity_failed, 
       defect_categories ? JSON.stringify(defect_categories) : null,
       defect_notes, notes, id]
    );

    res.json({
      success: true,
      message: 'QC inspection updated'
    });
  } catch (error) {
    console.error('Error updating QC inspection:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update QC inspection',
      error: error.message
    });
  }
};

/**
 * Complete QC inspection
 */
const completeInspection = async (req, res) => {
  const connection = await req.factoryDb.getConnection();
  try {
    await connection.beginTransaction();

    const { id } = req.params;
    const {
      quantity_passed,
      quantity_failed,
      defect_categories,
      defect_notes,
      notes
    } = req.body;

    const [inspections] = await connection.query(
      `SELECT * FROM receiving_qc_inspections WHERE id = ?`,
      [id]
    );

    if (inspections.length === 0) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: 'QC inspection not found'
      });
    }

    const inspection = inspections[0];

    // Validate quantities
    const passed = quantity_passed ?? inspection.quantity_passed ?? 0;
    const failed = quantity_failed ?? inspection.quantity_failed ?? 0;
    const total = passed + failed;

    if (total !== inspection.quantity_received) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: 'Total inspected must equal received quantity'
      });
    }

    // Determine final status
    let finalStatus;
    if (failed === 0) {
      finalStatus = 'passed';
    } else if (passed === 0) {
      finalStatus = 'failed';
    } else {
      finalStatus = 'partial';
    }

    // Update inspection
    await connection.query(
      `UPDATE receiving_qc_inspections SET
        quantity_passed = ?,
        quantity_failed = ?,
        defect_categories = ?,
        defect_notes = ?,
        notes = COALESCE(?, notes),
        status = ?,
        completed_at = NOW(),
        updated_at = NOW()
      WHERE id = ?`,
      [passed, failed,
       defect_categories ? JSON.stringify(defect_categories) : inspection.defect_categories,
       defect_notes || inspection.defect_notes,
       notes, finalStatus, id]
    );

    // Update batch QC status
    if (inspection.batch_id) {
      await connection.query(
        `UPDATE batches SET 
          qc_status = ?,
          qc_passed_quantity = ?,
          qc_failed_quantity = ?,
          updated_at = NOW()
        WHERE id = ?`,
        [finalStatus, passed, failed, inspection.batch_id]
      );

      // Only passed quantity is available for sale
      if (finalStatus === 'partial' || finalStatus === 'passed') {
        // Update batch current_quantity to only the passed amount
        await connection.query(
          `UPDATE batches SET 
            current_quantity = ?,
            status = 'active'
          WHERE id = ?`,
          [passed, inspection.batch_id]
        );
      } else {
        // All failed - hold the batch
        await connection.query(
          `UPDATE batches SET status = 'qc_hold' WHERE id = ?`,
          [inspection.batch_id]
        );
      }
    }

    await connection.commit();

    res.json({
      success: true,
      message: 'QC inspection completed',
      data: {
        id,
        status: finalStatus,
        quantity_passed: passed,
        quantity_failed: failed
      }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error completing QC inspection:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to complete QC inspection',
      error: error.message
    });
  } finally {
    connection.release();
  }
};

/**
 * Check if batch has passed QC - BLIND SPOT PROTECTION
 * Call this before allowing sale/shipment
 */
const checkBatchQCStatus = async (req, res) => {
  try {
    const db = req.factoryDb;
    const { batch_id } = req.params;

    // Check from the view for easier query
    const [result] = await db.query(
      `SELECT * FROM v_qc_cleared_batches WHERE batch_id = ?`,
      [batch_id]
    );

    if (result.length === 0) {
      // Check if batch exists
      const [batch] = await db.query(
        `SELECT id, batch_number, qc_status FROM batches WHERE id = ?`,
        [batch_id]
      );

      if (batch.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Batch not found'
        });
      }

      return res.json({
        success: true,
        data: {
          batch_id,
          cleared_for_sale: false,
          qc_status: batch[0].qc_status,
          message: 'Batch has not passed QC inspection'
        }
      });
    }

    res.json({
      success: true,
      data: {
        batch_id,
        cleared_for_sale: true,
        ...result[0]
      }
    });
  } catch (error) {
    console.error('Error checking batch QC status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to check batch QC status',
      error: error.message
    });
  }
};

/**
 * Get QC cleared batches (ready for sale)
 */
const getQCClearedBatches = async (req, res) => {
  try {
    const db = req.factoryDb;
    const { product_id, page = 1, limit = 50 } = req.query;

    let query = `SELECT * FROM v_qc_cleared_batches WHERE 1=1`;
    const params = [];

    if (product_id) {
      query += ` AND product_id = ?`;
      params.push(product_id);
    }

    query += ` ORDER BY qc_completed_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), (parseInt(page) - 1) * parseInt(limit));

    const [batches] = await db.query(query, params);

    res.json({
      success: true,
      data: batches,
      pagination: { page: parseInt(page), limit: parseInt(limit) }
    });
  } catch (error) {
    console.error('Error fetching QC cleared batches:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch QC cleared batches',
      error: error.message
    });
  }
};

module.exports = {
  createInspection,
  getInspections,
  getInspectionById,
  updateInspection,
  completeInspection,
  checkBatchQCStatus,
  getQCClearedBatches
};
