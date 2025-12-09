const { QueryTypes } = require('sequelize');
const logger = require('../../config/logger');

// GET /api/qc/statistics - Get QC statistics
exports.getStatistics = async (req, res) => {
  try {
    const { start_date, end_date, item_type } = req.query;

    const conditions = [];
    const params = [];

    if (start_date && end_date) {
      conditions.push('inspection_date BETWEEN ? AND ?');
      params.push(start_date, end_date);
    }

    if (item_type) {
      conditions.push('item_type = ?');
      params.push(item_type);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Total inspections
    const totalResult = await req.factoryDb.query(
      `SELECT COUNT(*) as total FROM qc_inspections ${whereClause}`,
      { replacements: params, type: QueryTypes.SELECT }
    );
    const totalInspections = totalResult[0].total;

    // Inspections by status
    const inspectionsByStatus = await req.factoryDb.query(
      `SELECT status, COUNT(*) as count FROM qc_inspections ${whereClause} GROUP BY status`,
      { replacements: params, type: QueryTypes.SELECT }
    );

    // Inspections by approval status
    const inspectionsByApproval = await req.factoryDb.query(
      `SELECT approval_status, COUNT(*) as count FROM qc_inspections ${whereClause} GROUP BY approval_status`,
      { replacements: params, type: QueryTypes.SELECT }
    );

    // Defects by category (qc_defects table uses defect_category, not severity)
    const defectsBySeverity = await req.factoryDb.query(
      `SELECT d.defect_category as severity, COUNT(*) as count 
       FROM qc_defects d 
       INNER JOIN qc_inspections i ON d.inspection_id = i.id 
       ${whereClause}
       GROUP BY d.defect_category`,
      { replacements: params, type: QueryTypes.SELECT }
    );

    // Pass rate calculation
    const passedConditions = [...conditions, 'status = ?'];
    const passedParams = [...params, 'passed'];
    const passedWhereClause = `WHERE ${passedConditions.join(' AND ')}`;
    
    const passedResult = await req.factoryDb.query(
      `SELECT COUNT(*) as passed FROM qc_inspections ${passedWhereClause}`,
      { replacements: passedParams, type: QueryTypes.SELECT }
    );
    const passedInspections = passedResult[0].passed;
    const passRate = totalInspections > 0 
      ? ((passedInspections / totalInspections) * 100).toFixed(2)
      : 0;

    // Recent inspections
    const recentInspections = await req.factoryDb.query(
      `SELECT * FROM qc_inspections ${whereClause} ORDER BY inspection_date DESC LIMIT 10`,
      { replacements: params, type: QueryTypes.SELECT }
    );

    // Get inspector IDs
    const inspectorIds = [...new Set(recentInspections.map(r => r.inspector_id).filter(Boolean))];
    let inspectors = [];
    if (inspectorIds.length > 0) {
      inspectors = await req.authDb.query(
        `SELECT id, full_name FROM users WHERE id IN (${inspectorIds.map(() => '?').join(',')})`,
        { replacements: inspectorIds, type: QueryTypes.SELECT }
      );
    }
    const inspectorMap = {};
    inspectors.forEach(u => { inspectorMap[u.id] = u; });

    // Attach inspector and item to recent inspections
    for (let inspection of recentInspections) {
      inspection.inspector = inspectorMap[inspection.inspector_id] || null;

      if (inspection.item_type === 'material') {
        const materials = await req.factoryDb.query(
          `SELECT id, sku, name FROM raw_materials WHERE id = ?`,
          { replacements: [inspection.item_id], type: QueryTypes.SELECT }
        );
        inspection.item = materials[0] || null;
      } else if (inspection.item_type === 'product') {
        const products = await req.factoryDb.query(
          `SELECT id, sku, name FROM products WHERE id = ?`,
          { replacements: [inspection.item_id], type: QueryTypes.SELECT }
        );
        inspection.item = products[0] || null;
      }
    }

    res.json({
      success: true,
      data: {
        totalInspections,
        passRate: parseFloat(passRate),
        inspectionsByStatus,
        inspectionsByApproval,
        defectsBySeverity, // changed from defectsByCategory
        recentInspections
      }
    });
  } catch (error) {
    logger.error('Error getting QC statistics:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil statistik QC',
      error: error.message
    });
  }
};

