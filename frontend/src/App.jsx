import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { App as AntdApp, ConfigProvider } from 'antd';
import { useAuth } from './hooks/useAuth';
import { ThemeProvider } from './context/ThemeContext';
import { FactoryProvider } from './context/FactoryContext';
import PrivateRoute from './components/common/PrivateRoute';
import ErrorBoundary from './components/common/ErrorBoundary';
import Layout from './components/layout/Layout';
import Loading from './components/common/Loading';

// Lazy load pages for better performance
const Login = lazy(() => import('./pages/auth/Login'));
const AdminFactorySelector = lazy(() => import('./pages/dashboard/AdminFactorySelector'));
const Dashboard = lazy(() => import('./pages/dashboard/Dashboard'));
const Materials = lazy(() => import('./pages/inventory/Materials'));
const Products = lazy(() => import('./pages/inventory/Products'));
const StockLogs = lazy(() => import('./pages/inventory/StockLogs'));
const SemiFinishedGoods = lazy(() => import('./pages/inventory/SemiFinishedGoods'));
const BOM = lazy(() => import('./pages/management/BOM'));
const Customers = lazy(() => import('./pages/management/Customer'));
const Suppliers = lazy(() => import('./pages/management/Suppliers'));
const PurchaseOrders = lazy(() => import('./pages/transaction/PurchaseOrders'));
const SalesOrders = lazy(() => import('./pages/transaction/SalesOrders'));
const WorkOrders = lazy(() => import('./pages/transaction/WorkOrder'));
const AssemblyOrders = lazy(() => import('./pages/transaction/AssemblyOrders'));
const AdminManagement = lazy(() => import('./pages/admin/AdminManagement'));
const QCInspections = lazy(() => import('./pages/qc/QCInspections'));
const QCStandards = lazy(() => import('./pages/qc/QCStandards'));
const QCDefects = lazy(() => import('./pages/qc/QCDefects'));
const QCDashboard = lazy(() => import('./pages/qc/QCDashboard'));
const QualityControlDashboard = lazy(() => import('./pages/qc/QualityControlDashboard'));
const QCSemiFinished = lazy(() => import('./pages/qc/QCSemiFinished'));
const DefectReturns = lazy(() => import('./pages/qc/DefectReturns'));
const InterFactoryTransfers = lazy(() => import('./pages/interFactory/InterFactoryTransfers'));
const ReturnsManagement = lazy(() => import('./pages/returns/ReturnsManagement'));
const VideoTutorials = lazy(() => import('./pages/help/VideoTutorials'));
// const InterFactoryInventory = lazy(() => import('./pages/interFactory/InterFactoryInventory')); // Not needed
// AssemblyOrders moved to transaction folder
const DatabaseBackup = lazy(() => import('./components/DatabaseBackup'));
const NotFound = lazy(() => import('./pages/NotFound'));

