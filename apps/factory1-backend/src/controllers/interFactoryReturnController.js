/**
 * Inter-Factory Return Controller
 * Handles returns from F2 to F1 with disposition workflow
 */
const pool = require('../config/db-pool');

class InterFactoryReturnController {
  
  /**
   * Generate return number
   */
  static generateReturnNumber(fromFactoryId, toFactoryId) {
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    return `RTN-F${fromFactoryId}F${toFactoryId}-${date}-${random}`;
  }
  
  /**
   * Create a new return request (initiated by F2)
   */
  static async createReturn(req, res) {
    const connection = await pool.getConnection();
    try {
      const {
        to_factory_id,
        original_transfer_id,
        return_reason,
        return_notes,
        items
      } = req.body;
      
      const from_factory_id = req.factoryId || 2;
      const return_number = InterFactoryReturnController.generateReturnNumber(from_factory_id, to_factory_id);
      
      await connection.beginTransaction();
      
      // Create return header
      const [result] = await connection.query(`
        INSERT INTO inter_factory_returns (
          return_number, from_factory_id, to_factory_id,
          original_transfer_id, return_reason, return_notes,
          status, disposition_status,
          requested_by, requested_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'pending_approval', 'pending_evaluation', ?, NOW())
      `, [
        return_number, from_factory_id, to_factory_id,
        original_transfer_id, return_reason, return_notes,
        req.user?.id
      ]);
      
      const returnId = result.insertId;
      
      // Create return items
      if (items && items.length > 0) {
        for (const item of items) {
          await connection.query(`
            INSERT INTO inter_factory_return_items (
              return_id, item_type, product_id, material_id, item_name,
              batch_id, batch_number, quantity_returned, unit,
              defect_type, defect_description
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `, [
            returnId, item.item_type, item.product_id, item.material_id, item.item_name,
            item.batch_id, item.batch_number, item.quantity, item.unit || 'pcs',
            item.defect_type, item.defect_description
          ]);
        }
      }
      
      await connection.commit();
      
      res.status(201).json({
        success: true,
        data: {
          id: returnId,
          return_number,
          status: 'pending_approval',
          items_count: items?.length || 0
        }
      });
      
    } catch (error) {
      await connection.rollback();
      console.error('Create return error:', error);
      res.status(500).json({ success: false, message: error.message });
    } finally {
      connection.release();
    }
  }
  
