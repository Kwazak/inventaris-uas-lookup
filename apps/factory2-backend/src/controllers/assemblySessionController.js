/**
 * Assembly Session Controller - Factory 2
 * Handles assembly process with MANDATORY batch scanning
 * Enforces traceability by requiring input batch scans before assembly completion
 */
const { v4: uuidv4 } = require('uuid');

const SESSION_STATUSES = ['pending', 'in_progress', 'completed', 'cancelled'];

/**
 * Generate session number: ASS-F2-{YYYYMMDD}-{SEQ}
 */
async function generateSessionNumber(db) {
  const today = new Date();
  const dateStr = today.toISOString().slice(0, 10).replace(/-/g, '');
  const prefix = `ASS-F2-${dateStr}`;

  const [rows] = await db.query(
    `SELECT MAX(CAST(SUBSTRING(session_number, LENGTH(?) + 2) AS UNSIGNED)) as max_seq 
     FROM assembly_sessions 
     WHERE session_number LIKE CONCAT(?, '-%')`,
    [prefix, prefix]
  );

  const nextSeq = (rows[0]?.max_seq || 0) + 1;
  return `${prefix}-${String(nextSeq).padStart(4, '0')}`;
}

/**
 * Start a new assembly session
 * Must specify what will be assembled and expected inputs
 */
const startSession = async (req, res) => {
  try {
    const db = req.factoryDb;
    const {
      work_order_id,
      assembly_order_id,
      output_product_id,
      output_product_sku,
      target_quantity,
      expected_inputs, // Array of { product_id, product_sku, quantity_per_unit }
      notes
    } = req.body;

    if (!target_quantity || !output_product_id) {
      return res.status(400).json({
        success: false,
        message: 'target_quantity and output_product_id are required'
      });
    }

    const session_number = await generateSessionNumber(db);
    const id = uuidv4();

    await db.query(
      `INSERT INTO assembly_sessions (
        id, session_number, work_order_id, assembly_order_id,
        output_product_id, output_product_sku, target_quantity,
        expected_inputs, status, operator_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, NOW())`,
      [
        id, session_number, work_order_id, assembly_order_id,
        output_product_id, output_product_sku, target_quantity,
        expected_inputs ? JSON.stringify(expected_inputs) : null,
        req.user?.id
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Assembly session started',
      data: {
        id,
        session_number,
        status: 'pending'
      }
    });
  } catch (error) {
    console.error('Error starting assembly session:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to start assembly session',
      error: error.message
    });
  }
};

/**
 * Get all assembly sessions
 */
