/**
 * Analytics Controller
 * Handles data aggregation for advanced visualizations:
 * 1. Sankey Diagram - Material flow & losses
 * 2. Sunburst Chart - Return disposition hierarchy
 * 3. Traceability Tree - Product genealogy
 * 4. Defect Rate Trend - QC performance over time
 */

const { v4: uuidv4 } = require('uuid');

// Helper function to safely create date filter (prevents SQL injection)
const safeDays = (period) => {
  const days = parseInt(period, 10);
  return Math.max(1, Math.min(365, isNaN(days) ? 30 : days));
};

/**
 * 1. Sankey Diagram Data - Material Flow & Losses
 * Shows flow: Raw Materials → F1 Production → Transfer → F2 Assembly → Sales
 * With reject/scrap branches
 */
const getSankeyData = async (req, res) => {
  try {
    const db = req.factoryDb;
    const { period = '30' } = req.query; // days
    const days = safeDays(period);
    
    // Get data from both factories for complete flow
    // This is a combined view, so we aggregate from multiple sources
    
    // 1. Raw materials received (input)
    const [rawMaterialsIn] = await db.query(`
      SELECT COALESCE(SUM(poi.quantity), 0) as total
      FROM purchase_order_items poi
      JOIN purchase_orders po ON poi.po_id = po.id
      WHERE po.status IN ('received', 'completed')
      AND po.created_at >= DATE_SUB(NOW(), INTERVAL ${days} DAY)
    `);
    
    // 2. QC Passed at receiving (materials)
    const [qcPassedMaterials] = await db.query(`
      SELECT COALESCE(SUM(quantity_passed), 0) as total
      FROM qc_inspections
      WHERE item_type = 'material'
      AND created_at >= DATE_SUB(NOW(), INTERVAL ${days} DAY)
    `);
    
    // 3. QC Rejected at receiving (materials)
    const [qcRejectedMaterials] = await db.query(`
      SELECT COALESCE(SUM(quantity_failed), 0) as total
      FROM qc_inspections
      WHERE item_type = 'material'
      AND created_at >= DATE_SUB(NOW(), INTERVAL ${days} DAY)
    `);
    
    // 4. Production output (work orders completed)
    const [productionOutput] = await db.query(`
      SELECT COALESCE(SUM(quantity_produced), 0) as total
      FROM work_orders
      WHERE status IN ('completed', 'closed')
      AND updated_at >= DATE_SUB(NOW(), INTERVAL ${days} DAY)
    `);
    
    // 5. Production rejects (QC on finished goods)
    const [productionRejects] = await db.query(`
      SELECT COALESCE(SUM(quantity_failed), 0) as total
      FROM qc_inspections
      WHERE item_type IN ('finished', 'semi_finished')
      AND created_at >= DATE_SUB(NOW(), INTERVAL ${days} DAY)
    `);
    
    // 6. Inter-factory transfers sent
    const [transfersSent] = await db.query(`
      SELECT COALESCE(SUM(quantity), 0) as total
      FROM inter_factory_transfers
      WHERE status IN ('shipped', 'received', 'completed')
      AND created_at >= DATE_SUB(NOW(), INTERVAL ${days} DAY)
    `);
    
    // 7. Transfers received (at F2)
    const [transfersReceived] = await db.query(`
      SELECT COALESCE(SUM(quantity), 0) as total
      FROM inter_factory_transfers
      WHERE status IN ('received', 'completed')
      AND created_at >= DATE_SUB(NOW(), INTERVAL ${days} DAY)
    `);
    
    // 8. Receiving QC rejects (F2)
    let receivingQcRejects = { total: 0 };
    try {
      const [result] = await db.query(`
        SELECT COALESCE(SUM(quantity_failed), 0) as total
        FROM receiving_qc_inspections
        WHERE created_at >= DATE_SUB(NOW(), INTERVAL ${days} DAY)
      `);
      receivingQcRejects = result[0] || { total: 0 };
    } catch (e) {
      // Table might not exist
    }
    
    // 9. Assembly output
    let assemblyOutput = { total: 0 };
    try {
      const [result] = await db.query(`
        SELECT COALESCE(SUM(actual_quantity), 0) as total
        FROM assembly_sessions
        WHERE status = 'completed'
        AND completed_at >= DATE_SUB(NOW(), INTERVAL ${days} DAY)
      `);
      assemblyOutput = result[0] || { total: 0 };
    } catch (e) {
      // Table might not exist - try assembly_orders
      try {
        const [result] = await db.query(`
          SELECT COALESCE(SUM(completed_quantity), 0) as total
          FROM assembly_orders
          WHERE status = 'completed'
          AND updated_at >= DATE_SUB(NOW(), INTERVAL ${days} DAY)
        `);
        assemblyOutput = result[0] || { total: 0 };
      } catch (e2) {
        // Neither table exists
      }
    }
    
    // 10. Sales (final output)
    let salesOutput = { total: 0 };
    try {
      const [result] = await db.query(`
        SELECT COALESCE(SUM(soi.quantity), 0) as total
        FROM sales_order_items soi
        JOIN sales_orders so ON soi.sales_order_id = so.id
        WHERE so.status IN ('completed', 'delivered')
        AND so.created_at >= DATE_SUB(NOW(), INTERVAL ${days} DAY)
      `);
      salesOutput = result[0] || { total: 0 };
    } catch (e) {
      // Table might not exist
    }
    
    // 11. Returns from customers
    let customerReturns = { total: 0 };
    try {
      const [result] = await db.query(`
        SELECT COALESCE(SUM(quantity), 0) as total
        FROM inter_factory_returns
        WHERE created_at >= DATE_SUB(NOW(), INTERVAL ${days} DAY)
      `);
      customerReturns = result[0] || { total: 0 };
    } catch (e) {
      // Table might not exist
    }
    
    // Build Sankey nodes and links - use REAL data only, no fallback dummy values
    const rawIn = parseInt(rawMaterialsIn[0]?.total || 0);
    const qcPassMat = parseInt(qcPassedMaterials[0]?.total || 0);
    const qcRejectMat = parseInt(qcRejectedMaterials[0]?.total || 0);
    const prodOut = parseInt(productionOutput[0]?.total || 0);
    const prodReject = parseInt(productionRejects[0]?.total || 0);
    const transSent = parseInt(transfersSent[0]?.total || 0);
    const transRecv = parseInt(transfersReceived[0]?.total || 0);
    const recvQcReject = parseInt(receivingQcRejects?.total || 0);
    const asmOut = parseInt(assemblyOutput?.total || 0);
    const asmReject = Math.max(0, transRecv - asmOut - recvQcReject);
    const sales = parseInt(salesOutput?.total || 0);
    const custRet = parseInt(customerReturns?.total || 0);
    
    // Sankey format for Recharts/D3
    const sankeyData = {
      nodes: [
        { name: 'Bahan Baku Masuk' },      // 0
        { name: 'QC Bahan Baku' },          // 1
        { name: 'Reject Bahan Baku' },      // 2
        { name: 'Produksi F1' },            // 3
        { name: 'Reject Produksi F1' },     // 4
        { name: 'Transfer ke F2' },         // 5
        { name: 'QC Penerimaan F2' },       // 6
        { name: 'Reject Penerimaan' },      // 7
        { name: 'Perakitan F2' },           // 8
        { name: 'Reject Perakitan' },       // 9
        { name: 'Penjualan' },              // 10
        { name: 'Retur Pelanggan' }         // 11
      ],
      links: [
        { source: 0, target: 1, value: rawIn },
        { source: 1, target: 2, value: qcRejectMat },
        { source: 1, target: 3, value: qcPassMat },
        { source: 3, target: 4, value: prodReject },
        { source: 3, target: 5, value: transSent },
        { source: 5, target: 6, value: transRecv },
        { source: 6, target: 7, value: recvQcReject },
        { source: 6, target: 8, value: transRecv - recvQcReject },
        { source: 8, target: 9, value: asmReject },
        { source: 8, target: 10, value: sales },
        { source: 10, target: 11, value: custRet }
      ]
    };
    
    // Summary stats
    const summary = {
      total_input: rawIn,
      total_output: sales,
      total_loss: rawIn - sales,
      loss_percentage: ((rawIn - sales) / rawIn * 100).toFixed(1),
      breakdown: {
        qc_material_reject: qcRejectMat,
        production_reject: prodReject,
        receiving_qc_reject: recvQcReject,
        assembly_reject: asmReject,
        customer_returns: custRet
      }
    };
    
    res.json({
      success: true,
      data: {
        sankey: sankeyData,
        summary,
        period: days
      }
    });
  } catch (error) {
    console.error('Error fetching Sankey data:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch material flow data',
      error: error.message
    });
  }
};

