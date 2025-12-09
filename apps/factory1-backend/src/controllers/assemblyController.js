/**
 * Assembly Controller
 * Handles assembly process at F2 with mandatory batch scanning
 */
const pool = require('../config/db-pool');

class AssemblyController {
  
  /**
   * Generate session number
   */
  static generateSessionNumber() {
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    return `ASM-${date}-${random}`;
  }
  
  /**
   * Generate batch number for output
   */
  static generateBatchNumber(productId, factoryId) {
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    return `FG-F${factoryId}-${date}-${random}`;
  }
  
  /**
   * Start new assembly session
   */
  static async startSession(req, res) {
    const connection = await pool.getConnection();
    try {
      const {
        work_order_id,
        output_product_id,
        output_product_name,
        target_quantity
      } = req.body;
      
      const session_number = AssemblyController.generateSessionNumber();
      const factory_id = req.factoryId || 2;
      
      await connection.beginTransaction();
      
      // Create assembly session
      const [result] = await connection.query(`
        INSERT INTO assembly_sessions (
          session_number, work_order_id, output_product_id, output_product_name,
          target_quantity, status, factory_id, started_by, started_at
        ) VALUES (?, ?, ?, ?, ?, 'awaiting_input_scan', ?, ?, NOW())
      `, [
        session_number, work_order_id, output_product_id, output_product_name,
        target_quantity, factory_id, req.user?.id
      ]);
      
      // Get BOM for the product
      const [bom] = await connection.query(`
        SELECT bi.*, COALESCE(p.name, m.name) as component_name
        FROM bom_items bi
        LEFT JOIN products p ON bi.component_type = 'product' AND bi.component_id = p.id
        LEFT JOIN raw_materials m ON bi.component_type = 'material' AND bi.component_id = m.id
        WHERE bi.bom_id = (SELECT id FROM bom WHERE product_id = ? LIMIT 1)
        ORDER BY bi.sequence_order
      `, [output_product_id]);
      
      await connection.commit();
      
      res.status(201).json({
        success: true,
        data: {
          id: result.insertId,
          session_number,
          status: 'awaiting_input_scan',
          target_quantity,
          required_inputs: bom.map(b => ({
            component_type: b.component_type,
            component_id: b.component_id,
            component_name: b.component_name,
            quantity_needed: b.quantity_per_unit * target_quantity,
            is_critical: b.is_critical
          }))
        }
      });
      
    } catch (error) {
      await connection.rollback();
      console.error('Start session error:', error);
      res.status(500).json({ success: false, message: error.message });
    } finally {
      connection.release();
    }
  }
  
