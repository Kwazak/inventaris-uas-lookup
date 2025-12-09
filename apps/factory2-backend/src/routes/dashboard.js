const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');

// Get dashboard overview
router.get('/overview', authenticate, async (req, res) => {
  try {
    const { inventoryDb } = req.db;

    // Get counts
    const [materialCount] = await inventoryDb.query('SELECT COUNT(*) as count FROM raw_materials');
    const [productCount] = await inventoryDb.query('SELECT COUNT(*) as count FROM products');
    const [supplierCount] = await inventoryDb.query('SELECT COUNT(*) as count FROM suppliers');
    const [poCount] = await inventoryDb.query('SELECT COUNT(*) as count FROM purchase_orders WHERE status != "completed"');

    res.json({
      success: true,
      data: {
        materials: materialCount[0].count,
        products: productCount[0].count,
        suppliers: supplierCount[0].count,
        pendingOrders: poCount[0].count
      }
    });
  } catch (error) {
    console.error('Error fetching dashboard overview:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch dashboard overview',
      error: error.message
    });
  }
});

// Get dashboard stats
router.get('/stats', authenticate, async (req, res) => {
  try {
    const { inventoryDb } = req.db;

    // Get counts
    const [materialCount] = await inventoryDb.query('SELECT COUNT(*) as count FROM raw_materials');
    const [productCount] = await inventoryDb.query('SELECT COUNT(*) as count FROM products');
    
    // Low stock materials
    const [lowStockMaterials] = await inventoryDb.query(`
      SELECT COUNT(*) as count 
      FROM raw_materials 
      WHERE stock <= min_stock
    `);

    // Low stock products
    const [lowStockProducts] = await inventoryDb.query(`
      SELECT COUNT(*) as count 
      FROM products 
      WHERE stock <= min_stock
    `);

    // Total material stock
    const [totalMaterialStock] = await inventoryDb.query(`
      SELECT COALESCE(SUM(stock), 0) as total 
      FROM raw_materials
    `);

    // Total product stock
    const [totalProductStock] = await inventoryDb.query(`
      SELECT COALESCE(SUM(stock), 0) as total 
      FROM products
    `);

    // Recent stock movements (last 7 days)
    const [recentMovements] = await inventoryDb.query(`
      SELECT COUNT(*) as count 
      FROM stock_logs 
      WHERE created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
    `);

    // Pending purchase orders
    const [pendingPO] = await inventoryDb.query(`
      SELECT COUNT(*) as count 
      FROM purchase_orders 
      WHERE status = 'pending'
    `);

    // In progress work orders (check if table exists)
    let inProgressWO = [{ count: 0 }];
    try {
      [inProgressWO] = await inventoryDb.query(`
        SELECT COUNT(*) as count 
        FROM work_orders 
        WHERE status = 'in_progress'
      `);
    } catch (error) {
      // Table doesn't exist, use default value
      console.log('work_orders table not found, using default value 0');
    }

    // Get materials with stock and category for charts
    const [materials] = await inventoryDb.query(`
      SELECT id, name, sku, stock, category 
      FROM raw_materials 
      ORDER BY stock DESC
      LIMIT 100
    `);

    // Get products with stock and product_type for charts
    const [products] = await inventoryDb.query(`
      SELECT id, name, sku, stock, product_type 
      FROM products 
      ORDER BY stock DESC
      LIMIT 100
    `);

    res.json({
      success: true,
      data: {
        lowStockMaterials: lowStockMaterials[0].count,
        lowStockProducts: lowStockProducts[0].count,
        recentMovements: recentMovements[0].count,
        pendingPurchaseOrders: pendingPO[0].count,
        inProgressWorkOrders: inProgressWO[0].count,
        totalLowStock: lowStockMaterials[0].count + lowStockProducts[0].count,
        // Add materials and products for chart data
        materials: materials,
        products: products,
        // Add dashboard_summary for compatibility with frontend
        dashboard_summary: {
          total_materials: materialCount[0].count,
          total_products: productCount[0].count,
          low_stock_materials: lowStockMaterials[0].count,
          low_stock_products: lowStockProducts[0].count,
          total_material_stock: totalMaterialStock[0].total,
          total_product_stock: totalProductStock[0].total,
          recent_movements: recentMovements[0].count,
          pending_purchase_orders: pendingPO[0].count,
          in_progress_work_orders: inProgressWO[0].count
        }
      }
    });
  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch dashboard stats',
      error: error.message
    });
  }
});

// Get recent activities
router.get('/activities', authenticate, async (req, res) => {
  try {
    const { inventoryDb } = req.db;

    const [activities] = await inventoryDb.query(`
      SELECT 
        'stock' as type,
        movement_type as action,
        CONCAT(item_type, ': ', item_name) as description,
        quantity,
        created_at as timestamp
      FROM stock_logs
      ORDER BY created_at DESC
      LIMIT 10
    `);

    res.json({
      success: true,
      data: activities
    });
  } catch (error) {
    console.error('Error fetching recent activities:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch recent activities',
      error: error.message
    });
  }
});

// Get low stock alerts
router.get('/low-stock', authenticate, async (req, res) => {
  try {
    const { inventoryDb } = req.db;

    const [materials] = await inventoryDb.query(`
      SELECT 
        'material' as type,
        id,
        name,
        stock,
        min_stock,
        unit
      FROM raw_materials
      WHERE stock <= min_stock
      ORDER BY (stock / min_stock) ASC
      LIMIT 10
    `);

    const [products] = await inventoryDb.query(`
      SELECT 
        'product' as type,
        id,
        name,
        stock,
        min_stock,
        unit
      FROM products
      WHERE stock <= min_stock
      ORDER BY (stock / min_stock) ASC
      LIMIT 10
    `);

    res.json({
      success: true,
      data: [...materials, ...products]
    });
  } catch (error) {
    console.error('Error fetching low stock alerts:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch low stock alerts',
      error: error.message
    });
  }
});

// Get production status (work orders)
router.get('/production', authenticate, async (req, res) => {
  try {
    const { inventoryDb } = req.db;

    const [workOrders] = await inventoryDb.query(`
      SELECT 
        wo.work_order_id,
        wo.work_order_number,
        wo.status,
        wo.quantity,
        wo.produced_quantity,
        wo.start_date,
        wo.expected_completion,
        p.name as product_name,
        p.sku as product_sku
      FROM work_orders wo
      JOIN products p ON wo.product_id = p.product_id
      WHERE wo.status IN ('pending', 'in_progress')
      ORDER BY wo.start_date DESC
      LIMIT 10
    `);

    // Calculate summary
    const summary = {
      pending: workOrders.filter(wo => wo.status === 'pending').length,
      inProgress: workOrders.filter(wo => wo.status === 'in_progress').length,
      total: workOrders.length
    };

    res.json({
      success: true,
      data: {
        summary,
        workOrders
      }
    });
  } catch (error) {
    console.error('Error fetching production status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch production status',
      error: error.message
    });
  }
});

module.exports = router;
