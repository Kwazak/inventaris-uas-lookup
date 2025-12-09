/**
 * Inter-Factory Return Controller - Factory 2
 * Handles returns from F2 back to F1 with disposition workflow
 * State Machine: pending → under_evaluation → decision_made → [repair_in_progress|scrapped|restocked|downgraded] → closed
 */
const { v4: uuidv4 } = require('uuid');

const VALID_STATUSES = [
  'pending',
  'under_evaluation',
  'decision_made',
  'repair_in_progress',
  'scrapped',
  'restocked',
  'downgraded',
  'closed'
];

const DISPOSITION_ACTIONS = [
  'repair',
  'scrap',
  'restock',
  'downgrade'
];

/**
 * Generate return number: RTN-F2-{YYYYMMDD}-{SEQ}
 */
async function generateReturnNumber(db) {
  const today = new Date();
  const dateStr = today.toISOString().slice(0, 10).replace(/-/g, '');
  const prefix = `RTN-F2-${dateStr}`;

  const [rows] = await db.query(
    `SELECT MAX(CAST(SUBSTRING(return_number, LENGTH(?) + 2) AS UNSIGNED)) as max_seq 
     FROM inter_factory_returns 
     WHERE return_number LIKE CONCAT(?, '-%')`,
    [prefix, prefix]
  );

  const nextSeq = (rows[0]?.max_seq || 0) + 1;
  return `${prefix}-${String(nextSeq).padStart(4, '0')}`;
}

/**
 * Create a new return request
 */
const createReturn = async (req, res) => {
  const connection = await req.factoryDb.getConnection();
  try {
    await connection.beginTransaction();

    const { items, reason, source_transfer_id, notes } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: 'items array is required and must not be empty'
      });
    }

    const return_number = await generateReturnNumber(connection);
    const returnId = uuidv4();

    await connection.query(
      `INSERT INTO inter_factory_returns (
        id, return_number, source_factory, destination_factory,
        source_transfer_id, reason, status, notes,
        created_by, created_at
      ) VALUES (?, ?, 2, 1, ?, ?, 'pending', ?, ?, NOW())`,
      [returnId, return_number, source_transfer_id, reason, notes, req.user?.id]
    );

    // Insert items
    for (const item of items) {
      const itemId = uuidv4();
      await connection.query(
        `INSERT INTO inter_factory_return_items (
          id, return_id, batch_id, product_id, product_sku,
          quantity, defect_category, defect_description,
          qc_inspection_id, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
        [
          itemId, returnId, item.batch_id, item.product_id, item.product_sku,
          item.quantity, item.defect_category, item.defect_description,
          item.qc_inspection_id
        ]
      );
    }

    // Log the initial status
    await connection.query(
      `INSERT INTO return_disposition_log (
        id, return_id, action, old_status, new_status,
        performed_by, notes, created_at
      ) VALUES (?, ?, 'create', NULL, 'pending', ?, 'Return request created', NOW())`,
      [uuidv4(), returnId, req.user?.id]
    );

    await connection.commit();

    res.status(201).json({
      success: true,
      message: 'Return request created successfully',
      data: {
        id: returnId,
        return_number,
        status: 'pending',
        items_count: items.length
      }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error creating return:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create return request',
      error: error.message
    });
  } finally {
    connection.release();
  }
};

/**
 * Get all returns with filtering
 */
const getReturns = async (req, res) => {
  try {
    const db = req.factoryDb;
    const { status, page = 1, limit = 50 } = req.query;

    let query = `
      SELECT ifr.*, 
        (SELECT COUNT(*) FROM inter_factory_return_items WHERE return_id = ifr.id) as item_count
      FROM inter_factory_returns ifr
      WHERE 1=1
    `;
    const params = [];

    if (status) {
      query += ` AND ifr.status = ?`;
      params.push(status);
    }

    query += ` ORDER BY ifr.created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), (parseInt(page) - 1) * parseInt(limit));

    const [returns] = await db.query(query, params);

    res.json({
      success: true,
      data: returns,
      pagination: { page: parseInt(page), limit: parseInt(limit) }
    });
  } catch (error) {
    console.error('Error fetching returns:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch returns',
      error: error.message
    });
  }
};

/**
 * Get return by ID with items and disposition log
 */
const getReturnById = async (req, res) => {
  try {
    const db = req.factoryDb;
    const { id } = req.params;

    const [returns] = await db.query(
      `SELECT * FROM inter_factory_returns WHERE id = ?`,
      [id]
    );

    if (returns.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Return not found'
      });
    }

    const [items] = await db.query(
      `SELECT * FROM inter_factory_return_items WHERE return_id = ?`,
      [id]
    );

    const [logs] = await db.query(
      `SELECT * FROM return_disposition_log WHERE return_id = ? ORDER BY created_at ASC`,
      [id]
    );

    res.json({
      success: true,
      data: {
        ...returns[0],
        items,
        disposition_logs: logs
      }
    });
  } catch (error) {
    console.error('Error fetching return:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch return',
      error: error.message
    });
  }
};

/**
 * Update return status (state machine)
 */
