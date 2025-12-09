const { QueryTypes } = require('sequelize');

/**
 * Get QC Dashboard Summary Statistics
 */
exports.getDashboardSummary = async (req, res) => {
  try {
    const factoryId = req.user?.factory_id || 1;
    
    // Get inspection summary
    const inspectionStats = await req.factoryDb.query(`
      SELECT 
        COUNT(*) as total_inspections,
        SUM(CASE WHEN status = 'passed' THEN 1 ELSE 0 END) as passed_inspections,
        SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed_inspections,
        SUM(CASE WHEN status = 'partial' THEN 1 ELSE 0 END) as partial_inspections,
        SUM(CASE WHEN approval_status = 'pending' THEN 1 ELSE 0 END) as pending_approvals,
        SUM(quantity_inspected) as total_quantity_inspected,
        SUM(quantity_passed) as total_quantity_passed,
        SUM(quantity_failed) as total_quantity_failed
      FROM qc_inspections
      WHERE factory_id = ?
    `, { replacements: [factoryId], type: QueryTypes.SELECT });
    
    const stats = inspectionStats[0];
    const passRate = stats.total_quantity_inspected > 0
      ? ((stats.total_quantity_passed / stats.total_quantity_inspected) * 100).toFixed(2)
      : 0;
    
    res.json({
      success: true,
      data: {
        totalInspections: parseInt(stats.total_inspections) || 0,
        passedInspections: parseInt(stats.passed_inspections) || 0,
        failedInspections: parseInt(stats.failed_inspections) || 0,
        partialInspections: parseInt(stats.partial_inspections) || 0,
        pendingApprovals: parseInt(stats.pending_approvals) || 0,
        totalQuantityInspected: parseInt(stats.total_quantity_inspected) || 0,
        totalQuantityPassed: parseInt(stats.total_quantity_passed) || 0,
        totalQuantityFailed: parseInt(stats.total_quantity_failed) || 0,
        passRate: parseFloat(passRate)
      }
    });
  } catch (error) {
    console.error('Error getting dashboard summary:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil ringkasan dashboard',
      error: error.message
    });
  }
};

/**
 * Get Defects by Severity
 */
exports.getDefectsBySeverity = async (req, res) => {
  try {
    const factoryId = req.user?.factory_id || 1;
    
    const defects = await req.factoryDb.query(`
      SELECT 
        d.defect_category,
        COUNT(*) as count,
        SUM(d.quantity) as total_quantity
      FROM qc_defects d
      INNER JOIN qc_inspections i ON d.inspection_id = i.id
      WHERE i.factory_id = ?
      GROUP BY d.defect_category
      ORDER BY total_quantity DESC
    `, { replacements: [factoryId], type: QueryTypes.SELECT });
    
    res.json({
      success: true,
      data: defects
    });
  } catch (error) {
    console.error('Error getting defects by severity:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil data defect berdasarkan severity',
      error: error.message
    });
  }
};

/**
 * Get Defects by Type
 */
exports.getDefectsByType = async (req, res) => {
  try {
    const factoryId = req.user?.factory_id || 1;
    const limit = parseInt(req.query.limit) || 10;
    
    const defects = await req.factoryDb.query(`
      SELECT 
        d.defect_type,
        d.defect_category,
        COUNT(*) as count,
        SUM(d.quantity) as total_quantity
      FROM qc_defects d
      INNER JOIN qc_inspections i ON d.inspection_id = i.id
      WHERE i.factory_id = ?
      GROUP BY d.defect_type, d.defect_category
      ORDER BY total_quantity DESC
      LIMIT ?
    `, { replacements: [factoryId, limit], type: QueryTypes.SELECT });
    
    res.json({
      success: true,
      data: defects
    });
  } catch (error) {
    console.error('Error getting defects by type:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil data defect berdasarkan type',
      error: error.message
    });
  }
};

/**
 * Get Recent Inspections
 */
exports.getRecentInspections = async (req, res) => {
  try {
    const factoryId = req.user?.factory_id || 1;
    const limit = parseInt(req.query.limit) || 10;
    
    const inspections = await req.factoryDb.query(`
      SELECT 
        i.*,
        u.username as inspector_name
      FROM qc_inspections i
      LEFT JOIN users u ON i.inspector_id = u.id
      WHERE i.factory_id = ?
      ORDER BY i.created_at DESC
      LIMIT ?
    `, { replacements: [factoryId, limit], type: QueryTypes.SELECT });
    
    res.json({
      success: true,
      data: inspections
    });
  } catch (error) {
    console.error('Error getting recent inspections:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil data inspeksi terbaru',
      error: error.message
    });
  }
};

/**
 * Get Pass Rate Trend
 */
