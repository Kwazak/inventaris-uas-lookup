const { QueryTypes } = require('sequelize');
const logger = require('../config/logger');

/**
 * Get dashboard summary statistics
 * Accessible by: admin, staff, viewer
 */
const getDashboardSummary = async (req, res) => {
  try {
    console.log('=== GET DASHBOARD SUMMARY ===');
    console.log('User:', req.user.username, 'Role:', req.user.role);

    // Query active work orders count
    const activeWorkOrders = await req.factoryDb.query(`
      SELECT COUNT(*) as count 
      FROM work_orders 
      WHERE status IN ('pending', 'in_progress')
    `, { type: QueryTypes.SELECT });
    
    // Query pending sales orders count
    const pendingSales = await req.factoryDb.query(`
      SELECT COUNT(*) as count 
      FROM sales_orders 
      WHERE status = 'pending'
    `, { type: QueryTypes.SELECT });
    
    // Query pending purchase orders count
    const pendingPurchases = await req.factoryDb.query(`
      SELECT COUNT(*) as count 
      FROM purchase_orders 
      WHERE status = 'pending'
    `, { type: QueryTypes.SELECT });
    
    // Query for low stock materials (stock < min_stock)
    const lowStockMaterials = await req.factoryDb.query(`
      SELECT COUNT(*) as count 
      FROM raw_materials 
      WHERE stock < min_stock AND status = 'active'
    `, { type: QueryTypes.SELECT });
    
    // Query for low stock products (stock < min_stock)
    const lowStockProducts = await req.factoryDb.query(`
      SELECT COUNT(*) as count 
      FROM products 
      WHERE stock < min_stock AND status = 'active'
    `, { type: QueryTypes.SELECT });
    
    // Query for recent activity counts (today)
    const recentPOs = await req.factoryDb.query(`
      SELECT COUNT(*) as count 
      FROM purchase_orders 
      WHERE DATE(order_date) = CURDATE()
    `, { type: QueryTypes.SELECT });
    
    const recentSOs = await req.factoryDb.query(`
      SELECT COUNT(*) as count 
      FROM sales_orders 
      WHERE DATE(order_date) = CURDATE()
    `, { type: QueryTypes.SELECT });
    
    const recentWOs = await req.factoryDb.query(`
      SELECT COUNT(*) as count 
      FROM work_orders 
      WHERE DATE(created_at) = CURDATE()
    `, { type: QueryTypes.SELECT });

    const summary = {
      workOrders: {
        active: activeWorkOrders[0]?.count || 0,
        pending: 0,
        inProgress: activeWorkOrders[0]?.count || 0,
        today: recentWOs[0]?.count || 0
      },
      sales: {
        pending: pendingSales[0]?.count || 0,
        today: recentSOs[0]?.count || 0
      },
      purchases: {
        pending: pendingPurchases[0]?.count || 0,
        today: recentPOs[0]?.count || 0
      },
      stock: {
        lowMaterials: lowStockMaterials[0]?.count || 0,
        lowProducts: lowStockProducts[0]?.count || 0
      }
    };

    console.log('✓ Dashboard summary retrieved');
    
    res.json({
      success: true,
      data: summary
    });
  } catch (error) {
    logger.error('Error getting dashboard summary:', error);
    console.error('❌ Error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil data dashboard',
      error: error.message
    });
  }
};

/**
 * Get dashboard statistics
 * Accessible by: admin, staff, viewer
 */
const getDashboardStats = async (req, res) => {
  try {
    console.log('=== GET DASHBOARD STATS ===');
    console.log('User:', req.user.username, 'Role:', req.user.role);

    // Get total counts
    const materialCount = await req.factoryDb.query('SELECT COUNT(*) as count FROM raw_materials WHERE status = "active"', { type: QueryTypes.SELECT });
    const productCount = await req.factoryDb.query('SELECT COUNT(*) as count FROM products WHERE status = "active"', { type: QueryTypes.SELECT });
    const supplierCount = await req.factoryDb.query('SELECT COUNT(*) as count FROM suppliers WHERE status = "active"', { type: QueryTypes.SELECT });
    const customerCount = await req.factoryDb.query('SELECT COUNT(*) as count FROM customers WHERE status = "active"', { type: QueryTypes.SELECT });
    
    // Get total stock value (approximate)
    const materialValue = await req.factoryDb.query('SELECT SUM(stock * unit_price) as value FROM raw_materials WHERE status = "active"', { type: QueryTypes.SELECT });
    const productValue = await req.factoryDb.query('SELECT SUM(stock * unit_price) as value FROM products WHERE status = "active"', { type: QueryTypes.SELECT });
    
    const stats = {
      inventory: {
        materials: materialCount[0]?.count || 0,
        products: productCount[0]?.count || 0,
        materialValue: materialValue[0]?.value || 0,
        productValue: productValue[0]?.value || 0
      },
      partners: {
        suppliers: supplierCount[0]?.count || 0,
        customers: customerCount[0]?.count || 0
      }
    };

    console.log('✓ Dashboard stats retrieved');
    
    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    logger.error('Error getting dashboard stats:', error);
    console.error('❌ Error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil statistik dashboard',
      error: error.message
    });
  }
};

/**
 * Get recent activities
 * Accessible by: admin, staff, viewer
 */
const getRecentActivities = async (req, res) => {
  try {
    console.log('=== GET RECENT ACTIVITIES ===');
    console.log('User:', req.user.username, 'Role:', req.user.role);

    const limit = parseInt(req.query.limit) || 10;
    
    // Get recent stock movements
    const recentMovements = await req.factoryDb.query(`
      SELECT 
        sl.*,
        CASE 
          WHEN sl.item_type = 'material' THEN rm.name
          WHEN sl.item_type = 'product' THEN p.name
        END as item_name
      FROM stock_logs sl
      LEFT JOIN raw_materials rm ON sl.item_type = 'material' AND sl.item_id = rm.id
      LEFT JOIN products p ON sl.item_type = 'product' AND sl.item_id = p.id
      ORDER BY sl.created_at DESC
      LIMIT ?
    `, {
      replacements: [limit],
      type: QueryTypes.SELECT
    });

    // Get unique user IDs
    const userIds = [...new Set(recentMovements.map(m => m.created_by).filter(Boolean))];
    
    // Get users from auth database
    let users = [];
    if (userIds.length > 0) {
      users = await req.authDb.query(
        `SELECT id, full_name FROM users WHERE id IN (${userIds.map(() => '?').join(',')})`,
        { replacements: userIds, type: QueryTypes.SELECT }
      );
    }
    const userMap = {};
    users.forEach(u => { userMap[u.id] = u; });

    // Attach user names
    recentMovements.forEach(movement => {
      movement.created_by_name = userMap[movement.created_by]?.full_name || null;
    });

    console.log('✓ Recent activities retrieved');
    
    res.json({
      success: true,
      data: recentMovements
    });
  } catch (error) {
    logger.error('Error getting recent activities:', error);
    console.error('❌ Error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil aktivitas terbaru',
      error: error.message
    });
  }
};

module.exports = {
  getDashboardSummary,
  getDashboardStats,
  getRecentActivities
};