// GET /api/qc/dashboard/stats - Get QC dashboard statistics
exports.getDashboardStats = async (req, res) => {
  try {
    // Total inspections
    const [totalResult] = await req.factoryDb.query(
      'SELECT COUNT(*) as total FROM qc_inspections WHERE factory_id = ?',
      { replacements: [2], type: QueryTypes.SELECT }
    );
    const totalInspections = totalResult.total || 0;

    // Total passed
    const [passedResult] = await req.factoryDb.query(
      'SELECT COUNT(*) as total FROM qc_inspections WHERE factory_id = ? AND status = "passed"',
      { replacements: [2], type: QueryTypes.SELECT }
    );
    const totalPassed = passedResult.total || 0;

    // Total failed
    const [failedResult] = await req.factoryDb.query(
      'SELECT COUNT(*) as total FROM qc_inspections WHERE factory_id = ? AND status = "failed"',
      { replacements: [2], type: QueryTypes.SELECT }
    );
    const totalFailed = failedResult.total || 0;

    // Pending approvals
    const [pendingResult] = await req.factoryDb.query(
      'SELECT COUNT(*) as total FROM qc_inspections WHERE factory_id = ? AND approval_status = "pending"',
      { replacements: [2], type: QueryTypes.SELECT }
    );
    const pendingApprovals = pendingResult.total || 0;

    // Pass rate
    const passRate = totalInspections > 0 
      ? ((totalPassed / totalInspections) * 100).toFixed(2)
      : 0;

    // Inspections by status (for chart)
    const inspectionsByStatus = await req.factoryDb.query(
      'SELECT status, COUNT(*) as count FROM qc_inspections WHERE factory_id = ? GROUP BY status',
      { replacements: [2], type: QueryTypes.SELECT }
    );

    // Inspections by item type (for chart)
    const inspectionsByType = await req.factoryDb.query(
      'SELECT item_type, COUNT(*) as count FROM qc_inspections WHERE factory_id = ? GROUP BY item_type',
      { replacements: [2], type: QueryTypes.SELECT }
    );

    // Recent inspections (last 10)
    const recentInspections = await req.factoryDb.query(
      `SELECT i.*, 
              CASE 
                WHEN i.item_type = 'material' THEN m.name
                WHEN i.item_type = 'product' THEN p.name
              END as item_name,
              u.full_name as inspector_name
       FROM qc_inspections i
       LEFT JOIN raw_materials m ON i.item_type = 'material' AND i.item_id = m.id
       LEFT JOIN products p ON i.item_type = 'product' AND i.item_id = p.id
       LEFT JOIN factory_auth.users u ON i.inspector_id = u.id
       WHERE i.factory_id = ?
       ORDER BY i.inspection_date DESC
       LIMIT 10`,
      { replacements: [2], type: QueryTypes.SELECT }
    );

    // Top defects
    const topDefects = await req.factoryDb.query(
      `SELECT d.defect_category as defect_name,
              SUM(d.quantity) as total_quantity,
              COUNT(DISTINCT d.inspection_id) as occurrences
       FROM qc_defects d
       INNER JOIN qc_inspections i ON d.inspection_id = i.id
       WHERE i.factory_id = ?
       GROUP BY d.defect_category
       ORDER BY total_quantity DESC
       LIMIT 5`,
      { replacements: [2], type: QueryTypes.SELECT }
    );

    res.json({
      success: true,
      data: {
        summary: {
          totalInspections,
          totalPassed,
          totalFailed,
          pendingApprovals,
          passRate: parseFloat(passRate)
        },
        charts: {
          inspectionsByStatus,
          inspectionsByType
        },
        recentInspections,
        topDefects
      }
    });
  } catch (error) {
    logger.error('Error getting QC dashboard stats:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil statistik dashboard QC',
      error: error.message
    });
  }
};