const updateStatus = async (req, res) => {
  const connection = await req.factoryDb.getConnection();
  try {
    await connection.beginTransaction();

    const { id } = req.params;
    const { new_status, notes } = req.body;

    if (!VALID_STATUSES.includes(new_status)) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: `Invalid status. Valid statuses: ${VALID_STATUSES.join(', ')}`
      });
    }

    const [returns] = await connection.query(
      `SELECT * FROM inter_factory_returns WHERE id = ?`,
      [id]
    );

    if (returns.length === 0) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: 'Return not found'
      });
    }

    const oldStatus = returns[0].status;

    // Update status
    await connection.query(
      `UPDATE inter_factory_returns SET status = ?, updated_at = NOW() WHERE id = ?`,
      [new_status, id]
    );

    // Log the status change
    await connection.query(
      `INSERT INTO return_disposition_log (
        id, return_id, action, old_status, new_status,
        performed_by, notes, created_at
      ) VALUES (?, ?, 'status_change', ?, ?, ?, ?, NOW())`,
      [uuidv4(), id, oldStatus, new_status, req.user?.id, notes]
    );

    await connection.commit();

    res.json({
      success: true,
      message: 'Return status updated',
      data: {
        id,
        old_status: oldStatus,
        new_status
      }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error updating return status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update return status',
      error: error.message
    });
  } finally {
    connection.release();
  }
};

/**
 * Make disposition decision on a return
 */
const makeDisposition = async (req, res) => {
  const connection = await req.factoryDb.getConnection();
  try {
    await connection.beginTransaction();

    const { id } = req.params;
    const { action, notes, item_dispositions } = req.body;

    if (!DISPOSITION_ACTIONS.includes(action)) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: `Invalid action. Valid actions: ${DISPOSITION_ACTIONS.join(', ')}`
      });
    }

    const [returns] = await connection.query(
      `SELECT * FROM inter_factory_returns WHERE id = ?`,
      [id]
    );

    if (returns.length === 0) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: 'Return not found'
      });
    }

    // Update individual item dispositions if provided
    if (item_dispositions && Array.isArray(item_dispositions)) {
      for (const itemDisp of item_dispositions) {
        await connection.query(
          `UPDATE inter_factory_return_items SET 
            disposition_action = ?, 
            disposition_notes = ?,
            updated_at = NOW()
          WHERE id = ? AND return_id = ?`,
          [itemDisp.action, itemDisp.notes, itemDisp.item_id, id]
        );
      }
    }

    // Update return status to decision_made
    await connection.query(
      `UPDATE inter_factory_returns SET 
        status = 'decision_made', 
        disposition_action = ?,
        disposition_notes = ?,
        disposition_by = ?,
        disposition_at = NOW(),
        updated_at = NOW()
      WHERE id = ?`,
      [action, notes, req.user?.id, id]
    );

    // Log disposition
    await connection.query(
      `INSERT INTO return_disposition_log (
        id, return_id, action, old_status, new_status,
        performed_by, notes, created_at
      ) VALUES (?, ?, ?, ?, 'decision_made', ?, ?, NOW())`,
      [uuidv4(), id, action, returns[0].status, req.user?.id, notes]
    );

    await connection.commit();

    res.json({
      success: true,
      message: 'Disposition decision recorded',
      data: {
        id,
        action,
        new_status: 'decision_made'
      }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error making disposition:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to make disposition',
      error: error.message
    });
  } finally {
    connection.release();
  }
};

/**
 * Execute disposition (actually perform the action)
 */
const executeDisposition = async (req, res) => {
  const connection = await req.factoryDb.getConnection();
  try {
    await connection.beginTransaction();

    const { id } = req.params;
    const { notes } = req.body;

    const [returns] = await connection.query(
      `SELECT * FROM inter_factory_returns WHERE id = ?`,
      [id]
    );

    if (returns.length === 0) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: 'Return not found'
      });
    }

    const returnData = returns[0];
    if (returnData.status !== 'decision_made') {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: 'Disposition decision must be made before execution'
      });
    }

    // Map action to execution status
    const actionToStatus = {
      'repair': 'repair_in_progress',
      'scrap': 'scrapped',
      'restock': 'restocked',
      'downgrade': 'downgraded'
    };

    const newStatus = actionToStatus[returnData.disposition_action] || 'closed';

    // Get items for processing
    const [items] = await connection.query(
      `SELECT * FROM inter_factory_return_items WHERE return_id = ?`,
      [id]
    );

    // Process based on disposition action
    if (returnData.disposition_action === 'scrap') {
      // Mark batches as scrapped
      for (const item of items) {
        if (item.batch_id) {
          await connection.query(
            `UPDATE batches SET status = 'scrapped', updated_at = NOW() WHERE id = ?`,
            [item.batch_id]
          );
        }
      }
    } else if (returnData.disposition_action === 'restock') {
      // Return to inventory - update batch quantities
      for (const item of items) {
        if (item.batch_id) {
          await connection.query(
            `UPDATE batches SET 
              current_quantity = current_quantity + ?,
              status = 'active',
              updated_at = NOW()
            WHERE id = ?`,
            [item.quantity, item.batch_id]
          );
        }
      }
    }

    // Update return status
    await connection.query(
      `UPDATE inter_factory_returns SET 
        status = ?,
        executed_by = ?,
        executed_at = NOW(),
        updated_at = NOW()
      WHERE id = ?`,
      [newStatus, req.user?.id, id]
    );

    // Log execution
    await connection.query(
      `INSERT INTO return_disposition_log (
        id, return_id, action, old_status, new_status,
        performed_by, notes, created_at
      ) VALUES (?, ?, 'execute', 'decision_made', ?, ?, ?, NOW())`,
      [uuidv4(), id, newStatus, req.user?.id, notes]
    );

    await connection.commit();

    res.json({
      success: true,
      message: 'Disposition executed successfully',
      data: {
        id,
        action: returnData.disposition_action,
        new_status: newStatus
      }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error executing disposition:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to execute disposition',
      error: error.message
    });
  } finally {
    connection.release();
  }
};

module.exports = {
  createReturn,
  getReturns,
  getReturnById,
  updateStatus,
  makeDisposition,
  executeDisposition
};
