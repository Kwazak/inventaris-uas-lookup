/**
 * Receiving QC Controller
 * Handles QC inspection when F2 receives transfer from F1
 */
const pool = require('../config/db-pool');

class ReceivingQcController {
  
  /**
   * Create receiving QC inspection for a transfer
   */
  static async createInspection(req, res) {
    const connection = await pool.getConnection();
    try {
      const {
        transfer_id,
        transfer_item_id,
        batch_id,
        batch_number,
        product_id,
        product_name,
        received_quantity
      } = req.body;
      
      await connection.beginTransaction();
      
      // Check if inspection already exists
      const [existing] = await connection.query(`
        SELECT id FROM receiving_qc_inspections 
        WHERE transfer_id = ? AND (transfer_item_id = ? OR batch_id = ?)
      `, [transfer_id, transfer_item_id, batch_id]);
      
      if (existing.length > 0) {
        await connection.rollback();
        return res.status(400).json({ 
          success: false, 
          message: 'Inspection already exists for this transfer item' 
        });
      }
      
      // Create inspection
      const [result] = await connection.query(`
        INSERT INTO receiving_qc_inspections (
          transfer_id, transfer_item_id, batch_id, batch_number,
          product_id, product_name, received_quantity,
          inspected_quantity, qc_status, inspector_id,
          receiving_factory_id, sending_factory_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'pending', ?, ?, ?)
      `, [
        transfer_id, transfer_item_id, batch_id, batch_number,
        product_id, product_name, received_quantity,
        req.user?.id, req.factoryId || 2, 1
      ]);
      
      await connection.commit();
      
      res.status(201).json({
        success: true,
        data: {
          id: result.insertId,
          transfer_id,
          batch_number,
          status: 'pending'
        }
      });
      
    } catch (error) {
      await connection.rollback();
      console.error('Create inspection error:', error);
      res.status(500).json({ success: false, message: error.message });
    } finally {
      connection.release();
    }
  }
  