exports.getPassRateTrend = async (req, res) => {
  try {
    const factoryId = req.user?.factory_id || 1;
    const days = parseInt(req.query.days) || 30;
    
    const trend = await req.factoryDb.query(`
      SELECT 
        DATE(inspection_date) as date,
        COUNT(*) as total_inspections,
        SUM(quantity_inspected) as total_quantity,
        SUM(quantity_passed) as total_passed,
        SUM(quantity_failed) as total_failed,
        ROUND((SUM(quantity_passed) / SUM(quantity_inspected)) * 100, 2) as pass_rate
      FROM qc_inspections
      WHERE factory_id = ?
        AND inspection_date >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
      GROUP BY DATE(inspection_date)
      ORDER BY date ASC
    `, { replacements: [factoryId, days], type: QueryTypes.SELECT });
    
    res.json({
      success: true,
      data: trend
    });
  } catch (error) {
    console.error('Error getting pass rate trend:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil trend pass rate',
      error: error.message
    });
  }
};

/**
 * Get Defects List with Filters
 */
exports.getDefectsList = async (req, res) => {
  try {
    const factoryId = req.user?.factory_id || 1;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    
    const { severity, status, defect_type, item_type } = req.query;
    
    // Build WHERE clause
    let whereClauses = ['i.factory_id = ?'];
    let params = [factoryId];
    
    if (severity) {
      whereClauses.push('d.defect_category = ?');
      params.push(severity);
    }
    
    if (status) {
      whereClauses.push('d.status = ?');
      params.push(status);
    }
    
    if (defect_type) {
      whereClauses.push('d.defect_type = ?');
      params.push(defect_type);
    }
    
    if (item_type) {
      whereClauses.push('i.item_type = ?');
      params.push(item_type);
    }
    
    const whereClause = whereClauses.join(' AND ');
    
    // Get total count
    const [countResult] = await req.factoryDb.query(`
      SELECT COUNT(*) as total
      FROM qc_defects d
      INNER JOIN qc_inspections i ON d.inspection_id = i.id
      WHERE ${whereClause}
    `, { replacements: params, type: QueryTypes.SELECT });
    
    const total = countResult.total;
    
    // Get defects
    const defects = await req.factoryDb.query(`
      SELECT 
        d.*,
        i.inspection_number,
        i.inspection_date,
        i.item_type,
        i.item_id,
        i.batch_number,
        CASE 
          WHEN i.item_type = 'material' THEN m.name
          WHEN i.item_type = 'product' THEN p.name
          ELSE 'Unknown'
        END as item_name,
        CONCAT('DEF-', LPAD(d.id, 6, '0')) as defect_code,
        d.defect_type as defect_name,
        d.defect_category as severity,
        d.location as defect_location,
        d.notes as root_cause,
        d.corrective_action as action_taken,
        0 as rework_cost
      FROM qc_defects d
      INNER JOIN qc_inspections i ON d.inspection_id = i.id
      LEFT JOIN raw_materials m ON i.item_type = 'material' AND i.item_id = m.id
      LEFT JOIN products p ON i.item_type = 'product' AND i.item_id = p.id
      WHERE ${whereClause}
      ORDER BY i.inspection_date DESC, d.created_at DESC
      LIMIT ? OFFSET ?
    `, { replacements: [...params, limit, offset], type: QueryTypes.SELECT });
    
    // Get user IDs for created_by
    const userIds = [...new Set(defects.map(d => d.action_taken_by).filter(Boolean))];
    let users = [];
    
    if (userIds.length > 0) {
      users = await req.authDb.query(
        `SELECT id, full_name FROM users WHERE id IN (${userIds.map(() => '?').join(',')})`,
        { replacements: userIds, type: QueryTypes.SELECT }
      );
    }
    
    const userMap = {};
    users.forEach(u => { userMap[u.id] = u.full_name; });
    
    // Attach user names to defects
    defects.forEach(d => {
      d.created_by_name = userMap[d.action_taken_by] || null;
    });
    
    res.json({
      success: true,
      data: {
        defects,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    console.error('Error getting defects list:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil daftar defect',
      error: error.message
    });
  }
};

/**
 * Get KPI Dashboard Data
 */
exports.getKPI = async (req, res) => {
  try {
    const factoryId = req.query.factory_id || req.user?.factory_id || 1;
    const { start_date, end_date, item_type } = req.query;
    
    let dateFilter = '';
    let params = [factoryId];
    
    if (start_date && end_date) {
      dateFilter = 'AND i.inspection_date BETWEEN ? AND ?';
      params.push(start_date, end_date);
    }
    
    if (item_type) {
      dateFilter += ' AND i.item_type = ?';
      params.push(item_type);
    }
    
    const [kpiData] = await req.factoryDb.query(`
      SELECT 
        COUNT(DISTINCT i.id) as total_inspections,
        COALESCE(SUM(d.quantity), 0) as total_defects,
        0 as total_copq,
        ROUND((SUM(i.quantity_passed) / NULLIF(SUM(i.quantity_inspected), 0)) * 100, 2) as pass_rate
      FROM qc_inspections i
      LEFT JOIN qc_defects d ON i.id = d.inspection_id
      WHERE i.factory_id = ? ${dateFilter}
    `, { replacements: params, type: QueryTypes.SELECT });
    
    res.json({
      success: true,
      data: kpiData
    });
  } catch (error) {
    console.error('Error getting KPI:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * Get Pareto Chart Data (Top Defects)
 */
exports.getPareto = async (req, res) => {
  try {
    const factoryId = req.query.factory_id || req.user?.factory_id || 1;
    const { start_date, end_date, item_type } = req.query;
    
    let dateFilter = '';
    let params = [factoryId];
    
    if (start_date && end_date) {
      dateFilter = 'AND i.inspection_date BETWEEN ? AND ?';
      params.push(start_date, end_date);
    }
    
    if (item_type) {
      dateFilter += ' AND i.item_type = ?';
      params.push(item_type);
    }
    
    const paretoData = await req.factoryDb.query(`
      SELECT 
        d.defect_type,
        d.defect_category,
        COUNT(*) as frequency,
        SUM(d.quantity) as total_quantity
      FROM qc_defects d
      INNER JOIN qc_inspections i ON d.inspection_id = i.id
      WHERE i.factory_id = ? ${dateFilter}
      GROUP BY d.defect_type, d.defect_category
      ORDER BY total_quantity DESC
      LIMIT 10
    `, { replacements: params, type: QueryTypes.SELECT });
    
    res.json({
      success: true,
      data: paretoData
    });
  } catch (error) {
    console.error('Error getting Pareto data:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * Get Root Cause Analysis Data
 */
exports.getRootCause = async (req, res) => {
  try {
    const factoryId = req.query.factory_id || req.user?.factory_id || 1;
    const { start_date, end_date, item_type } = req.query;
    
    let dateFilter = '';
    let params = [factoryId];
    
    if (start_date && end_date) {
      dateFilter = 'AND i.inspection_date BETWEEN ? AND ?';
      params.push(start_date, end_date);
    }
    
    if (item_type) {
      dateFilter += ' AND i.item_type = ?';
      params.push(item_type);
    }
    
    // Use notes (root_cause) from defects table - contains 6M analysis
    const rootCauseData = await req.factoryDb.query(`
      SELECT 
        SUBSTRING_INDEX(d.notes, ':', 1) as root_cause,
        COUNT(*) as frequency,
        SUM(d.quantity) as total_quantity
      FROM qc_defects d
      INNER JOIN qc_inspections i ON d.inspection_id = i.id
      WHERE i.factory_id = ? ${dateFilter}
        AND d.notes IS NOT NULL
      GROUP BY SUBSTRING_INDEX(d.notes, ':', 1)
      ORDER BY total_quantity DESC
      LIMIT 10
    `, { replacements: params, type: QueryTypes.SELECT });
    
    res.json({
      success: true,
      data: rootCauseData
    });
  } catch (error) {
    console.error('Error getting root cause data:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * Get COPQ Trend Data
 */
exports.getCOPQTrend = async (req, res) => {
  try {
    const factoryId = req.query.factory_id || req.user?.factory_id || 1;
    const { start_date, end_date, item_type } = req.query;
    
    let dateFilter = '';
    let params = [factoryId];
    
    if (start_date && end_date) {
      dateFilter = 'AND DATE(i.inspection_date) BETWEEN ? AND ?';
      params.push(start_date, end_date);
    }
    
    if (item_type) {
      dateFilter += ' AND i.item_type = ?';
      params.push(item_type);
    }
    
    // Return defect count trend instead of cost (since unit_cost column doesn't exist)
    const trendData = await req.factoryDb.query(`
      SELECT 
        DATE(i.inspection_date) as date,
        COALESCE(SUM(d.quantity), 0) as copq
      FROM qc_inspections i
      LEFT JOIN qc_defects d ON i.id = d.inspection_id
      WHERE i.factory_id = ? ${dateFilter}
      GROUP BY DATE(i.inspection_date)
      ORDER BY date ASC
    `, { replacements: params, type: QueryTypes.SELECT });
    
    res.json({
      success: true,
      data: trendData
    });
  } catch (error) {
    console.error('Error getting COPQ trend:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * Get Category Performance Data
 */
exports.getCategoryPerformance = async (req, res) => {
  try {
    const factoryId = req.query.factory_id || req.user?.factory_id || 1;
    const { start_date, end_date, item_type } = req.query;
    
    let dateFilter = '';
    let params = [factoryId];
    
    if (start_date && end_date) {
      dateFilter = 'AND i.inspection_date BETWEEN ? AND ?';
      params.push(start_date, end_date);
    }
    
    if (item_type) {
      dateFilter += ' AND i.item_type = ?';
      params.push(item_type);
    }
    
    const categoryData = await req.factoryDb.query(`
      SELECT 
        d.defect_category,
        COUNT(*) as frequency,
        SUM(d.quantity) as total_quantity,
        AVG(d.quantity) as avg_quantity
      FROM qc_defects d
      INNER JOIN qc_inspections i ON d.inspection_id = i.id
      WHERE i.factory_id = ? ${dateFilter}
      GROUP BY d.defect_category
      ORDER BY total_quantity DESC
    `, { replacements: params, type: QueryTypes.SELECT });
    
    res.json({
      success: true,
      data: categoryData
    });
  } catch (error) {
    console.error('Error getting category performance:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};
