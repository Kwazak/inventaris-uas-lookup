import api from './api';

/**
 * QC Standards API Service
 */

// Get all QC standards with pagination and filters
export const getAllStandards = async (params = {}) => {
  const response = await api.get('/qc/standards', { params });
  return response.data;
};

// Get QC standard by ID
export const getStandardById = async (id) => {
  const response = await api.get(`/qc/standards/${id}`);
  return response.data;
};

// Get standards for specific item
export const getStandardsByItem = async (itemType, itemId) => {
  const response = await api.get(`/qc/standards/${itemType}/${itemId}`);
  return response.data;
};

// Create new QC standard
export const createStandard = async (standardData) => {
  const response = await api.post('/qc/standards', standardData);
  return response.data;
};

// Update QC standard
export const updateStandard = async (id, standardData) => {
  const response = await api.put(`/qc/standards/${id}`, standardData);
  return response.data;
};

// Delete QC standard
export const deleteStandard = async (id) => {
  const response = await api.delete(`/qc/standards/${id}`);
  return response.data;
};

/**
 * QC Inspections API Service
 */

// Get all QC inspections with pagination and filters
export const getAllInspections = async (params = {}) => {
  const response = await api.get('/qc/inspections', { params });
  return response.data;
};

// Get QC inspection by ID
export const getInspectionById = async (id) => {
  const response = await api.get(`/qc/inspections/${id}`);
  return response.data;
};

// Create new QC inspection
export const createInspection = async (inspectionData) => {
  const response = await api.post('/qc/inspections', inspectionData);
  return response.data;
};

// Update QC inspection
export const updateInspection = async (id, inspectionData) => {
  const response = await api.put(`/qc/inspections/${id}`, inspectionData);
  return response.data;
};

// Delete QC inspection
export const deleteInspection = async (id) => {
  const response = await api.delete(`/qc/inspections/${id}`);
  return response.data;
};

// Approve or reject QC inspection
export const approveInspection = async (id, approvalData) => {
  const response = await api.patch(`/qc/inspections/${id}/approve`, approvalData);
  return response.data;
};

/**
 * QC Statistics API Service
 */

// Get QC statistics
export const getStatistics = async (params = {}) => {
  const response = await api.get('/qc/statistics', { params });
  return response.data;
};

/**
 * Helper functions for QC operations
 */

// Generate standard code
export const generateStandardCode = (itemType, itemCode, parameterName) => {
  const prefix = itemType === 'material' ? 'QCS-M' : 'QCS-P';
  const cleanParam = parameterName
    .toUpperCase()
    .replace(/\s+/g, '-')
    .substring(0, 10);
  return `${prefix}-${itemCode}-${cleanParam}`;
};

// Calculate pass rate
export const calculatePassRate = (quantityPassed, quantityInspected) => {
  if (quantityInspected === 0) return 0;
  return ((quantityPassed / quantityInspected) * 100).toFixed(2);
};

// Get status color
export const getStatusColor = (status) => {
  const colors = {
    pending: 'warning',
    passed: 'success',
    failed: 'error',
    partial: 'info'
  };
  return colors[status] || 'default';
};

// Get approval status color
export const getApprovalStatusColor = (approvalStatus) => {
  const colors = {
    pending: 'warning',
    approved: 'success',
    rejected: 'error'
  };
  return colors[approvalStatus] || 'default';
};

// Get defect category color
export const getDefectCategoryColor = (category) => {
  const colors = {
    critical: 'error',
    major: 'warning',
    minor: 'info'
  };
  return colors[category] || 'default';
};

// Format inspection number for display
export const formatInspectionNumber = (inspectionNumber) => {
  return inspectionNumber || 'N/A';
};

// Get reference type label
export const getReferenceTypeLabel = (referenceType) => {
  const labels = {
    work_order: 'Work Order',
    purchase_order: 'Purchase Order',
    stock: 'Stock',
    other: 'Other'
  };
  return labels[referenceType] || referenceType;
};

// Validate inspection data before submit
export const validateInspectionData = (data) => {
  const errors = {};

  if (!data.reference_type) {
    errors.reference_type = 'Tipe referensi harus dipilih';
  }

  if (!data.item_type) {
    errors.item_type = 'Tipe item harus dipilih';
  }

  if (!data.item_id) {
    errors.item_id = 'Item harus dipilih';
  }

  if (!data.quantity_inspected || data.quantity_inspected <= 0) {
    errors.quantity_inspected = 'Jumlah yang diinspeksi harus lebih dari 0';
  }

  if (!data.items || data.items.length === 0) {
    errors.items = 'Minimal harus ada 1 parameter yang diperiksa';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors
  };
};

// Validate standard data before submit
export const validateStandardData = (data) => {
  const errors = {};

  if (!data.standard_code) {
    errors.standard_code = 'Kode standar harus diisi';
  }

  if (!data.item_type) {
    errors.item_type = 'Tipe item harus dipilih';
  }

  if (!data.item_id) {
    errors.item_id = 'Item harus dipilih';
  }

  if (!data.parameter_name) {
    errors.parameter_name = 'Nama parameter harus diisi';
  }

  // Validate numeric values if provided
  if (data.min_value !== null && data.max_value !== null) {
    if (parseFloat(data.min_value) >= parseFloat(data.max_value)) {
      errors.max_value = 'Nilai maksimum harus lebih besar dari nilai minimum';
    }
  }

  if (data.target_value !== null && data.min_value !== null && data.max_value !== null) {
    const target = parseFloat(data.target_value);
    const min = parseFloat(data.min_value);
    const max = parseFloat(data.max_value);
    
    if (target < min || target > max) {
      errors.target_value = 'Nilai target harus berada di antara nilai minimum dan maksimum';
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors
  };
};

// Export all functions as default
const qcService = {
  // Standards
  getAllStandards,
  getStandardById,
  getStandardsByItem,
  createStandard,
  updateStandard,
  deleteStandard,
  
  // Inspections
  getAllInspections,
  getInspectionById,
  createInspection,
  updateInspection,
  deleteInspection,
  approveInspection,
  
  // Statistics
  getStatistics,
  
  // Helpers
  generateStandardCode,
  calculatePassRate,
  getStatusColor,
  getApprovalStatusColor,
  getDefectCategoryColor,
  formatInspectionNumber,
  getReferenceTypeLabel,
  validateInspectionData,
  validateStandardData
};

export default qcService;
