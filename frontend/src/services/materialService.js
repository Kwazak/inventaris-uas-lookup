import api from './api';

const BASE_URL = '/materials';

export const materialService = {
  // Get all materials
  async getAll(params = {}) {
    try {
      const response = await api.get(BASE_URL, { params });
      // Axios interceptor already unwraps response.data
      // So response = {success: true, data: [...], meta: {}}
      return response;  // Return the whole object, not response.data
    } catch (error) {
      console.error('Error fetching materials:', error);
      throw error;
    }
  },

  // Get material by ID
  async getById(id) {
    try {
      const response = await api.get(`${BASE_URL}/${id}`);
      return response;  // Return the whole object
    } catch (error) {
      console.error('Error fetching material:', error);
      throw error;
    }
  },

  // Create material
  async create(materialData) {
    try {
      const response = await api.post(BASE_URL, materialData);
      return response;  // Return the whole object
    } catch (error) {
      console.error('Error creating material:', error);
      throw error;
    }
  },

  // Update material
  async update(id, materialData) {
    try {
      const response = await api.put(`${BASE_URL}/${id}`, materialData);
      return response;  // Return the whole object
    } catch (error) {
      console.error('Error updating material:', error);
      throw error;
    }
  },

  // Delete material
  async delete(id) {
    try {
      const response = await api.delete(`${BASE_URL}/${id}`);
      return response.data;
    } catch (error) {
      console.error('Error deleting material:', error);
      throw error;
    }
  },

  // Get low stock materials
  async getLowStock() {
    try {
      const response = await api.get(`${BASE_URL}/low-stock`);
      return response.data;
    } catch (error) {
      console.error('Error fetching low stock materials:', error);
      throw error;
    }
  }
};

export default materialService;
