const { QueryTypes } = require('sequelize');
const logger = require('../config/logger');
const dayjs = require('dayjs');
const relativeTime = require('dayjs/plugin/relativeTime');
require('dayjs/locale/id');

dayjs.extend(relativeTime);
dayjs.locale('id');

/**
 * GET /api/notifications
 * Get user notifications based on system activities
 */
const getNotifications = async (req, res) => {
  try {
    const userId = req.user?.id;
    const { limit = 20, unread_only = false } = req.query;

    const notifications = [];

    // 1. Check low stock materials
    const lowStockMaterials = await req.factoryDb.query(
      `SELECT id, sku, name, stock, min_stock 
       FROM raw_materials 
       WHERE stock <= min_stock 
       ORDER BY (stock / NULLIF(min_stock, 1)) ASC 
       LIMIT 5`,
      { type: QueryTypes.SELECT }
    );

    if (lowStockMaterials.length > 0) {
      notifications.push({
        id: `low-stock-${Date.now()}`,
        type: 'warning',
        title: 'Stok Material Rendah',
        message: `${lowStockMaterials.length} material memiliki stok di bawah minimum`,
        time: dayjs().fromNow(),
        timestamp: new Date(),
        read: false,
        category: 'inventory',
        link: '/inventory/materials',
        data: { materials: lowStockMaterials.slice(0, 3) }
      });
    }

    // 2. Check pending purchase orders
    const pendingPOs = await req.factoryDb.query(
      `SELECT COUNT(*) as count 
       FROM purchase_orders 
       WHERE status = 'pending'`,
      { type: QueryTypes.SELECT }
    );

    if (pendingPOs[0].count > 0) {
      notifications.push({
        id: `pending-po-${Date.now()}`,
        type: 'info',
        title: 'Purchase Order Menunggu Approval',
        message: `${pendingPOs[0].count} PO menunggu untuk di-approve`,
        time: dayjs().fromNow(),
        timestamp: new Date(),
        read: false,
        category: 'purchase',
        link: '/transactions/purchase-orders'
      });
    }

    // 3. Check work orders in progress (skip if table doesn't exist)
    try {
      const activeWOs = await req.factoryDb.query(
        `SELECT id, wo_number, status 
         FROM work_orders 
         WHERE status = 'in_progress' 
         ORDER BY start_date DESC 
         LIMIT 3`,
        { type: QueryTypes.SELECT }
      );

      if (activeWOs.length > 0) {
        notifications.push({
          id: `active-wo-${Date.now()}`,
          type: 'info',
          title: 'Work Order Sedang Berjalan',
          message: `${activeWOs.length} work order sedang dalam proses produksi`,
          time: dayjs().fromNow(),
          timestamp: new Date(),
          read: false,
          category: 'production',
          link: '/transactions/work-orders',
          data: { workOrders: activeWOs }
        });
      }
    } catch (woError) {
      // work_orders table might not exist in this factory (e.g., Factory 2)
      logger.info('work_orders table not found, skipping WO notifications');
    }

    // 4. Check recent QC failures
    const recentQCFailures = await req.factoryDb.query(
      `SELECT COUNT(*) as count 
       FROM qc_inspections 
       WHERE status IN ('failed', 'partial') 
       AND inspection_date >= DATE_SUB(NOW(), INTERVAL 7 DAY)`,
      { type: QueryTypes.SELECT }
    );

    if (recentQCFailures[0].count > 0) {
      notifications.push({
        id: `qc-failures-${Date.now()}`,
        type: 'error',
        title: 'QC Inspection Gagal',
        message: `${recentQCFailures[0].count} inspeksi gagal dalam 7 hari terakhir`,
        time: dayjs().fromNow(),
        timestamp: new Date(),
        read: false,
        category: 'quality',
        link: '/qc/quality-control'
      });
    }

    // 5. Check completed work orders (success notification) - skip if table doesn't exist
    try {
      const completedWOs = await req.factoryDb.query(
        `SELECT wo_number, actual_end_date 
         FROM work_orders 
         WHERE status = 'completed' 
         AND actual_end_date >= DATE_SUB(NOW(), INTERVAL 24 HOUR) 
         ORDER BY actual_end_date DESC 
         LIMIT 3`,
        { type: QueryTypes.SELECT }
      );

      completedWOs.forEach((wo, index) => {
        notifications.push({
          id: `completed-wo-${wo.wo_number}`,
          type: 'success',
          title: 'Work Order Selesai',
          message: `${wo.wo_number} telah selesai diproduksi`,
          time: dayjs(wo.actual_end_date).fromNow(),
          timestamp: wo.actual_end_date,
          read: false,
          category: 'production',
          link: '/transactions/work-orders'
        });
      });
    } catch (completedWoError) {
      // work_orders table might not exist in this factory
      logger.info('work_orders table not found, skipping completed WO notifications');
    }

    // 6. Check recent defects
    const recentDefects = await req.factoryDb.query(
      `SELECT COUNT(*) as count, MAX(created_at) as latest
       FROM qc_defects 
       WHERE created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)`,
      { type: QueryTypes.SELECT }
    );

    if (recentDefects[0].count > 0) {
      notifications.push({
        id: `recent-defects-${Date.now()}`,
        type: 'warning',
        title: 'Defect Baru Terdeteksi',
        message: `${recentDefects[0].count} defect dilaporkan dalam 24 jam terakhir`,
        time: dayjs(recentDefects[0].latest).fromNow(),
        timestamp: recentDefects[0].latest,
        read: false,
        category: 'quality',
        link: '/qc/quality-control'
      });
    }

    // Factory 2 specific: Check pending sales orders
    const pendingSOs = await req.factoryDb.query(
      `SELECT COUNT(*) as count 
       FROM sales_orders 
       WHERE status = 'pending'`,
      { type: QueryTypes.SELECT }
    );

    if (pendingSOs[0].count > 0) {
      notifications.push({
        id: `pending-so-${Date.now()}`,
        type: 'info',
        title: 'Sales Order Baru',
        message: `${pendingSOs[0].count} sales order menunggu diproses`,
        time: dayjs().fromNow(),
        timestamp: new Date(),
        read: false,
        category: 'sales',
        link: '/transactions/sales-orders'
      });
    }

    // Check inter-factory transfer requests from F2 to F1
    const pendingTransfers = await req.factoryDb.query(
      `SELECT COUNT(*) as count 
       FROM inter_factory_transfers 
       WHERE status = 'pending' 
       AND from_factory_id = 2`,
      { type: QueryTypes.SELECT }
    );

    if (pendingTransfers[0].count > 0) {
      notifications.push({
        id: `pending-transfers-${Date.now()}`,
        type: 'warning',
        title: 'Request Barang dari Factory 2',
        message: `${pendingTransfers[0].count} request barang menunggu approval dari Factory 1`,
        time: dayjs().fromNow(),
        timestamp: new Date(),
        read: false,
        category: 'transfer',
        link: '/sync/inter-factory-transfers'
      });
    }

    // Sort by timestamp (newest first)
    notifications.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    // Apply limit
    const limitedNotifications = notifications.slice(0, parseInt(limit));

    res.json({
      success: true,
      data: {
        notifications: limitedNotifications,
        unread_count: limitedNotifications.filter(n => !n.read).length,
        total: limitedNotifications.length
      }
    });

  } catch (error) {
    logger.error('Error getting notifications:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * PUT /api/notifications/:id/read
 * Mark notification as read (client-side only for now)
 */
const markAsRead = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Since we're generating notifications on-the-fly,
    // we'll just return success and let the client handle the read state
    res.json({
      success: true,
      message: 'Notification marked as read'
    });
  } catch (error) {
    logger.error('Error marking notification as read:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = {
  getNotifications,
  markAsRead
};
