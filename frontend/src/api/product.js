import api from '../services/api';

export const productService = {
  // Get all products
  getProducts: (params) => api.get('/products', { params }),
  
  // Get product by ID
  getProductById: (id) => api.get(`/products/${id}`),
  
  // Create product
  createProduct: (data) => api.post('/products', data),
  
  // Update product
  updateProduct: (id, data) => {
    console.log('🔵 productService.updateProduct called');
    console.log('📍 Product ID:', id);
    console.log('📦 Data payload:', JSON.stringify(data, null, 2));
    console.log('📋 Data keys:', Object.keys(data));
    console.log('🔍 Has stock field?', 'stock' in data);
    return api.put(`/products/${id}`, data);
  },
  
  // Delete product
  deleteProduct: (id) => api.delete(`/products/${id}`),
  
  // Get low stock products
  getLowStockProducts: () => api.get('/products/low-stock'),
  
  // Export products
  exportProducts: (params) => api.get('/products/export', { 
    params,
    responseType: 'blob'
  })
};