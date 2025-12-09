const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');

console.log('📦 Creating Express app...');
const app = express();

console.log('🔧 Setting up middleware...');
// Middleware
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
  contentSecurityPolicy: {
    directives: {
      ...helmet.contentSecurityPolicy.getDefaultDirectives(),
      "img-src": ["'self'", "data:", "http://localhost:5002"],
    },
  },
}));
app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:3000' }));
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files for uploads
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

console.log('✅ Middleware setup complete');

// Inject database instances into all requests
const { injectDatabase } = require('./middleware/injectDatabase');
app.use(injectDatabase);

console.log('✅ Database injection middleware registered');

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    factory: 2,
    name: 'Factory 2 Backend - Retail Hub (Full Features)',
    timestamp: new Date().toISOString()
  });
});

console.log('✅ Health check route registered');

// API Routes - Manufacturing Only
const apiPrefix = process.env.API_PREFIX || '/api';

// Auth routes (shared)
const authRoutes = require('./routes/auth');
app.use(`${apiPrefix}/auth`, authRoutes);

// User management routes
const usersRoutes = require('./routes/users');
app.use(`${apiPrefix}/users`, usersRoutes);

// RBAC routes
const rbacRoutes = require('./routes/rbac');
app.use(`${apiPrefix}/rbac`, rbacRoutes);

// Dashboard routes
const dashboardRoutes = require('./routes/dashboard');
app.use(`${apiPrefix}/dashboard`, dashboardRoutes);

// Notification routes
const notificationRoutes = require('./routes/notifications');
app.use(`${apiPrefix}/notifications`, notificationRoutes);

// Manufacturing routes
const materialsRoutes = require('./routes/materials');
const productsRoutes = require('./routes/products');
const bomRoutes = require('./routes/bom');
const suppliersRoutes = require('./routes/suppliers');
const purchaseOrdersRoutes = require('./routes/purchaseOrders');
const workOrdersRoutes = require('./routes/workOrders');
const qcRoutes = require('./routes/qc');
const stockRoutes = require('./routes/stock');
const uploadRoutes = require('./routes/upload');

// Inter-factory and assembly routes
const interFactoryInventoryRoutes = require('./routes/interFactoryInventory');
const assemblyRoutes = require('./routes/assembly');

app.use(`${apiPrefix}/materials`, materialsRoutes);
app.use(`${apiPrefix}/products`, productsRoutes);
app.use(`${apiPrefix}/bom`, bomRoutes);
app.use(`${apiPrefix}/suppliers`, suppliersRoutes);
app.use(`${apiPrefix}/purchase-orders`, purchaseOrdersRoutes);
app.use(`${apiPrefix}/work-orders`, workOrdersRoutes);
app.use(`${apiPrefix}/qc`, qcRoutes);
app.use(`${apiPrefix}/stock`, stockRoutes);
app.use(`${apiPrefix}/upload`, uploadRoutes);

// Inter-factory inventory and assembly
app.use(`${apiPrefix}/inter-factory-inventory`, interFactoryInventoryRoutes); // Keep for backward compatibility
app.use(`${apiPrefix}/assembly-orders`, assemblyRoutes);

// Return to F1 routes
const returnToF1Routes = require('./routes/returnToF1');
app.use(`${apiPrefix}/return-to-f1`, returnToF1Routes);

// Return to Supplier routes
const returnToSupplierRoutes = require('./routes/returnToSupplier');
app.use(`${apiPrefix}/return-to-supplier`, returnToSupplierRoutes);

console.log('✅ All manufacturing routes registered');

// Sales routes (Factory 2 only)
const customersRoutes = require('./routes/customers');
const salesOrdersRoutes = require('./routes/salesOrders');
const posRoutes = require('./routes/pos');
app.use(`${apiPrefix}/customers`, customersRoutes);
app.use(`${apiPrefix}/sales-orders`, salesOrdersRoutes);
app.use(`${apiPrefix}/pos`, posRoutes);

// Inter-factory sync routes
const syncRoutes = require('./routes/sync');
app.use(`${apiPrefix}/sync`, syncRoutes);

// Inter-factory transfers routes (direct, not nested under /sync)
const interFactoryTransferController = require('./controllers/interFactoryTransferController');
const { authenticate } = require('./middleware/auth');

app.get(`${apiPrefix}/inter-factory-transfers`, authenticate, interFactoryTransferController.getTransfers);
app.post(`${apiPrefix}/inter-factory-transfers`, authenticate, interFactoryTransferController.createTransfer);
app.post(`${apiPrefix}/inter-factory-transfers/:id/approve`, authenticate, interFactoryTransferController.approveTransfer);
app.post(`${apiPrefix}/inter-factory-transfers/:id/ship`, authenticate, interFactoryTransferController.shipTransfer);
app.post(`${apiPrefix}/inter-factory-transfers/:id/receive`, authenticate, interFactoryTransferController.receiveTransfer);
app.delete(`${apiPrefix}/inter-factory-transfers/:id`, authenticate, interFactoryTransferController.cancelTransfer);

// Factory information route
const factoryRoutes = require('./routes/factory');
app.use(`${apiPrefix}/factory`, factoryRoutes);
app.use(`${apiPrefix}/factories`, factoryRoutes); // Also register with plural form

// Backup routes
const backupRoutes = require('./routes/backup');
app.use(`${apiPrefix}/backup`, backupRoutes);

// Traceability & MES routes
const batchRoutes = require('./routes/batches');
const interFactoryReturnRoutes = require('./routes/interFactoryReturns');
const receivingQcRoutes = require('./routes/receivingQc');
const assemblySessionRoutes = require('./routes/assemblySessions');
const analyticsRoutes = require('./routes/analytics');

app.use(`${apiPrefix}/batches`, batchRoutes);
app.use(`${apiPrefix}/inter-factory-returns`, interFactoryReturnRoutes);
app.use(`${apiPrefix}/receiving-qc`, receivingQcRoutes);
app.use(`${apiPrefix}/assembly-sessions`, assemblySessionRoutes);
app.use(`${apiPrefix}/analytics`, analyticsRoutes);

console.log('✅ Sales routes registered');
console.log('✅ Inter-factory sync routes registered');
console.log('✅ Factory information route registered');
console.log('✅ Backup routes registered');
console.log('✅ Traceability & MES routes registered');

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint not found',
    hint: 'Factory 2 supports both manufacturing and sales endpoints.'
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Error:', err);
  
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

module.exports = app;
