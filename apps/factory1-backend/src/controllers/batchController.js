/**
 * Batch Controller
 * Handles batch creation, tracking, and genealogy
 */
const pool = require('../config/db-pool');

class BatchController {
  
  /**
   * Generate batch number
   * Format: {PREFIX}-F{factoryId}-{YYYYMMDD}-{SEQ}
   */
  static generateBatchNumber(itemType, factoryId) {
    const prefixes = {
      'finished_goods': 'FG',
      'semi_finished': 'SF',
      'raw_material': 'RM'
    };
    const prefix = prefixes[itemType] || 'BT';
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    return `${prefix}-F${factoryId}-${date}-${random}`;
  }
  
  /**
   * Create a new batch
   */
  static async createBatch(req, res) {
    const connection = await pool.getConnection();
    try {
      const {
        product_id,
        material_id,
        item_type,
        initial_quantity,
        unit,
        manufactured_date,
        expiry_date,
        source_type,
        source_reference_id,
        source_reference_type
      } = req.body;
      
      const factory_id = req.factoryId || 1;
      const batch_number = BatchController.generateBatchNumber(item_type, factory_id);
      
      await connection.beginTransaction();
      
      // Create batch
      const [result] = await connection.query(`
        INSERT INTO batches (
          batch_number, product_id, material_id, item_type,
          initial_quantity, current_quantity, unit, status,
          manufactured_date, expiry_date, factory_id,
          source_type, source_reference_id, source_reference_type,
          created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'available', ?, ?, ?, ?, ?, ?, ?)
      `, [
        batch_number, product_id, material_id, item_type,
        initial_quantity, initial_quantity, unit || 'pcs',
        manufactured_date, expiry_date, factory_id,
        source_type || 'production', source_reference_id, source_reference_type,
        req.user?.id
      ]);
      
      const batchId = result.insertId;
      
      // Create batch inventory
      await connection.query(`
        INSERT INTO batch_inventory (batch_id, factory_id, quantity, status)
        VALUES (?, ?, ?, 'available')
      `, [batchId, factory_id, initial_quantity]);
      
      await connection.commit();
      
      res.status(201).json({
        success: true,
        data: {
          id: batchId,
          batch_number,
          item_type,
          initial_quantity,
          factory_id
        }
      });
      
    } catch (error) {
      await connection.rollback();
      console.error('Create batch error:', error);
      res.status(500).json({ success: false, message: error.message });
    } finally {
      connection.release();
    }
  }
  