function App() {
  console.log('=== APP COMPONENT RENDERING ===');
  const { isAuthenticated, loading } = useAuth();
  
  console.log('Auth State:', { isAuthenticated, loading });

  // Show loading screen while checking authentication
  if (loading) {
    console.log('Auth check in progress, showing loading screen...');
    return <Loading fullScreen />;
  }

  console.log('App ready, rendering routes...');
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <FactoryProvider>
          <ConfigProvider
          theme={{
            token: {
              controlHeight: 48,        // Larger touch targets for mobile
              borderRadius: 8,          // Rounded corners
              fontSize: 14,             // Mobile-friendly text size
              fontSizeHeading1: 24,
              fontSizeHeading2: 20,
              fontSizeHeading3: 18,
              fontSizeHeading4: 16,
            }
          }}
        >
          <AntdApp>
            <div className="App">
              <Suspense fallback={<Loading fullScreen />}>
            <Routes>
              {/* Public Route - Login */}
              <Route
                path="/login"
                element={
                  !isAuthenticated ? (
                    <Login />
                  ) : (
                    <Navigate to="/dashboard" replace />
                  )
                }
              />

              {/* Admin Factory Selector - Full Screen without Layout */}
              <Route
                path="/factory-selector"
                element={
                  <PrivateRoute>
                    <AdminFactorySelector />
                  </PrivateRoute>
                }
              />

              {/* Protected Routes */}
              <Route
                path="/"
                element={
                  <PrivateRoute>
                    <Layout />
                  </PrivateRoute>
                }
              >
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="dashboard" element={<Dashboard />} />

              {/* Inventory Management */}
              <Route path="inventory">
                <Route path="materials" element={<Materials />} />
                <Route path="products" element={<Products />} />
                <Route path="semi-finished-goods" element={<SemiFinishedGoods />} />
                <Route path="stock-logs" element={<StockLogs />} />
              </Route>

              {/* Business Management */}
              <Route path="management">
                <Route path="bom" element={<BOM />} />
                <Route path="customers" element={<Customers />} />
                <Route path="suppliers" element={<Suppliers />} />
              </Route>

              {/* Transactions */}
              <Route path="transactions">
                <Route path="purchase-orders" element={<PurchaseOrders />} />
                <Route path="sales-orders" element={<SalesOrders />} />
                <Route path="work-orders" element={<WorkOrders />} />
                <Route path="assembly-orders" element={<AssemblyOrders />} />
              </Route>

              {/* Quality Control - Consolidated Dashboard */}
              <Route path="qc/quality-control" element={<QualityControlDashboard />} />

              {/* Defect Returns to F1 (Factory 2 Only) */}
              <Route path="qc/defect-returns" element={<DefectReturns />} />

              {/* Quality Control - Material */}
              <Route path="qc/material">
                <Route path="inspections" element={<QCInspections itemType="material" />} />
                <Route path="standards" element={<QCStandards itemType="material" />} />
                <Route path="defects" element={<QCDefects itemType="material" />} />
                <Route path="dashboard" element={<QCDashboard itemType="material" />} />
              </Route>

              {/* Quality Control - Product */}
              <Route path="qc/product">
                <Route path="inspections" element={<QCInspections itemType="product" productType="finished" />} />
                <Route path="standards" element={<QCStandards itemType="product" productType="finished" />} />
                <Route path="defects" element={<QCDefects itemType="product" productType="finished" />} />
                <Route path="dashboard" element={<QCDashboard itemType="product" productType="finished" />} />
              </Route>

              {/* Quality Control - Semi-Finished Goods */}
              <Route path="qc/semi-finished">
                <Route path="inspections" element={<QCSemiFinished />} />
                <Route path="standards" element={<QCStandards itemType="semi_finished" />} />
                <Route path="defects" element={<QCDefects itemType="semi_finished" />} />
                <Route path="dashboard" element={<QCDashboard itemType="semi_finished" />} />
              </Route>

              {/* Quality Control - Legacy routes (redirect or keep for backward compatibility) */}
              <Route path="qc">
                <Route path="inspections" element={<QCInspections />} />
                <Route path="standards" element={<QCStandards />} />
                <Route path="defects" element={<QCDefects />} />
                <Route path="dashboard" element={<QCDashboard />} />
              </Route>

              {/* Inter-Factory Transfers */}
              <Route path="inter-factory-transfers" element={<InterFactoryTransfers />} />
              
              {/* Returns Management - Combined Returns from F2 and Return to Supplier */}
              <Route path="returns-management" element={<ReturnsManagement />} />
              
              {/* Inter-Factory Inventory - Not needed, use transfers instead */}
              {/* <Route path="inter-factory-inventory" element={<InterFactoryInventory />} /> */}
              
              {/* Assembly Orders (Upper + Bottom = Sandal) */}
              <Route path="assembly-orders" element={<AssemblyOrders />} />

              {/* Database Backup (Admin Only) */}
              <Route path="backup" element={<DatabaseBackup />} />

              {/* Admin Management - Users, Roles, Permissions (Admin Only) */}
              <Route path="admin" element={<AdminManagement />} />

              {/* Video Tutorials */}
              <Route path="video-tutorials" element={<VideoTutorials />} />

              {/* 404 within app layout */}
              <Route path="*" element={<NotFound />} />
            </Route>

            {/* 404 outside app layout */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
        </div>
      </AntdApp>
        </ConfigProvider>
      </FactoryProvider>
    </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;