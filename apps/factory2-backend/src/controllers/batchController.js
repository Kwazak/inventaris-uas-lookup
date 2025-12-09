/**
 * Batch Controller - Factory 2
 * Handles batch number generation, inventory tracking, and product genealogy
 */
const { v4: uuidv4 } = require('uuid');

/**
 * Generate batch number in format: {TYPE}-F{factory}-{YYYYMMDD}-{SEQ}
 * TYPE: RM (Raw Material), WIP (Work In Progress), FG (Finished Goods), SEMI (Semi-Finished)
 */
async function generateBatchNumber(db, type = 'RM', factory = 2) {
  const today = new Date();
  const dateStr = today.toISOString().slice(0, 10).replace(/-/g, '');
  const prefix = `${type}-F${factory}-${dateStr}`;

  // Get the current sequence for today
  const [rows] = await db.query(
    `SELECT MAX(CAST(SUBSTRING(batch_number, LENGTH(?) + 2) AS UNSIGNED)) as max_seq 
     FROM batches 
     WHERE batch_number LIKE CONCAT(?, '-%')`,
    [prefix, prefix]
  );

  const nextSeq = (rows[0]?.max_seq || 0) + 1;
  return `${prefix}-${String(nextSeq).padStart(4, '0')}`;
}

/**
 * Create a new batch
 */
const createBatch = async (req, res) => {
  try {
    const db = req.factoryDb;
    const {
      batch_type,      // RM, WIP, FG, SEMI
      reference_type,  // purchase_order, work_order, assembly, transfer
      reference_id,
      product_id,
      quantity,
      unit,
      supplier_batch_number,
      production_date,
      expiry_date,
      notes
    } = req.body;

    // Validate required fields
    if (!batch_type || !quantity) {
      return res.status(400).json({
        success: false,
        message: 'batch_type and quantity are required'
      });
    }

    const batch_number = await generateBatchNumber(db, batch_type, 2);
    const id = uuidv4();

    await db.query(
      `INSERT INTO batches (
        id, batch_number, batch_type, reference_type, reference_id,
        product_id, quantity, current_quantity, unit,
        supplier_batch_number, production_date, expiry_date, notes,
        status, created_by, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, NOW())`,
      [
        id, batch_number, batch_type, reference_type, reference_id,
        product_id, quantity, quantity, unit,
        supplier_batch_number, production_date, expiry_date, notes,
        req.user?.id || null
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Batch created successfully',
      data: {
        id,
        batch_number,
        batch_type,
        quantity,
        status: 'active'
      }
    });
  } catch (error) {
    console.error('Error creating batch:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create batch',
      error: error.message
    });
  }
};

/**
 * Get all batches with optional filtering
 */
