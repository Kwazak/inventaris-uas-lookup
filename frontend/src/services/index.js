/**
 * API Service Layer
 * Organized API calls for all resources
 */

import api from './api';
import qcServiceModule from './qcService';
import assemblyOrderServiceModule from './assemblyOrderService';

// ============================================================================
// Auth Services
// ============================================================================
export const authService = {
  login: (credentials) => api.post('/auth/login', credentials),
  logout: () => api.post('/auth/logout'),
  register: (userData) => api.post('/auth/register', userData),
  getCurrentUser: () => api.get('/auth/me'),
  updateProfile: (userData) => api.put('/auth/profile', userData),
  changePassword: (passwordData) => api.put('/auth/password', passwordData),
};

// ============================================================================
// User Services (Admin)
// ============================================================================
export const userService = {
  getAll: (params) => api.get('/users', { params }),
  getUsers: (params) => api.get('/users', { params }), // Alias for backward compatibility
  getById: (id) => api.get(`/users/${id}`),
  create: (data) => api.post('/users', data),
  createUser: (data) => api.post('/users', data), // Alias for backward compatibility
  update: (id, data) => api.put(`/users/${id}`, data),
  updateUser: (id, data) => api.put(`/users/${id}`, data), // Alias for backward compatibility
  delete: (id) => api.delete(`/users/${id}`),
  deleteUser: (id) => api.delete(`/users/${id}`), // Alias for backward compatibility
  activate: (id) => api.patch(`/users/${id}/activate`),
  deactivate: (id) => api.patch(`/users/${id}/deactivate`),
  resetPassword: (id, password) => api.put(`/users/${id}/reset-password`, { password }),
  getUserStats: () => api.get('/users/stats'),
};

// ============================================================================
// Material Services
// ============================================================================
export const materialService = {
  getAll: (params) => api.get('/materials', { params }),
  getMaterials: (params) => api.get('/materials', { params }), // Alias for backward compatibility
  getById: (id) => api.get(`/materials/${id}`),
  create: (data) => api.post('/materials', data),
  update: (id, data) => api.put(`/materials/${id}`, data),
  delete: (id) => api.delete(`/materials/${id}`),
  getLowStock: () => api.get('/materials/low-stock'),
  getLowStockMaterials: (params) => api.get('/materials/low-stock', { params }), // Alias with params support
};

// ============================================================================
// Product Services
// ============================================================================
export const productService = {
  getAll: (params) => api.get('/products', { params }),
  getProducts: (params) => api.get('/products', { params }), // Alias for backward compatibility
  getById: (id) => api.get(`/products/${id}`),
  create: (data) => api.post('/products', data),
  update: (id, data) => api.put(`/products/${id}`, data),
  delete: (id) => api.delete(`/products/${id}`),
  getLowStock: () => api.get('/products/low-stock'),
  getLowStockProducts: (params) => api.get('/products/low-stock', { params }), // Alias with params support
};

// ============================================================================
// Supplier Services
// ============================================================================
export const supplierService = {
  getAll: (params) => api.get('/suppliers', { params }),
  getSuppliers: (params) => api.get('/suppliers', { params }), // Alias for backward compatibility
  getById: (id) => api.get(`/suppliers/${id}`),
  create: (data) => api.post('/suppliers', data),
  update: (id, data) => api.put(`/suppliers/${id}`, data),
  delete: (id) => api.delete(`/suppliers/${id}`),
  getActive: () => api.get('/suppliers/active'),
  // Supplier Materials
  getMaterials: (supplierId) => api.get(`/suppliers/${supplierId}/materials`),
  // Backward-compatible alias used by POForm: getSupplierMaterials(supplierId)
  getSupplierMaterials: (supplierId) => api.get(`/suppliers/${supplierId}/materials`),
  addMaterials: (supplierId, data) => api.post(`/suppliers/${supplierId}/materials`, data),
  updateMaterial: (supplierId, materialId, data) => api.put(`/suppliers/${supplierId}/materials/${materialId}`, data),
  removeMaterial: (supplierId, materialId) => api.delete(`/suppliers/${supplierId}/materials/${materialId}`),
};

// ============================================================================
// Customer Services
// ============================================================================
export const customerService = {
  getAll: (params) => api.get('/customers', { params }),
  getCustomers: (params) => api.get('/customers', { params }), // Alias for backward compatibility
  getById: (id) => api.get(`/customers/${id}`),
  getCustomerById: (id) => api.get(`/customers/${id}`), // Alias
  create: (data) => api.post('/customers', data),
  createCustomer: (data) => api.post('/customers', data), // Alias
  update: (id, data) => api.put(`/customers/${id}`, data),
  updateCustomer: (id, data) => api.put(`/customers/${id}`, data), // Alias
  delete: (id) => api.delete(`/customers/${id}`),
  deleteCustomer: (id) => api.delete(`/customers/${id}`), // Alias
  getActive: () => api.get('/customers/active'),
  exportCustomers: (params) => api.get('/customers/export', { params, responseType: 'blob' }),
};

// ============================================================================
// BOM Services
// ============================================================================
export const bomService = {
  getAll: (params) => api.get('/bom', { params }),
  getBOMs: (params) => api.get('/bom', { params }), // Alias for backward compatibility
  getByProductId: (productId) => api.get(`/bom/product/${productId}`),
  create: (data) => api.post('/bom', data),
  createBOM: (data) => api.post('/bom', data), // Alias
  update: (id, data) => api.put(`/bom/${id}`, data),
  updateBOM: (id, data) => api.put(`/bom/${id}`, data), // Alias
  delete: (id) => api.delete(`/bom/${id}`),
  deleteBOM: (id) => api.delete(`/bom/${id}`), // Alias
  calculateRequirements: (productId, quantity) =>
    api.get(`/bom/calculate/${productId}`, { params: { quantity } }),
};