  /**
   * Get all assembly sessions
   */
  static async getSessions(req, res) {
    try {
      const { status, work_order_id, page = 1, limit = 50 } = req.query;
      
      let sql = `
        SELECT 
          s.*,
          u1.username as started_by_name,
          u2.username as completed_by_name,
          (SELECT COUNT(*) FROM assembly_input_scans WHERE session_id = s.id) as scans_count
        FROM assembly_sessions s
        LEFT JOIN users u1 ON s.started_by = u1.id
        LEFT JOIN users u2 ON s.completed_by = u2.id
        WHERE 1=1
      `;
      const params = [];
      
      if (status) {
        sql += ' AND s.status = ?';
        params.push(status);
      }
      if (work_order_id) {
        sql += ' AND s.work_order_id = ?';
        params.push(work_order_id);
      }
      
      sql += ' ORDER BY s.created_at DESC LIMIT ? OFFSET ?';
      params.push(parseInt(limit), (parseInt(page) - 1) * parseInt(limit));
      
      const [sessions] = await pool.query(sql, params);
      
      res.json({
        success: true,
        data: sessions,
        pagination: { page: parseInt(page), limit: parseInt(limit) }
      });
      
    } catch (error) {
      console.error('Get sessions error:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }
  
  /**
   * Get session by ID with scanned inputs
   */
  static async getSessionById(req, res) {
    try {
      const { id } = req.params;
      
      const [sessions] = await pool.query(`
        SELECT s.*, u1.username as started_by_name
        FROM assembly_sessions s
        LEFT JOIN users u1 ON s.started_by = u1.id
        WHERE s.id = ?
      `, [id]);
      
      if (sessions.length === 0) {
        return res.status(404).json({ success: false, message: 'Session not found' });
      }
      
      const [scans] = await pool.query(`
        SELECT ais.*, u.username as scanned_by_name
        FROM assembly_input_scans ais
        LEFT JOIN users u ON ais.scanned_by = u.id
        WHERE ais.session_id = ?
        ORDER BY ais.scanned_at
      `, [id]);
      
      res.json({
        success: true,
        data: {
          ...sessions[0],
          input_scans: scans
        }
      });
      
    } catch (error) {
      console.error('Get session error:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }
  
  /**
   * Scan input batch - MANDATORY before output
   */
  static async scanInputBatch(req, res) {
    const connection = await pool.getConnection();
    try {
      const { id } = req.params; // session_id
      const { batch_number, quantity } = req.body;
      
      // Validate session
      const [sessions] = await connection.query(
        'SELECT * FROM assembly_sessions WHERE id = ?', [id]
      );
      
      if (sessions.length === 0) {
        return res.status(404).json({ success: false, message: 'Session not found' });
      }
      
      const session = sessions[0];
      if (session.status === 'completed' || session.status === 'cancelled') {
        return res.status(400).json({ 
          success: false, 
          message: 'Session is already completed or cancelled' 
        });
      }
      
      // Find batch
      const [batches] = await connection.query(`
        SELECT b.*, bi.available_quantity,
          COALESCE(p.name, m.name) as item_name
        FROM batches b
        LEFT JOIN batch_inventory bi ON b.id = bi.batch_id AND bi.factory_id = ?
        LEFT JOIN products p ON b.product_id = p.id
        LEFT JOIN raw_materials m ON b.material_id = m.id
        WHERE b.batch_number = ?
      `, [session.factory_id, batch_number]);
      
      if (batches.length === 0) {
        return res.status(404).json({ 
          success: false, 
          message: `Batch ${batch_number} not found` 
        });
      }
      
      const batch = batches[0];
      
      // Check if batch is from transfer and requires QC
      const [transferCheck] = await connection.query(`
        SELECT id FROM inter_factory_transfer_items WHERE batch_id = ?
      `, [batch.id]);
      
      if (transferCheck.length > 0) {
        // Check QC status
        const [qcCheck] = await connection.query(`
          SELECT overall_result FROM receiving_qc_inspections
          WHERE batch_id = ? AND qc_status = 'completed'
        `, [batch.id]);
        
        if (qcCheck.length === 0 || 
            (qcCheck[0].overall_result !== 'passed' && qcCheck[0].overall_result !== 'partial_pass')) {
          return res.status(400).json({ 
            success: false, 
            message: `Batch ${batch_number} has not passed Receiving QC` 
          });
        }
      }
      
      // Check available quantity
      if (batch.available_quantity < quantity) {
        return res.status(400).json({ 
          success: false, 
          message: `Insufficient stock. Available: ${batch.available_quantity}` 
        });
      }
      
      await connection.beginTransaction();
      
      // Record scan
      const item_type = batch.product_id ? 'product' : 
                        batch.item_type === 'semi_finished' ? 'semi_finished' : 'material';
      
      await connection.query(`
        INSERT INTO assembly_input_scans (
          session_id, batch_id, batch_number, item_type, item_id, item_name,
          quantity_scanned, scanned_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        id, batch.id, batch_number, item_type,
        batch.product_id || batch.material_id, batch.item_name,
        quantity, req.user?.id
      ]);
      
      // Update session status
      await connection.query(`
        UPDATE assembly_sessions SET status = 'inputs_scanned', updated_at = NOW()
        WHERE id = ? AND status = 'awaiting_input_scan'
      `, [id]);
      
      await connection.commit();
      
      res.json({
        success: true,
        message: `Batch ${batch_number} scanned successfully`,
        data: {
          batch_id: batch.id,
          batch_number,
          item_name: batch.item_name,
          quantity_scanned: quantity
        }
      });
      
    } catch (error) {
      await connection.rollback();
      console.error('Scan batch error:', error);
      res.status(500).json({ success: false, message: error.message });
    } finally {
      connection.release();
    }
  }
  
  /**
   * Complete assembly - generate output batch with genealogy
   */
  static async completeAssembly(req, res) {
    const connection = await pool.getConnection();
    try {
      const { id } = req.params; // session_id
      const { output_quantity } = req.body;
      
      // Validate session
      const [sessions] = await connection.query(
        'SELECT * FROM assembly_sessions WHERE id = ?', [id]
      );
      
      if (sessions.length === 0) {
        return res.status(404).json({ success: false, message: 'Session not found' });
      }
      
      const session = sessions[0];
      
      if (session.status === 'completed') {
        return res.status(400).json({ success: false, message: 'Session already completed' });
      }
      
      // Get scanned inputs
      const [scans] = await connection.query(`
        SELECT * FROM assembly_input_scans WHERE session_id = ?
      `, [id]);
      
      if (scans.length === 0) {
        return res.status(400).json({ 
          success: false, 
          message: 'No input batches scanned. Scan inputs first.' 
        });
      }
      
      await connection.beginTransaction();
      
      // Generate output batch
      const output_batch_number = AssemblyController.generateBatchNumber(
        session.output_product_id, 
        session.factory_id
      );
      
      // Create output batch
      const [batchResult] = await connection.query(`
        INSERT INTO batches (
          batch_number, product_id, item_type,
          initial_quantity, current_quantity, unit, status,
          manufactured_date, factory_id, source_type, source_reference_id,
          created_by
        ) VALUES (?, ?, 'finished_goods', ?, ?, 'pcs', 'available', CURDATE(), ?, 'assembly', ?, ?)
      `, [
        output_batch_number, session.output_product_id,
        output_quantity, output_quantity,
        session.factory_id, id, req.user?.id
      ]);
      
      const output_batch_id = batchResult.insertId;
      
      // Create batch inventory
      await connection.query(`
        INSERT INTO batch_inventory (batch_id, factory_id, quantity, status)
        VALUES (?, ?, ?, 'available')
      `, [output_batch_id, session.factory_id, output_quantity]);
      
      // Create genealogy records for each input
      for (const scan of scans) {
        await connection.query(`
          INSERT INTO product_genealogy (
            parent_batch_id, parent_batch_number, parent_product_id, parent_product_name,
            child_batch_id, child_batch_number, child_product_id, child_material_id,
            child_item_type, child_item_name, quantity_used,
            assembly_session_id, work_order_id, assembled_by, factory_id
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
          output_batch_id, output_batch_number, 
          session.output_product_id, session.output_product_name,
          scan.batch_id, scan.batch_number,
          scan.item_type === 'product' || scan.item_type === 'semi_finished' ? scan.item_id : null,
          scan.item_type === 'material' ? scan.item_id : null,
          scan.item_type, scan.item_name, scan.quantity_scanned,
          id, session.work_order_id, req.user?.id, session.factory_id
        ]);
        
        // Deduct from input batch inventory
        await connection.query(`
          UPDATE batch_inventory 
          SET quantity = quantity - ?, updated_at = NOW()
          WHERE batch_id = ? AND factory_id = ?
        `, [scan.quantity_scanned, scan.batch_id, session.factory_id]);
        
        // Update batch current quantity
        await connection.query(`
          UPDATE batches 
          SET current_quantity = current_quantity - ?, updated_at = NOW()
          WHERE id = ?
        `, [scan.quantity_scanned, scan.batch_id]);
      }
      
      // Update session as completed
      await connection.query(`
        UPDATE assembly_sessions 
        SET status = 'completed',
            output_batch_id = ?,
            output_batch_number = ?,
            actual_output_quantity = ?,
            completed_by = ?,
            completed_at = NOW(),
            updated_at = NOW()
        WHERE id = ?
      `, [output_batch_id, output_batch_number, output_quantity, req.user?.id, id]);
      
      await connection.commit();
      
      res.json({
        success: true,
        message: 'Assembly completed successfully',
        data: {
          session_id: id,
          output_batch: {
            id: output_batch_id,
            batch_number: output_batch_number,
            quantity: output_quantity
          },
          genealogy_records: scans.length
        }
      });
      
    } catch (error) {
      await connection.rollback();
      console.error('Complete assembly error:', error);
      res.status(500).json({ success: false, message: error.message });
    } finally {
      connection.release();
    }
  }
  
  /**
   * Cancel assembly session
   */
  static async cancelSession(req, res) {
    try {
      const { id } = req.params;
      const { reason } = req.body;
      
      await pool.query(`
        UPDATE assembly_sessions 
        SET status = 'cancelled', updated_at = NOW()
        WHERE id = ? AND status NOT IN ('completed', 'cancelled')
      `, [id]);
      
      res.json({ success: true, message: 'Assembly session cancelled' });
      
    } catch (error) {
      console.error('Cancel session error:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }
}

module.exports = AssemblyController;
