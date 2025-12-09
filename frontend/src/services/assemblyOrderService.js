import api from './api';

const assemblyOrderService = {
  // Get all assembly orders
  getAssemblyOrders: async (params = {}) => {
    const response = await api.get('/assembly-orders', { params });
    return response; // Interceptor already returns response.data
  },

  // Get assembly order by ID
  getAssemblyOrderById: async (id) => {
    const response = await api.get(`/assembly-orders/${id}`);
    return response; // Interceptor already returns response.data
  },

  // Create new assembly order
  createAssemblyOrder: async (data) => {
    const response = await api.post('/assembly-orders', data);
    return response; // Interceptor already returns response.data
  },

  // Start assembly (deduct materials)
  startAssembly: async (id) => {
    const response = await api.post(`/assembly-orders/${id}/start`);
    return response; // Interceptor already returns response.data
  },

  // Complete assembly (create finished product)
  completeAssembly: async (id, data = {}) => {
    const response = await api.post(`/assembly-orders/${id}/complete`, data);
    return response; // Interceptor already returns response.data
  },

  // Cancel assembly order
  cancelAssemblyOrder: async (id) => {
    const response = await api.post(`/assembly-orders/${id}/cancel`);
    return response; // Interceptor already returns response.data
  }
};

export default assemblyOrderService;