const getBatches = async (req, res) => {
  try {
    const db = req.factoryDb;
    const { batch_type, status, product_id, page = 1, limit = 50 } = req.query;

    let query = `SELECT * FROM batches WHERE 1=1`;
    const params = [];

    if (batch_type) {
      query += ` AND batch_type = ?`;
      params.push(batch_type);
    }
    if (status) {
      query += ` AND status = ?`;
      params.push(status);
    }
    if (product_id) {
      query += ` AND product_id = ?`;
      params.push(product_id);
    }

    query += ` ORDER BY created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), (parseInt(page) - 1) * parseInt(limit));

    const [batches] = await db.query(query, params);

    res.json({
      success: true,
      data: batches,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Error fetching batches:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch batches',
      error: error.message
    });
  }
};

/**
 * Get batch by ID
 */
const getBatchById = async (req, res) => {
  try {
    const db = req.factoryDb;
    const { id } = req.params;

    const [batches] = await db.query(
      `SELECT * FROM batches WHERE id = ?`,
      [id]
    );

    if (batches.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Batch not found'
      });
    }

    // Get inventory movements
    const [inventory] = await db.query(
      `SELECT * FROM batch_inventory WHERE batch_id = ? ORDER BY created_at DESC`,
      [id]
    );

    // Get genealogy (parent and child links)
    const [parents] = await db.query(
      `SELECT pg.*, b.batch_number as parent_batch_number 
       FROM product_genealogy pg
       JOIN batches b ON pg.parent_batch_id = b.id
       WHERE pg.child_batch_id = ?`,
      [id]
    );

    const [children] = await db.query(
      `SELECT pg.*, b.batch_number as child_batch_number 
       FROM product_genealogy pg
       JOIN batches b ON pg.child_batch_id = b.id
       WHERE pg.parent_batch_id = ?`,
      [id]
    );

    res.json({
      success: true,
      data: {
        ...batches[0],
        inventory,
        genealogy: {
          parents,
          children
        }
      }
    });
  } catch (error) {
    console.error('Error fetching batch:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch batch',
      error: error.message
    });
  }
};

/**
 * Get complete genealogy tree for a batch (recursive)
 */
const getGenealogyTree = async (req, res) => {
  try {
    const db = req.factoryDb;
    const { id } = req.params;
    const { direction = 'both' } = req.query; // 'up', 'down', 'both'

    // Recursive function to build tree
    async function buildTree(batchId, dir, depth = 0) {
      if (depth > 10) return null; // Prevent infinite loops

      const [batches] = await db.query(
        `SELECT * FROM batches WHERE id = ?`,
        [batchId]
      );

      if (batches.length === 0) return null;

      const node = { ...batches[0], depth };

      if (dir === 'up' || dir === 'both') {
        const [parents] = await db.query(
          `SELECT pg.parent_batch_id, pg.quantity_used
           FROM product_genealogy pg
           WHERE pg.child_batch_id = ?`,
          [batchId]
        );

        node.parents = [];
        for (const p of parents) {
          const parentNode = await buildTree(p.parent_batch_id, 'up', depth + 1);
          if (parentNode) {
            parentNode.quantity_used = p.quantity_used;
            node.parents.push(parentNode);
          }
        }
      }

      if (dir === 'down' || dir === 'both') {
        const [children] = await db.query(
          `SELECT pg.child_batch_id, pg.quantity_used
           FROM product_genealogy pg
           WHERE pg.parent_batch_id = ?`,
          [batchId]
        );

        node.children = [];
        for (const c of children) {
          const childNode = await buildTree(c.child_batch_id, 'down', depth + 1);
          if (childNode) {
            childNode.quantity_used = c.quantity_used;
            node.children.push(childNode);
          }
        }
      }

      return node;
    }

    const tree = await buildTree(id, direction);

    res.json({
      success: true,
      data: tree
    });
  } catch (error) {
    console.error('Error fetching genealogy tree:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch genealogy tree',
      error: error.message
    });
  }
};

/**
 * Link batches in genealogy (parent to child relationship)
 */
const linkBatches = async (req, res) => {
  try {
    const db = req.factoryDb;
    const { parent_batch_id, child_batch_id, quantity_used, process_type, process_ref_id } = req.body;

    if (!parent_batch_id || !child_batch_id) {
      return res.status(400).json({
        success: false,
        message: 'parent_batch_id and child_batch_id are required'
      });
    }

    // Check both batches exist
    const [parent] = await db.query(`SELECT id FROM batches WHERE id = ?`, [parent_batch_id]);
    const [child] = await db.query(`SELECT id FROM batches WHERE id = ?`, [child_batch_id]);

    if (parent.length === 0 || child.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'One or both batches not found'
      });
    }

    const id = uuidv4();
    await db.query(
      `INSERT INTO product_genealogy (
        id, parent_batch_id, child_batch_id, quantity_used, 
        process_type, process_ref_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, NOW())`,
      [id, parent_batch_id, child_batch_id, quantity_used, process_type, process_ref_id]
    );

    res.status(201).json({
      success: true,
      message: 'Batch genealogy linked successfully',
      data: { id }
    });
  } catch (error) {
    console.error('Error linking batches:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to link batches',
      error: error.message
    });
  }
};

/**
 * Update batch inventory (add or deduct)
 */
const updateBatchInventory = async (req, res) => {
  const connection = await req.factoryDb.getConnection();
  try {
    await connection.beginTransaction();
    
    const { id } = req.params;
    const { movement_type, quantity, reference_type, reference_id, notes } = req.body;

    // movement_type: IN, OUT, ADJUST
    if (!movement_type || !quantity) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: 'movement_type and quantity are required'
      });
    }

    // Get current batch
    const [batches] = await connection.query(`SELECT * FROM batches WHERE id = ?`, [id]);
    if (batches.length === 0) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: 'Batch not found'
      });
    }

    const batch = batches[0];
    let newQuantity;

    if (movement_type === 'IN') {
      newQuantity = batch.current_quantity + quantity;
    } else if (movement_type === 'OUT') {
      if (quantity > batch.current_quantity) {
        await connection.rollback();
        return res.status(400).json({
          success: false,
          message: 'Insufficient batch quantity'
        });
      }
      newQuantity = batch.current_quantity - quantity;
    } else if (movement_type === 'ADJUST') {
      newQuantity = quantity;
    } else {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: 'Invalid movement_type. Use IN, OUT, or ADJUST'
      });
    }

    // Update batch quantity
    await connection.query(
      `UPDATE batches SET current_quantity = ?, updated_at = NOW() WHERE id = ?`,
      [newQuantity, id]
    );

    // Record inventory movement
    const movementId = uuidv4();
    await connection.query(
      `INSERT INTO batch_inventory (
        id, batch_id, movement_type, quantity, balance_after,
        reference_type, reference_id, notes, created_by, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      [movementId, id, movement_type, quantity, newQuantity, reference_type, reference_id, notes, req.user?.id]
    );

    // Update status if depleted
    if (newQuantity === 0) {
      await connection.query(
        `UPDATE batches SET status = 'depleted', updated_at = NOW() WHERE id = ?`,
        [id]
      );
    }

    await connection.commit();

    res.json({
      success: true,
      message: 'Batch inventory updated',
      data: {
        batch_id: id,
        movement_type,
        quantity,
        balance_after: newQuantity
      }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error updating batch inventory:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update batch inventory',
      error: error.message
    });
  } finally {
    connection.release();
  }
};

module.exports = {
  generateBatchNumber,
  createBatch,
  getBatches,
  getBatchById,
  getGenealogyTree,
  linkBatches,
  updateBatchInventory
};