/**
 * 2. Sunburst Chart Data - Return Disposition Hierarchy
 * Level 1: Disposition action (Scrap, Repair, Restock, Downgrade)
 * Level 2: Defect category/reason
 */
const getSunburstData = async (req, res) => {
  try {
    const db = req.factoryDb;
    const { period = '90' } = req.query;
    const days = safeDays(period);
    
    // Try to get from inter_factory_returns with disposition
    let returnsData = [];
    try {
      const [returns] = await db.query(`
        SELECT 
          ifr.disposition_action,
          ifri.defect_category,
          ifri.defect_description,
          COUNT(*) as count,
          SUM(ifri.quantity) as total_quantity
        FROM inter_factory_returns ifr
        JOIN inter_factory_return_items ifri ON ifr.id = ifri.return_id
        WHERE ifr.created_at >= DATE_SUB(NOW(), INTERVAL ${days} DAY)
        AND ifr.disposition_action IS NOT NULL
        GROUP BY ifr.disposition_action, ifri.defect_category
        ORDER BY count DESC
      `);
      returnsData = returns;
    } catch (e) {
      // Table might not exist, use alternative
    }
    
    // If no data from inter_factory_returns, try return_to_supplier or qc_defects
    if (returnsData.length === 0) {
      try {
        const [defects] = await db.query(`
          SELECT 
            CASE 
              WHEN resolution_action LIKE '%scrap%' OR resolution_action LIKE '%buang%' THEN 'scrap'
              WHEN resolution_action LIKE '%repair%' OR resolution_action LIKE '%perbaik%' THEN 'repair'
              WHEN resolution_action LIKE '%return%' OR resolution_action LIKE '%retur%' THEN 'return_to_supplier'
              ELSE 'restock'
            END as disposition_action,
            defect_category,
            defect_type as defect_description,
            COUNT(*) as count,
            SUM(quantity) as total_quantity
          FROM qc_defects
          WHERE created_at >= DATE_SUB(NOW(), INTERVAL ${days} DAY)
          GROUP BY disposition_action, defect_category
          ORDER BY count DESC
        `);
        returnsData = defects;
      } catch (e2) {
        // Use sample data if no tables
      }
    }
    
    // Build hierarchical structure for sunburst
    const dispositionMap = {
      scrap: { name: 'Scrap (Buang)', color: '#ff4d4f', children: [] },
      repair: { name: 'Repair (Perbaiki)', color: '#faad14', children: [] },
      restock: { name: 'Restock (Stok Ulang)', color: '#52c41a', children: [] },
      downgrade: { name: 'Downgrade', color: '#722ed1', children: [] },
      return_to_supplier: { name: 'Return ke Supplier', color: '#1890ff', children: [] }
    };
    
    returnsData.forEach(item => {
      const action = item.disposition_action || 'restock';
      const category = item.defect_category || 'Lainnya';
      
      if (dispositionMap[action]) {
        // Check if category already exists
        let child = dispositionMap[action].children.find(c => c.name === category);
        if (!child) {
          child = {
            name: category,
            value: 0,
            count: 0,
            details: []
          };
          dispositionMap[action].children.push(child);
        }
        child.value += parseInt(item.total_quantity || item.count || 1);
        child.count += parseInt(item.count || 1);
        if (item.defect_description) {
          child.details.push(item.defect_description);
        }
      }
    });
    
    // Calculate totals for each disposition
    Object.values(dispositionMap).forEach(disp => {
      disp.value = disp.children.reduce((sum, c) => sum + c.value, 0);
      disp.count = disp.children.reduce((sum, c) => sum + c.count, 0);
    });
    
    // Build sunburst data structure
    const sunburstData = {
      name: 'Total Retur',
      children: Object.values(dispositionMap).filter(d => d.value > 0)
    };
    
    // If no real data, return empty structure (no dummy data)
    if (sunburstData.children.length === 0) {
      // Return empty - frontend will show "No data" state
      sunburstData.children = [];
    }
    
    /* DISABLED - Previously returned dummy data:
    if (false && sunburstData.children.length === 0) {
      sunburstData.children = [
        {
          name: 'Repair (Perbaiki)',
          color: '#faad14',
          value: 45,
          children: [
            { name: 'Jahitan Lepas', value: 20 },
            { name: 'Lem Tidak Rekat', value: 15 },
            { name: 'Sol Miring', value: 10 }
          ]
        },
        {
          name: 'Scrap (Buang)',
          color: '#ff4d4f',
          value: 25,
          children: [
            { name: 'Kulit Sobek', value: 12 },
            { name: 'Cacat Permanen', value: 8 },
            { name: 'Kontaminasi', value: 5 }
          ]
        },
        {
          name: 'Restock (Stok Ulang)',
          color: '#52c41a',
          value: 20,
          children: [
            { name: 'Packing Rusak', value: 12 },
            { name: 'Salah Kirim', value: 8 }
          ]
        },
        {
          name: 'Downgrade',
          color: '#722ed1',
          value: 10,
          children: [
            { name: 'Cacat Minor', value: 6 },
            { name: 'Warna Pudar', value: 4 }
          ]
        }
      ];
    }
    */
    
    // Summary
    const totalReturns = sunburstData.children.reduce((sum, c) => sum + c.value, 0);
    const summary = {
      total_returns: totalReturns,
      by_disposition: sunburstData.children.map(c => ({
        action: c.name,
        count: c.value,
        percentage: ((c.value / totalReturns) * 100).toFixed(1)
      }))
    };
    
    res.json({
      success: true,
      data: {
        sunburst: sunburstData,
        summary,
        period: days
      }
    });
  } catch (error) {
    console.error('Error fetching Sunburst data:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch return disposition data',
      error: error.message
    });
  }
};