  /**
   * Get all batches with filtering
   */
  static async getBatches(req, res) {
    try {
      const { 
        item_type, 
        status, 
        product_id, 
        material_id,
        factory_id,
        page = 1,
        limit = 50
      } = req.query;
      
      let sql = `
        SELECT 
          b.*,
          bi.quantity as inventory_qty,
          bi.available_quantity,
          bi.status as inventory_status,
          COALESCE(p.name, m.name) as item_name,
          COALESCE(p.sku, m.sku) as item_sku
        FROM batches b
        LEFT JOIN batch_inventory bi ON b.id = bi.batch_id AND bi.factory_id = b.factory_id
        LEFT JOIN products p ON b.product_id = p.id
        LEFT JOIN raw_materials m ON b.material_id = m.id
        WHERE 1=1
      `;
      const params = [];
      
      if (item_type) {
        sql += ' AND b.item_type = ?';
        params.push(item_type);
      }
      if (status) {
        sql += ' AND b.status = ?';
        params.push(status);
      }
      if (product_id) {
        sql += ' AND b.product_id = ?';
        params.push(product_id);
      }
      if (material_id) {
        sql += ' AND b.material_id = ?';
        params.push(material_id);
      }
      if (factory_id) {
        sql += ' AND b.factory_id = ?';
        params.push(factory_id);
      }
      
      sql += ' ORDER BY b.created_at DESC LIMIT ? OFFSET ?';
      params.push(parseInt(limit), (parseInt(page) - 1) * parseInt(limit));
      
      const [batches] = await pool.query(sql, params);
      
      res.json({
        success: true,
        data: batches,
        pagination: { page: parseInt(page), limit: parseInt(limit) }
      });
      
    } catch (error) {
      console.error('Get batches error:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }
  
  /**
   * Get batch by ID with full details
   */
  static async getBatchById(req, res) {
    try {
      const { id } = req.params;
      
      const [batches] = await pool.query(`
        SELECT 
          b.*,
          bi.quantity as inventory_qty,
          bi.available_quantity,
          bi.reserved_quantity,
          bi.status as inventory_status,
          COALESCE(p.name, m.name) as item_name,
          COALESCE(p.sku, m.sku) as item_sku
        FROM batches b
        LEFT JOIN batch_inventory bi ON b.id = bi.batch_id
        LEFT JOIN products p ON b.product_id = p.id
        LEFT JOIN raw_materials m ON b.material_id = m.id
        WHERE b.id = ?
      `, [id]);
      
      if (batches.length === 0) {
        return res.status(404).json({ success: false, message: 'Batch not found' });
      }
      
      res.json({ success: true, data: batches[0] });
      
    } catch (error) {
      console.error('Get batch error:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }
  
  /**
   * Get batch by batch number
   */
  static async getBatchByNumber(req, res) {
    try {
      const { batchNumber } = req.params;
      
      const [batches] = await pool.query(`
        SELECT 
          b.*,
          bi.quantity as inventory_qty,
          bi.available_quantity,
          COALESCE(p.name, m.name) as item_name
        FROM batches b
        LEFT JOIN batch_inventory bi ON b.id = bi.batch_id
        LEFT JOIN products p ON b.product_id = p.id
        LEFT JOIN raw_materials m ON b.material_id = m.id
        WHERE b.batch_number = ?
      `, [batchNumber]);
      
      if (batches.length === 0) {
        return res.status(404).json({ success: false, message: 'Batch not found' });
      }
      
      res.json({ success: true, data: batches[0] });
      
    } catch (error) {
      console.error('Get batch by number error:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }
  
  /**
   * Get genealogy tree for a batch (traceability)
   */
  static async getGenealogyTree(req, res) {
    try {
      const { id } = req.params;
      const { direction = 'both', maxDepth = 5 } = req.query;
      
      // Get batch info
      const [batches] = await pool.query(`
        SELECT b.*, COALESCE(p.name, m.name) as item_name
        FROM batches b
        LEFT JOIN products p ON b.product_id = p.id
        LEFT JOIN raw_materials m ON b.material_id = m.id
        WHERE b.id = ?
      `, [id]);
      
      if (batches.length === 0) {
        return res.status(404).json({ success: false, message: 'Batch not found' });
      }
      
      const batch = batches[0];
      const tree = {
        id: batch.id,
        batch_number: batch.batch_number,
        item_name: batch.item_name,
        item_type: batch.item_type,
        quantity: batch.current_quantity,
        children: [],
        parents: []
      };
      
      // Get children (components used to make this batch)
      if (direction === 'down' || direction === 'both') {
        const [children] = await pool.query(`
          SELECT 
            pg.*,
            b.current_quantity,
            b.status,
            COALESCE(p.name, m.name) as item_name
          FROM product_genealogy pg
          JOIN batches b ON pg.child_batch_id = b.id
          LEFT JOIN products p ON pg.child_product_id = p.id
          LEFT JOIN raw_materials m ON pg.child_material_id = m.id
          WHERE pg.parent_batch_id = ?
          ORDER BY pg.assembly_date
        `, [id]);
        
        tree.children = children.map(c => ({
          id: c.child_batch_id,
          batch_number: c.child_batch_number,
          item_name: c.item_name || c.child_item_name,
          item_type: c.child_item_type,
          quantity_used: c.quantity_used,
          assembly_date: c.assembly_date
        }));
      }
      
      // Get parents (what products this batch was used to make)
      if (direction === 'up' || direction === 'both') {
        const [parents] = await pool.query(`
          SELECT 
            pg.*,
            b.current_quantity,
            b.status
          FROM product_genealogy pg
          JOIN batches b ON pg.parent_batch_id = b.id
          WHERE pg.child_batch_id = ?
          ORDER BY pg.assembly_date DESC
        `, [id]);
        
        tree.parents = parents.map(p => ({
          id: p.parent_batch_id,
          batch_number: p.parent_batch_number,
          item_name: p.parent_product_name,
          quantity_used: p.quantity_used,
          assembly_date: p.assembly_date
        }));
      }
      
      res.json({ 
        success: true, 
        data: tree,
        meta: {
          direction,
          maxDepth: parseInt(maxDepth),
          childCount: tree.children.length,
          parentCount: tree.parents.length
        }
      });
      
    } catch (error) {
      console.error('Get genealogy error:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }
  
  /**
   * Update batch status
   */
  static async updateBatchStatus(req, res) {
    try {
      const { id } = req.params;
      const { status, notes } = req.body;
      
      const validStatuses = ['available', 'reserved', 'in_transit', 'consumed', 'expired', 'scrapped'];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ 
          success: false, 
          message: `Invalid status. Must be one of: ${validStatuses.join(', ')}` 
        });
      }
      
      await pool.query(`
        UPDATE batches SET status = ?, updated_at = NOW() WHERE id = ?
      `, [status, id]);
      
      // Also update inventory status
      await pool.query(`
        UPDATE batch_inventory SET status = ?, updated_at = NOW() WHERE batch_id = ?
      `, [status === 'available' ? 'available' : 'hold', id]);
      
      res.json({ success: true, message: 'Batch status updated' });
      
    } catch (error) {
      console.error('Update batch status error:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }
}

module.exports = BatchController;