const getSessions = async (req, res) => {
  try {
    const db = req.factoryDb;
    const { status, operator_id, page = 1, limit = 50 } = req.query;

    let query = `
      SELECT a.*,
        (SELECT COUNT(*) FROM assembly_input_scans WHERE session_id = a.id) as scan_count
      FROM assembly_sessions a
      WHERE 1=1
    `;
    const params = [];

    if (status) {
      query += ` AND a.status = ?`;
      params.push(status);
    }
    if (operator_id) {
      query += ` AND a.operator_id = ?`;
      params.push(operator_id);
    }

    query += ` ORDER BY a.created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), (parseInt(page) - 1) * parseInt(limit));

    const [sessions] = await db.query(query, params);

    res.json({
      success: true,
      data: sessions,
      pagination: { page: parseInt(page), limit: parseInt(limit) }
    });
  } catch (error) {
    console.error('Error fetching assembly sessions:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch assembly sessions',
      error: error.message
    });
  }
};

/**
 * Get session by ID with scanned inputs
 */
const getSessionById = async (req, res) => {
  try {
    const db = req.factoryDb;
    const { id } = req.params;

    const [sessions] = await db.query(
      `SELECT * FROM assembly_sessions WHERE id = ?`,
      [id]
    );

    if (sessions.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Assembly session not found'
      });
    }

    const [scans] = await db.query(
      `SELECT ais.*, b.batch_number 
       FROM assembly_input_scans ais
       LEFT JOIN batches b ON ais.batch_id = b.id
       WHERE ais.session_id = ?
       ORDER BY ais.scanned_at ASC`,
      [id]
    );

    const session = sessions[0];
    if (session.expected_inputs && typeof session.expected_inputs === 'string') {
      session.expected_inputs = JSON.parse(session.expected_inputs);
    }

    res.json({
      success: true,
      data: {
        ...session,
        input_scans: scans
      }
    });
  } catch (error) {
    console.error('Error fetching assembly session:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch assembly session',
      error: error.message
    });
  }
};

/**
 * Scan input batch - MANDATORY for traceability
 * Each input component must be scanned before assembly completion
 */
const scanInputBatch = async (req, res) => {
  const connection = await req.factoryDb.getConnection();
  try {
    await connection.beginTransaction();

    const { id } = req.params; // session id
    const {
      batch_id,
      batch_number, // Can scan by number if batch_id not known
      quantity_used,
      notes
    } = req.body;

    // Get session
    const [sessions] = await connection.query(
      `SELECT * FROM assembly_sessions WHERE id = ?`,
      [id]
    );

    if (sessions.length === 0) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: 'Assembly session not found'
      });
    }

    const session = sessions[0];
    if (session.status === 'completed' || session.status === 'cancelled') {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: 'Cannot scan inputs for completed or cancelled session'
      });
    }

    // Look up batch by ID or number
    let batchId = batch_id;
    if (!batchId && batch_number) {
      const [batches] = await connection.query(
        `SELECT id FROM batches WHERE batch_number = ?`,
        [batch_number]
      );
      if (batches.length > 0) {
        batchId = batches[0].id;
      }
    }

    if (!batchId) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: 'batch_id or valid batch_number required'
      });
    }

    // Verify batch exists and has sufficient quantity
    const [batches] = await connection.query(
      `SELECT * FROM batches WHERE id = ?`,
      [batchId]
    );

    if (batches.length === 0) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: 'Batch not found'
      });
    }

    const batch = batches[0];
    if (batch.current_quantity < quantity_used) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: `Insufficient batch quantity. Available: ${batch.current_quantity}`
      });
    }

    // Check if batch passed QC (for F1 transfers)
    if (batch.qc_status && batch.qc_status !== 'passed' && batch.qc_status !== 'partial') {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: 'Batch has not passed QC inspection'
      });
    }

    // Record the scan
    const scanId = uuidv4();
    await connection.query(
      `INSERT INTO assembly_input_scans (
        id, session_id, batch_id, product_id, product_sku,
        quantity_used, notes, scanned_by, scanned_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      [scanId, id, batchId, batch.product_id, batch.product_sku || null,
       quantity_used, notes, req.user?.id]
    );

    // Deduct from batch inventory
    await connection.query(
      `UPDATE batches SET current_quantity = current_quantity - ?, updated_at = NOW() WHERE id = ?`,
      [quantity_used, batchId]
    );

    // Record inventory movement
    await connection.query(
      `INSERT INTO batch_inventory (
        id, batch_id, movement_type, quantity, balance_after,
        reference_type, reference_id, notes, created_by, created_at
      ) VALUES (?, ?, 'OUT', ?, ?, 'assembly_session', ?, ?, ?, NOW())`,
      [uuidv4(), batchId, quantity_used, batch.current_quantity - quantity_used, id, 'Assembly input scan', req.user?.id]
    );

    // Update session status to in_progress if first scan
    if (session.status === 'pending') {
      await connection.query(
        `UPDATE assembly_sessions SET status = 'in_progress', started_at = NOW() WHERE id = ?`,
        [id]
      );
    }

    await connection.commit();

    res.json({
      success: true,
      message: 'Batch scanned successfully',
      data: {
        scan_id: scanId,
        batch_id: batchId,
        batch_number: batch.batch_number,
        quantity_used
      }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error scanning batch:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to scan batch',
      error: error.message
    });
  } finally {
    connection.release();
  }
};

/**
 * Complete assembly - creates output batch with genealogy links
 */