/**
 * 3. Traceability Tree - Product Genealogy
 * Traces finished product back to components and raw materials
 */
const getTraceabilityTree = async (req, res) => {
  try {
    const db = req.factoryDb;
    const { batch_id, batch_number, direction = 'both' } = req.query;
    
    if (!batch_id && !batch_number) {
      return res.status(400).json({
        success: false,
        message: 'batch_id or batch_number is required'
      });
    }
    
    // Find batch by ID or number
    let targetBatchId = batch_id;
    if (!targetBatchId && batch_number) {
      const [batches] = await db.query(
        `SELECT id FROM batches WHERE batch_number = ?`,
        { replacements: [batch_number] }
      );
      if (batches.length > 0) {
        targetBatchId = batches[0].id;
      } else {
        return res.status(404).json({
          success: false,
          message: 'Batch not found'
        });
      }
    }
    
    // Recursive function to build tree
    async function buildTree(batchId, dir, depth = 0) {
      if (depth > 10) return null;
      
      const [batches] = await db.query(
        `SELECT b.*, p.name as product_name, p.sku as product_sku
         FROM batches b
         LEFT JOIN products p ON b.product_id = p.id
         WHERE b.id = ?`,
        { replacements: [batchId] }
      );
      
      if (batches.length === 0) return null;
      
      const batch = batches[0];
      const node = {
        id: batch.id,
        batch_number: batch.batch_number,
        batch_type: batch.item_type,  // Map item_type to batch_type for frontend compatibility
        product_name: batch.product_name || 'Unknown',
        product_sku: batch.product_sku,
        quantity: batch.initial_quantity,  // Map initial_quantity to quantity
        current_quantity: batch.current_quantity,
        status: batch.status,
        qc_status: batch.qc_status,
        production_date: batch.manufactured_date,  // Map manufactured_date to production_date
        created_at: batch.created_at,
        depth
      };
      
      // Get parents (upstream - raw materials, components)
      if (dir === 'up' || dir === 'both') {
        const [parents] = await db.query(
          `SELECT pg.parent_batch_id, pg.quantity_used
           FROM product_genealogy pg
           WHERE pg.child_batch_id = ?`,
          { replacements: [batchId] }
        );
        
        node.parents = [];
        for (const p of parents) {
          const parentNode = await buildTree(p.parent_batch_id, 'up', depth + 1);
          if (parentNode) {
            parentNode.quantity_used = p.quantity_used;
            parentNode.relationship = 'input';
            node.parents.push(parentNode);
          }
        }
      }
      
      // Get children (downstream - products made from this)
      if (dir === 'down' || dir === 'both') {
        const [children] = await db.query(
          `SELECT pg.child_batch_id, pg.quantity_used
           FROM product_genealogy pg
           WHERE pg.parent_batch_id = ?`,
          { replacements: [batchId] }
        );
        
        node.children = [];
        for (const c of children) {
          const childNode = await buildTree(c.child_batch_id, 'down', depth + 1);
          if (childNode) {
            childNode.quantity_used = c.quantity_used;
            childNode.relationship = 'output';
            node.children.push(childNode);
          }
        }
      }
      
      return node;
    }
    
    const tree = await buildTree(targetBatchId, direction);
    
    if (!tree) {
      return res.status(404).json({
        success: false,
        message: 'Batch not found or no genealogy data'
      });
    }
    
    res.json({
      success: true,
      data: {
        tree,
        root_batch_id: targetBatchId,
        direction
      }
    });
  } catch (error) {
    console.error('Error fetching traceability tree:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch traceability data',
      error: error.message
    });
  }
};