  /**
   * Get all returns with filtering
   */
  static async getReturns(req, res) {
    try {
      const { 
        status, 
        disposition_status,
        from_factory_id,
        to_factory_id,
        page = 1,
        limit = 50
      } = req.query;
      
      let sql = `
        SELECT 
          r.*,
          (SELECT COUNT(*) FROM inter_factory_return_items WHERE return_id = r.id) as items_count,
          u1.username as requested_by_name,
          u2.username as approved_by_name
        FROM inter_factory_returns r
        LEFT JOIN users u1 ON r.requested_by = u1.id
        LEFT JOIN users u2 ON r.approved_by = u2.id
        WHERE 1=1
      `;
      const params = [];
      
      if (status) {
        sql += ' AND r.status = ?';
        params.push(status);
      }
      if (disposition_status) {
        sql += ' AND r.disposition_status = ?';
        params.push(disposition_status);
      }
      if (from_factory_id) {
        sql += ' AND r.from_factory_id = ?';
        params.push(from_factory_id);
      }
      if (to_factory_id) {
        sql += ' AND r.to_factory_id = ?';
        params.push(to_factory_id);
      }
      
      sql += ' ORDER BY r.created_at DESC LIMIT ? OFFSET ?';
      params.push(parseInt(limit), (parseInt(page) - 1) * parseInt(limit));
      
      const [returns] = await pool.query(sql, params);
      
      res.json({
        success: true,
        data: returns,
        pagination: { page: parseInt(page), limit: parseInt(limit) }
      });
      
    } catch (error) {
      console.error('Get returns error:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }
  
  /**
   * Get return by ID with items
   */
  static async getReturnById(req, res) {
    try {
      const { id } = req.params;
      
      const [returns] = await pool.query(`
        SELECT r.*,
          u1.username as requested_by_name,
          u2.username as approved_by_name,
          u3.username as disposition_decided_by_name
        FROM inter_factory_returns r
        LEFT JOIN users u1 ON r.requested_by = u1.id
        LEFT JOIN users u2 ON r.approved_by = u2.id
        LEFT JOIN users u3 ON r.disposition_decided_by = u3.id
        WHERE r.id = ?
      `, [id]);
      
      if (returns.length === 0) {
        return res.status(404).json({ success: false, message: 'Return not found' });
      }
      
      const [items] = await pool.query(`
        SELECT * FROM inter_factory_return_items WHERE return_id = ?
      `, [id]);
      
      const [logs] = await pool.query(`
        SELECT l.*, u.username as performed_by_name
        FROM return_disposition_log l
        LEFT JOIN users u ON l.performed_by = u.id
        WHERE l.return_id = ?
        ORDER BY l.performed_at DESC
      `, [id]);
      
      res.json({
        success: true,
        data: {
          ...returns[0],
          items,
          disposition_log: logs
        }
      });
      
    } catch (error) {
      console.error('Get return error:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }
  
  /**
   * Update return status (approve, ship, receive, complete)
   */
  static async updateReturnStatus(req, res) {
    const connection = await pool.getConnection();
    try {
      const { id } = req.params;
      const { action, notes } = req.body;
      
      const [returns] = await connection.query(
        'SELECT * FROM inter_factory_returns WHERE id = ?', [id]
      );
      
      if (returns.length === 0) {
        return res.status(404).json({ success: false, message: 'Return not found' });
      }
      
      const current = returns[0];
      let newStatus;
      let updateFields = {};
      
      switch (action) {
        case 'approve':
          if (current.status !== 'pending_approval') {
            return res.status(400).json({ success: false, message: 'Return is not pending approval' });
          }
          newStatus = 'approved';
          updateFields = {
            approved_by: req.user?.id,
            approved_at: new Date()
          };
          break;
          
        case 'ship':
          if (current.status !== 'approved') {
            return res.status(400).json({ success: false, message: 'Return is not approved' });
          }
          newStatus = 'shipped';
          updateFields = {
            shipped_by: req.user?.id,
            shipped_at: new Date()
          };
          break;
          
        case 'receive':
          if (current.status !== 'shipped') {
            return res.status(400).json({ success: false, message: 'Return is not shipped' });
          }
          newStatus = 'received';
          updateFields = {
            received_by: req.user?.id,
            received_at: new Date()
          };
          break;
          
        case 'complete':
          if (current.status !== 'received') {
            return res.status(400).json({ success: false, message: 'Return is not received' });
          }
          newStatus = 'completed';
          updateFields = {
            completed_at: new Date()
          };
          break;
          
        case 'cancel':
          if (['completed', 'cancelled'].includes(current.status)) {
            return res.status(400).json({ success: false, message: 'Cannot cancel this return' });
          }
          newStatus = 'cancelled';
          break;
          
        default:
          return res.status(400).json({ success: false, message: 'Invalid action' });
      }
      
      await connection.beginTransaction();
      
      // Update return status
      const setClauses = ['status = ?', 'updated_at = NOW()'];
      const values = [newStatus];
      
      for (const [key, value] of Object.entries(updateFields)) {
        setClauses.push(`${key} = ?`);
        values.push(value);
      }
      
      values.push(id);
      await connection.query(
        `UPDATE inter_factory_returns SET ${setClauses.join(', ')} WHERE id = ?`,
        values
      );
      
      // Log the status change
      await connection.query(`
        INSERT INTO return_disposition_log (return_id, previous_status, new_status, performed_by)
        VALUES (?, ?, ?, ?)
      `, [id, current.status, newStatus, req.user?.id]);
      
      await connection.commit();
      
      res.json({
        success: true,
        message: `Return ${action}d successfully`,
        data: { id, status: newStatus }
      });
      
    } catch (error) {
      await connection.rollback();
      console.error('Update return status error:', error);
      res.status(500).json({ success: false, message: error.message });
    } finally {
      connection.release();
    }
  }
  
  /**
   * Make disposition decision (F1 only)
   */
  static async makeDispositionDecision(req, res) {
    const connection = await pool.getConnection();
    try {
      const { id } = req.params;
      const { decision, notes } = req.body;
      
      const validDecisions = ['repair', 'scrap', 'restock', 'downgrade'];
      if (!validDecisions.includes(decision)) {
        return res.status(400).json({ 
          success: false, 
          message: `Invalid decision. Must be one of: ${validDecisions.join(', ')}` 
        });
      }
      
      const [returns] = await connection.query(
        'SELECT * FROM inter_factory_returns WHERE id = ?', [id]
      );
      
      if (returns.length === 0) {
        return res.status(404).json({ success: false, message: 'Return not found' });
      }
      
      const current = returns[0];
      
      if (current.disposition_status !== 'pending_evaluation' && 
          current.disposition_status !== 'under_evaluation') {
        return res.status(400).json({ 
          success: false, 
          message: 'Disposition decision already made or in progress' 
        });
      }
      
      await connection.beginTransaction();
      
      // Update disposition
      await connection.query(`
        UPDATE inter_factory_returns 
        SET disposition_status = 'decision_made',
            disposition_decision = ?,
            disposition_notes = ?,
            disposition_decided_by = ?,
            disposition_decided_at = NOW(),
            updated_at = NOW()
        WHERE id = ?
      `, [decision, notes, req.user?.id, id]);
      
      // Log the decision
      await connection.query(`
        INSERT INTO return_disposition_log 
          (return_id, previous_status, new_status, decision, decision_reason, performed_by)
        VALUES (?, ?, 'decision_made', ?, ?, ?)
      `, [id, current.disposition_status, decision, notes, req.user?.id]);
      
      await connection.commit();
      
      res.json({
        success: true,
        message: `Disposition decision recorded: ${decision}`,
        data: { id, disposition_status: 'decision_made', decision }
      });
      
    } catch (error) {
      await connection.rollback();
      console.error('Make disposition decision error:', error);
      res.status(500).json({ success: false, message: error.message });
    } finally {
      connection.release();
    }
  }
  
  /**
   * Execute disposition action (repair/scrap/restock/downgrade)
   */
  static async executeDisposition(req, res) {
    const connection = await pool.getConnection();
    try {
      const { id } = req.params;
      const { action, details } = req.body;
      
      const [returns] = await connection.query(
        'SELECT * FROM inter_factory_returns WHERE id = ?', [id]
      );
      
      if (returns.length === 0) {
        return res.status(404).json({ success: false, message: 'Return not found' });
      }
      
      const current = returns[0];
      
      if (current.disposition_status !== 'decision_made' && 
          current.disposition_status !== 'repair_in_progress') {
        return res.status(400).json({ 
          success: false, 
          message: 'No disposition decision made yet' 
        });
      }
      
      await connection.beginTransaction();
      
      let newStatus;
      
      switch (action) {
        case 'start_repair':
          newStatus = 'repair_in_progress';
          // Optionally create repair work order
          break;
          
        case 'complete_repair':
          newStatus = 'repair_completed';
          break;
          
        case 'execute_scrap':
          newStatus = 'scrapped';
          await connection.query(`
            UPDATE inter_factory_returns 
            SET scrap_confirmed_at = NOW(), scrap_reason = ?
            WHERE id = ?
          `, [details?.reason, id]);
          break;
          
        case 'execute_restock':
          newStatus = 'restocked';
          await connection.query(`
            UPDATE inter_factory_returns SET restocked_at = NOW() WHERE id = ?
          `, [id]);
          // TODO: Create new batch and add to inventory
          break;
          
        case 'execute_downgrade':
          newStatus = 'downgraded';
          await connection.query(`
            UPDATE inter_factory_returns SET restocked_at = NOW() WHERE id = ?
          `, [id]);
          // TODO: Create new batch with downgraded product
          break;
          
        case 'close':
          newStatus = 'closed';
          break;
          
        default:
          throw new Error('Invalid disposition action');
      }
      
      // Update status
      await connection.query(`
        UPDATE inter_factory_returns 
        SET disposition_status = ?, updated_at = NOW()
        WHERE id = ?
      `, [newStatus, id]);
      
      // Log
      await connection.query(`
        INSERT INTO return_disposition_log 
          (return_id, previous_status, new_status, performed_by)
        VALUES (?, ?, ?, ?)
      `, [id, current.disposition_status, newStatus, req.user?.id]);
      
      await connection.commit();
      
      res.json({
        success: true,
        message: `Disposition action executed: ${action}`,
        data: { id, disposition_status: newStatus }
      });
      
    } catch (error) {
      await connection.rollback();
      console.error('Execute disposition error:', error);
      res.status(500).json({ success: false, message: error.message });
    } finally {
      connection.release();
    }
  }
  
  /**
   * Get disposition summary (for dashboard)
   */
  static async getDispositionSummary(req, res) {
    try {
      const { start_date, end_date } = req.query;
      
      let dateFilter = '';
      const params = [];
      
      if (start_date && end_date) {
        dateFilter = 'AND received_at BETWEEN ? AND ?';
        params.push(start_date, end_date);
      }
      
      const [summary] = await pool.query(`
        SELECT 
          disposition_decision as decision,
          disposition_status as status,
          COUNT(*) as count,
          SUM((SELECT SUM(quantity_returned) FROM inter_factory_return_items WHERE return_id = r.id)) as total_quantity
        FROM inter_factory_returns r
        WHERE disposition_status IS NOT NULL ${dateFilter}
        GROUP BY disposition_decision, disposition_status
      `, params);
      
      // Transform for sunburst chart
      const sunburstData = {
        name: 'All Returns',
        children: []
      };
      
      const decisions = {};
      for (const row of summary) {
        if (!row.decision) continue;
        if (!decisions[row.decision]) {
          decisions[row.decision] = { name: row.decision, value: 0, children: [] };
        }
        decisions[row.decision].value += parseInt(row.count);
        decisions[row.decision].children.push({
          name: row.status,
          value: parseInt(row.count)
        });
      }
      
      sunburstData.children = Object.values(decisions);
      
      res.json({
        success: true,
        data: sunburstData,
        raw: summary
      });
      
    } catch (error) {
      console.error('Get disposition summary error:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }
}

module.exports = InterFactoryReturnController;