const completeAssembly = async (req, res) => {
  const connection = await req.factoryDb.getConnection();
  try {
    await connection.beginTransaction();

    const { id } = req.params;
    const {
      actual_quantity,
      notes
    } = req.body;

    // Get session with scans
    const [sessions] = await connection.query(
      `SELECT * FROM assembly_sessions WHERE id = ?`,
      [id]
    );

    if (sessions.length === 0) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: 'Assembly session not found'
      });
    }

    const session = sessions[0];
    if (session.status !== 'in_progress') {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: 'Session must be in_progress to complete'
      });
    }

    // Get input scans
    const [scans] = await connection.query(
      `SELECT * FROM assembly_input_scans WHERE session_id = ?`,
      [id]
    );

    if (scans.length === 0) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: 'At least one input batch must be scanned'
      });
    }

    // Generate output batch number dynamically based on batch type
    const today = new Date();
    const dateStr = today.toISOString().slice(0, 10).replace(/-/g, '');
    const prefix = `FG-F2-${dateStr}`;

    const [seqRows] = await connection.query(
      `SELECT MAX(CAST(SUBSTRING(batch_number, LENGTH(?) + 2) AS UNSIGNED)) as max_seq 
       FROM batches 
       WHERE batch_number LIKE CONCAT(?, '-%')`,
      [prefix, prefix]
    );

    const nextSeq = (seqRows[0]?.max_seq || 0) + 1;
    const outputBatchNumber = `${prefix}-${String(nextSeq).padStart(4, '0')}`;
    const outputBatchId = uuidv4();
    const finalQuantity = actual_quantity || session.target_quantity;

    // Create output batch
    await connection.query(
      `INSERT INTO batches (
        id, batch_number, batch_type, reference_type, reference_id,
        product_id, quantity, current_quantity, status, qc_status,
        created_by, created_at
      ) VALUES (?, ?, 'FG', 'assembly_session', ?, ?, ?, ?, 'active', 'pending', ?, NOW())`,
      [outputBatchId, outputBatchNumber, id, session.output_product_id, 
       finalQuantity, finalQuantity, req.user?.id]
    );

    // Create genealogy links from all input batches to output batch
    for (const scan of scans) {
      await connection.query(
        `INSERT INTO product_genealogy (
          id, parent_batch_id, child_batch_id, quantity_used,
          process_type, process_ref_id, created_at
        ) VALUES (?, ?, ?, ?, 'assembly', ?, NOW())`,
        [uuidv4(), scan.batch_id, outputBatchId, scan.quantity_used, id]
      );
    }

    // Update session
    await connection.query(
      `UPDATE assembly_sessions SET
        status = 'completed',
        actual_quantity = ?,
        output_batch_id = ?,
        completed_at = NOW(),
        notes = COALESCE(?, notes)
      WHERE id = ?`,
      [finalQuantity, outputBatchId, notes, id]
    );

    await connection.commit();

    res.json({
      success: true,
      message: 'Assembly completed successfully',
      data: {
        session_id: id,
        output_batch_id: outputBatchId,
        output_batch_number: outputBatchNumber,
        quantity: finalQuantity,
        input_batches_count: scans.length
      }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error completing assembly:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to complete assembly',
      error: error.message
    });
  } finally {
    connection.release();
  }
};

/**
 * Cancel assembly session
 */
const cancelSession = async (req, res) => {
  const connection = await req.factoryDb.getConnection();
  try {
    await connection.beginTransaction();

    const { id } = req.params;
    const { reason } = req.body;

    const [sessions] = await connection.query(
      `SELECT * FROM assembly_sessions WHERE id = ?`,
      [id]
    );

    if (sessions.length === 0) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: 'Assembly session not found'
      });
    }

    const session = sessions[0];
    if (session.status === 'completed') {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: 'Cannot cancel completed session'
      });
    }

    // Return consumed quantities back to batches
    const [scans] = await connection.query(
      `SELECT * FROM assembly_input_scans WHERE session_id = ?`,
      [id]
    );

    for (const scan of scans) {
      await connection.query(
        `UPDATE batches SET current_quantity = current_quantity + ? WHERE id = ?`,
        [scan.quantity_used, scan.batch_id]
      );

      // Record reversal in inventory
      await connection.query(
        `INSERT INTO batch_inventory (
          id, batch_id, movement_type, quantity, balance_after,
          reference_type, reference_id, notes, created_by, created_at
        ) VALUES (?, ?, 'IN', ?, 
          (SELECT current_quantity FROM batches WHERE id = ?),
          'assembly_cancel', ?, ?, ?, NOW())`,
        [uuidv4(), scan.batch_id, scan.quantity_used, scan.batch_id, id, 
         'Assembly cancelled - quantity returned', req.user?.id]
      );
    }

    // Update session
    await connection.query(
      `UPDATE assembly_sessions SET
        status = 'cancelled',
        notes = CONCAT(COALESCE(notes, ''), ' | Cancelled: ', COALESCE(?, 'No reason provided'))
      WHERE id = ?`,
      [reason, id]
    );

    await connection.commit();

    res.json({
      success: true,
      message: 'Assembly session cancelled',
      data: {
        session_id: id,
        batches_restored: scans.length
      }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error cancelling session:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to cancel session',
      error: error.message
    });
  } finally {
    connection.release();
  }
};

module.exports = {
  startSession,
  getSessions,
  getSessionById,
  scanInputBatch,
  completeAssembly,
  cancelSession
};