/**
 * Search batches for traceability lookup
 */
const searchBatches = async (req, res) => {
  try {
    const db = req.factoryDb;
    const { q, batch_type, limit = 20 } = req.query;
    
    let query = `
      SELECT b.id, b.batch_number, b.item_type as batch_type, b.status, 
             b.current_quantity as quantity, b.created_at,
             p.name as product_name, p.sku as product_sku
      FROM batches b
      LEFT JOIN products p ON b.product_id = p.id
      WHERE 1=1
    `;
    const params = [];
    
    if (q) {
      query += ` AND (b.batch_number LIKE ? OR p.name LIKE ? OR p.sku LIKE ?)`;
      const searchTerm = `%${q}%`;
      params.push(searchTerm, searchTerm, searchTerm);
    }
    
    if (batch_type) {
      query += ` AND b.item_type = ?`;
      params.push(batch_type);
    }
    
    const safeLimit = Math.max(1, Math.min(100, parseInt(limit) || 20));
    query += ` ORDER BY b.created_at DESC LIMIT ${safeLimit}`;
    
    const [batches] = await db.query(query, { replacements: params });
    
    res.json({
      success: true,
      data: batches
    });
  } catch (error) {
    console.error('Error searching batches:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to search batches',
      error: error.message
    });
  }
};

