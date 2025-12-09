import api from './api';

const BASE_URL = '/products';

export const productService = {
  // Get all products
  async getAll(params = {}) {
    try {
      const response = await api.get(BASE_URL, { params });
      // Axios interceptor already unwraps response.data
      // So response = {success: true, data: [...], meta: {}}
      return response;  // Return the whole object, not response.data
    } catch (error) {
      console.error('Error fetching products:', error);
      throw error;
    }
  },

  // Get product by ID
  async getById(id) {
    try {
      const response = await api.get(`${BASE_URL}/${id}`);
      return response;  // Return the whole object
    } catch (error) {
      console.error('Error fetching product:', error);
      throw error;
    }
  },

  // Create product
  async create(productData) {
    try {
      const response = await api.post(BASE_URL, productData);
      return response;  // Return the whole object
    } catch (error) {
      console.error('Error creating product:', error);
      throw error;
    }
  },

  // Update product
  async update(id, productData) {
    try {
      const response = await api.put(`${BASE_URL}/${id}`, productData);
      return response;  // Return the whole object
    } catch (error) {
      console.error('Error updating product:', error);
      throw error;
    }
  },

  // Delete product
  async delete(id) {
    try {
      const response = await api.delete(`${BASE_URL}/${id}`);
      return response.data;
    } catch (error) {
      console.error('Error deleting product:', error);
      throw error;
    }
  },

  // Get low stock products
  async getLowStock() {
    try {
      const response = await api.get(`${BASE_URL}/low-stock`);
      return response.data;
    } catch (error) {
      console.error('Error fetching low stock products:', error);
      throw error;
    }
  }
};

export default productService;