  /**
   * Get all receiving QC inspections
   */
  static async getInspections(req, res) {
    try {
      const { 
        qc_status, 
        overall_result,
        transfer_id,
        page = 1,
        limit = 50
      } = req.query;
      
      let sql = `
        SELECT 
          rqi.*,
          u.username as inspector_name,
          t.transfer_number
        FROM receiving_qc_inspections rqi
        LEFT JOIN users u ON rqi.inspector_id = u.id
        LEFT JOIN inter_factory_transfers t ON rqi.transfer_id = t.id
        WHERE 1=1
      `;
      const params = [];
      
      if (qc_status) {
        sql += ' AND rqi.qc_status = ?';
        params.push(qc_status);
      }
      if (overall_result) {
        sql += ' AND rqi.overall_result = ?';
        params.push(overall_result);
      }
      if (transfer_id) {
        sql += ' AND rqi.transfer_id = ?';
        params.push(transfer_id);
      }
      
      sql += ' ORDER BY rqi.created_at DESC LIMIT ? OFFSET ?';
      params.push(parseInt(limit), (parseInt(page) - 1) * parseInt(limit));
      
      const [inspections] = await pool.query(sql, params);
      
      res.json({
        success: true,
        data: inspections,
        pagination: { page: parseInt(page), limit: parseInt(limit) }
      });
      
    } catch (error) {
      console.error('Get inspections error:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }
  
  /**
   * Get inspection by ID
   */
  static async getInspectionById(req, res) {
    try {
      const { id } = req.params;
      
      const [inspections] = await pool.query(`
        SELECT 
          rqi.*,
          u.username as inspector_name,
          t.transfer_number,
          t.status as transfer_status
        FROM receiving_qc_inspections rqi
        LEFT JOIN users u ON rqi.inspector_id = u.id
        LEFT JOIN inter_factory_transfers t ON rqi.transfer_id = t.id
        WHERE rqi.id = ?
      `, [id]);
      
      if (inspections.length === 0) {
        return res.status(404).json({ success: false, message: 'Inspection not found' });
      }
      
      res.json({ success: true, data: inspections[0] });
      
    } catch (error) {
      console.error('Get inspection error:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }
  
  /**
   * Start inspection (change status to in_progress)
   */
  static async startInspection(req, res) {
    try {
      const { id } = req.params;
      
      await pool.query(`
        UPDATE receiving_qc_inspections 
        SET qc_status = 'in_progress', updated_at = NOW()
        WHERE id = ? AND qc_status = 'pending'
      `, [id]);
      
      res.json({ success: true, message: 'Inspection started' });
      
    } catch (error) {
      console.error('Start inspection error:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }
  
  /**
   * Complete inspection with results
   */
  static async completeInspection(req, res) {
    const connection = await pool.getConnection();
    try {
      const { id } = req.params;
      const {
        inspected_quantity,
        passed_quantity,
        rejected_quantity,
        defects_found,
        inspection_notes,
        evidence_photos
      } = req.body;
      
      // Validate quantities
      if (passed_quantity + rejected_quantity > inspected_quantity) {
        return res.status(400).json({ 
          success: false, 
          message: 'Passed + Rejected cannot exceed Inspected quantity' 
        });
      }
      
      // Determine overall result
      let overall_result;
      if (rejected_quantity === 0) {
        overall_result = 'passed';
      } else if (passed_quantity === 0) {
        overall_result = 'rejected';
      } else {
        overall_result = 'partial_pass';
      }
      
      await connection.beginTransaction();
      
      await connection.query(`
        UPDATE receiving_qc_inspections 
        SET qc_status = 'completed',
            inspected_quantity = ?,
            passed_quantity = ?,
            rejected_quantity = ?,
            overall_result = ?,
            defects_found = ?,
            inspection_notes = ?,
            evidence_photos = ?,
            inspection_date = NOW(),
            updated_at = NOW()
        WHERE id = ?
      `, [
        inspected_quantity, passed_quantity, rejected_quantity,
        overall_result, JSON.stringify(defects_found || []),
        inspection_notes, JSON.stringify(evidence_photos || []), id
      ]);
      
      // Update transfer item QC status if transfer_item_id exists
      const [inspection] = await connection.query(
        'SELECT transfer_item_id FROM receiving_qc_inspections WHERE id = ?', [id]
      );
      
      if (inspection[0]?.transfer_item_id) {
        await connection.query(`
          UPDATE inter_factory_transfer_items 
          SET qc_status = ?, qc_passed_qty = ?, updated_at = NOW()
          WHERE id = ?
        `, [overall_result, passed_quantity, inspection[0].transfer_item_id]);
      }
      
      await connection.commit();
      
      res.json({
        success: true,
        message: 'Inspection completed',
        data: {
          id,
          overall_result,
          passed_quantity,
          rejected_quantity
        }
      });
      
    } catch (error) {
      await connection.rollback();
      console.error('Complete inspection error:', error);
      res.status(500).json({ success: false, message: error.message });
    } finally {
      connection.release();
    }
  }
  
  /**
   * Check if batch is QC cleared (for blind spot protection)
   */
  static async checkBatchQcStatus(req, res) {
    try {
      const { batchId } = req.params;
      
      // Check if batch came from transfer
      const [transferCheck] = await pool.query(`
        SELECT ti.id as transfer_item_id, t.id as transfer_id
        FROM inter_factory_transfer_items ti
        JOIN inter_factory_transfers t ON ti.transfer_id = t.id
        WHERE ti.batch_id = ?
      `, [batchId]);
      
      if (transferCheck.length === 0) {
        // Not from transfer, no QC needed
        return res.json({
          success: true,
          data: {
            batch_id: parseInt(batchId),
            requires_qc: false,
            qc_cleared: true,
            message: 'Batch is not from inter-factory transfer'
          }
        });
      }
      
      // Check QC status
      const [qcCheck] = await pool.query(`
        SELECT id, qc_status, overall_result, passed_quantity
        FROM receiving_qc_inspections
        WHERE batch_id = ? AND qc_status = 'completed'
      `, [batchId]);
      
      if (qcCheck.length === 0) {
        return res.json({
          success: true,
          data: {
            batch_id: parseInt(batchId),
            requires_qc: true,
            qc_cleared: false,
            message: 'Batch has not been QC inspected'
          }
        });
      }
      
      const qc = qcCheck[0];
      const isCleared = qc.overall_result === 'passed' || qc.overall_result === 'partial_pass';
      
      res.json({
        success: true,
        data: {
          batch_id: parseInt(batchId),
          requires_qc: true,
          qc_cleared: isCleared,
          qc_result: qc.overall_result,
          passed_quantity: qc.passed_quantity,
          message: isCleared ? 'Batch is QC cleared' : 'Batch failed QC inspection'
        }
      });
      
    } catch (error) {
      console.error('Check batch QC status error:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }
  
  /**
   * Get QC summary for dashboard
   */
  static async getQcSummary(req, res) {
    try {
      const { days = 7 } = req.query;
      
      // Daily defect rate trend
      const [trend] = await pool.query(`
        SELECT 
          DATE(inspection_date) as date,
          COUNT(*) as total_inspections,
          SUM(passed_quantity) as total_passed,
          SUM(rejected_quantity) as total_rejected,
          SUM(inspected_quantity) as total_inspected,
          ROUND(
            CASE WHEN SUM(inspected_quantity) > 0 
              THEN SUM(rejected_quantity) * 100.0 / SUM(inspected_quantity) 
              ELSE 0 
            END, 2
          ) as defect_rate
        FROM receiving_qc_inspections
        WHERE inspection_date >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
          AND qc_status = 'completed'
        GROUP BY DATE(inspection_date)
        ORDER BY date
      `, [parseInt(days)]);
      
      // Overall stats
      const [stats] = await pool.query(`
        SELECT 
          COUNT(*) as total_inspections,
          SUM(CASE WHEN overall_result = 'passed' THEN 1 ELSE 0 END) as passed_count,
          SUM(CASE WHEN overall_result = 'partial_pass' THEN 1 ELSE 0 END) as partial_count,
          SUM(CASE WHEN overall_result = 'rejected' THEN 1 ELSE 0 END) as rejected_count,
          SUM(CASE WHEN qc_status = 'pending' THEN 1 ELSE 0 END) as pending_count
        FROM receiving_qc_inspections
        WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
      `, [parseInt(days)]);
      
      res.json({
        success: true,
        data: {
          trend,
          summary: stats[0],
          period_days: parseInt(days)
        }
      });
      
    } catch (error) {
      console.error('Get QC summary error:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }
}

module.exports = ReceivingQcController;