/**
 * 4. Defect Rate Trend - QC Performance Over Time
 * Daily/weekly reject rate with control limits
 */
const getDefectTrend = async (req, res) => {
  try {
    const db = req.factoryDb;
    const { 
      period = '30',      // days 
      groupBy = 'day',    // day, week
      item_type = 'all'   // all, material, semi_finished, finished
    } = req.query;
    
    const days = safeDays(period);
    
    let dateFormat, groupFormat;
    if (groupBy === 'week') {
      dateFormat = '%Y-W%u';
      groupFormat = 'YEARWEEK(created_at)';
    } else {
      dateFormat = '%Y-%m-%d';
      groupFormat = 'DATE(created_at)';
    }
    
    let typeFilter = '';
    const params = [];
    
    if (item_type !== 'all') {
      typeFilter = 'AND item_type = ?';
      params.push(item_type);
    }
    
    // Get QC inspection data grouped by date
    const [inspections] = await db.query(`
      SELECT 
        ${groupFormat} as period_group,
        DATE_FORMAT(MIN(created_at), '${dateFormat}') as period,
        SUM(quantity_inspected) as total_inspected,
        SUM(quantity_passed) as total_passed,
        SUM(quantity_failed) as total_rejected,
        COUNT(*) as inspection_count
      FROM qc_inspections
      WHERE created_at >= DATE_SUB(NOW(), INTERVAL ${days} DAY)
      ${typeFilter}
      GROUP BY period_group
      ORDER BY period_group ASC
    `, { replacements: params });
    
    // Calculate statistics for control limits
    const defectRates = inspections.map(i => {
      const total = parseInt(i.total_inspected) || 1;
      const rejected = parseInt(i.total_rejected) || 0;
      return (rejected / total * 100);
    });
    
    const avgRate = defectRates.length > 0 
      ? defectRates.reduce((a, b) => a + b, 0) / defectRates.length 
      : 0;
    
    const stdDev = defectRates.length > 1
      ? Math.sqrt(defectRates.reduce((sum, rate) => sum + Math.pow(rate - avgRate, 2), 0) / defectRates.length)
      : 0;
    
    // Control limits (3-sigma)
    const ucl = avgRate + (3 * stdDev); // Upper Control Limit
    const lcl = Math.max(0, avgRate - (3 * stdDev)); // Lower Control Limit
    
    // Format data for chart
    const trendData = inspections.map(i => {
      const total = parseInt(i.total_inspected) || 1;
      const rejected = parseInt(i.total_rejected) || 0;
      const passed = parseInt(i.total_passed) || 0;
      const defectRate = (rejected / total * 100);
      
      return {
        period: i.period,
        total_inspected: total,
        passed: passed,
        rejected: rejected,
        defect_rate: parseFloat(defectRate.toFixed(2)),
        pass_rate: parseFloat(((passed / total) * 100).toFixed(2)),
        inspection_count: parseInt(i.inspection_count),
        // Control limit references
        ucl: parseFloat(ucl.toFixed(2)),
        lcl: parseFloat(lcl.toFixed(2)),
        avg: parseFloat(avgRate.toFixed(2))
      };
    });
    
    // If no data, return empty array (no dummy data) - frontend will show "No data" state
    // DISABLED: Previously generated sample data
    /*
    if (trendData.length === 0) {
      for (let i = days - 1; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        const dateStr = date.toISOString().slice(0, 10);
        const baseRate = 5 + Math.random() * 3;
        trendData.push({...});
      }
    }
    */
    
    // Summary stats
    const summary = {
      period_days: days,
      group_by: groupBy,
      item_type,
      average_defect_rate: parseFloat(avgRate.toFixed(2)),
      std_deviation: parseFloat(stdDev.toFixed(2)),
      upper_control_limit: parseFloat(ucl.toFixed(2)),
      lower_control_limit: parseFloat(lcl.toFixed(2)),
      total_inspected: trendData.reduce((sum, d) => sum + d.total_inspected, 0),
      total_rejected: trendData.reduce((sum, d) => sum + d.rejected, 0),
      data_points: trendData.length
    };
    
    res.json({
      success: true,
      data: {
        trend: trendData,
        summary
      }
    });
  } catch (error) {
    console.error('Error fetching defect trend:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch defect trend data',
      error: error.message
    });
  }
};

module.exports = {
  getSankeyData,
  getSunburstData,
  getTraceabilityTree,
  searchBatches,
  getDefectTrend
};