// ============================================================================
// Purchase Order Services
// ============================================================================
export const purchaseOrderService = {
  getAll: (params) => api.get('/purchase-orders', { params }),
  getPurchaseOrders: (params) => api.get('/purchase-orders', { params }), // Alias for backward compatibility
  getById: (id) => api.get(`/purchase-orders/${id}`),
  create: (data) => api.post('/purchase-orders', data),
  update: (id, data) => api.put(`/purchase-orders/${id}`, data),
  delete: (id) => api.delete(`/purchase-orders/${id}`),
  updateStatus: (id, status) => api.patch(`/purchase-orders/${id}/status`, { status }),
  approve: (id) => api.post(`/purchase-orders/${id}/approve`),
  cancel: (id) => api.post(`/purchase-orders/${id}/cancel`),
  receive: (id, receiveData) => api.post(`/purchase-orders/${id}/receive`, receiveData),
};

// ============================================================================
// Sales Order Services
// ============================================================================
export const salesOrderService = {
  getAll: (params) => api.get('/sales-orders', { params }),
  getSalesOrders: (params) => api.get('/sales-orders', { params }), // Alias for backward compatibility
  getById: (id) => api.get(`/sales-orders/${id}`),
  getSalesOrderById: (id) => api.get(`/sales-orders/${id}`), // Alias
  create: (data) => api.post('/sales-orders', data),
  createSalesOrder: (data) => api.post('/sales-orders', data), // Alias
  update: (id, data) => api.put(`/sales-orders/${id}`, data),
  updateSalesOrder: (id, data) => api.put(`/sales-orders/${id}`, data), // Alias
  delete: (id) => api.delete(`/sales-orders/${id}`),
  deleteSalesOrder: (id) => api.delete(`/sales-orders/${id}`), // Alias
  updateStatus: (id, status) => api.patch(`/sales-orders/${id}/status`, { status }),
  confirmSalesOrder: (id) => api.patch(`/sales-orders/${id}/status`, { status: 'confirmed' }),
  shipSalesOrder: (id) => api.patch(`/sales-orders/${id}/status`, { status: 'shipped' }),
  completeSalesOrder: (id) => api.patch(`/sales-orders/${id}/status`, { status: 'completed' }),
  cancelSalesOrder: (id) => api.patch(`/sales-orders/${id}/status`, { status: 'cancelled' }),
  ship: (id, shipmentData) => api.post(`/sales-orders/${id}/ship`, shipmentData),
};

// ============================================================================
// Work Order Services
// ============================================================================
export const workOrderService = {
  getAll: (params) => api.get('/work-orders', { params }),
  getWorkOrders: (params) => api.get('/work-orders', { params }), // Alias for backward compatibility
  getById: (id) => api.get(`/work-orders/${id}`),
  create: (data) => api.post('/work-orders', data),
  update: (id, data) => api.put(`/work-orders/${id}`, data),
  delete: (id) => api.delete(`/work-orders/${id}`),
  
  // Status management - Use dedicated endpoints, not PATCH /status
  startWorkOrder: (id) => api.post(`/work-orders/${id}/start`),
  complete: (id, data) => api.post(`/work-orders/${id}/complete`, data),
  cancelWorkOrder: (id) => api.post(`/work-orders/${id}/cancel`),
  
  // BOM requirements
  getWorkOrderBOMRequirements: (id) => api.get(`/work-orders/${id}/bom-requirements`),
  
  // Backward compatibility (redirect to new methods)
  updateStatus: (id, status) => {
    if (status === 'in_progress') return api.post(`/work-orders/${id}/start`);
    if (status === 'cancelled') return api.post(`/work-orders/${id}/cancel`);
    throw new Error(`Invalid status update: ${status}. Use startWorkOrder, complete, or cancelWorkOrder methods.`);
  },
};

// ============================================================================
// Stock Services
// ============================================================================
export const stockService = {
  getLogs: (params) => api.get('/stock/logs', { params }),
  getStockLogs: (params) => api.get('/stock/logs', { params }), // Alias for backward compatibility
  getMovements: (itemType, itemId) => api.get(`/stock/movements/${itemType}/${itemId}`),
  adjustStock: (data) => api.post('/stock/adjust', data),
  transferStock: (data) => api.post('/stock/transfer', data),
  getStockReport: (params) => api.get('/stock/report', { params }),
  // Add getStockSummary - some pages expect this method
  getStockSummary: () => api.get('/dashboard/stats?_=' + Date.now()), // Cache busting
};

// ============================================================================
// Dashboard Services
// ============================================================================
export const dashboardService = {
  getOverview: () => api.get('/dashboard/overview?_=' + Date.now()),
  getStats: () => api.get('/dashboard/stats?_=' + Date.now()),
  getRecentActivities: () => api.get('/dashboard/activities?_=' + Date.now()),
  getLowStockAlerts: () => api.get('/dashboard/low-stock?_=' + Date.now()),
  getProductionStatus: () => api.get('/dashboard/production?_=' + Date.now()),
};

// ============================================================================
// QC Services
// ============================================================================
export const qcService = qcServiceModule;

// ============================================================================
// Assembly Order Services
// ============================================================================
export const assemblyOrderService = assemblyOrderServiceModule;
