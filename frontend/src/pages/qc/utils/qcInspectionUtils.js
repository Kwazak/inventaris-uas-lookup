/**
 * Utility functions for QC Inspections
 */

/**
 * Parse quantity - remove unnecessary decimals (15000.0000 -> 15000)
 */
export const parseQuantity = (val) => {
  if (!val && val !== 0) return 0;
  const num = parseFloat(val);
  return num % 1 === 0 ? parseInt(num) : num;
};

/**
 * Generate batch number with format: BATCH-YYYYMMDD-XXXX
 */
export const generateBatchNumber = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  
  return `BATCH-${year}${month}${day}-${random}`;
};

/**
 * Generate reference number based on reference type
 */
export const generateReferenceNumber = (referenceType) => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
  
  const prefixMap = {
    'work_order': 'WO',
    'purchase_order': 'PO',
    'production': 'PROD',
    'incoming': 'IN',
    'outgoing': 'OUT'
  };
  
  const prefix = prefixMap[referenceType] || 'REF';
  return `${prefix}-${year}${month}${day}-${random}`;
};

/**
 * Get defect category label based on item type
 */
export const getDefectCategoryLabel = (key, itemType) => {
  const materialLabels = {
    'physical': 'Cacat Fisik',
    'dimension': 'Cacat Dimensi',
    'packaging': 'Cacat Kemasan',
    'documentation': 'Dokumen',
    'other': 'Lainnya'
  };
  
  const productLabels = {
    'physical': 'Cacat Fisik',
    'assembly': 'Cacat Perakitan',
    'finishing': 'Cacat Finishing',
    'functional': 'Cacat Fungsional',
    'appearance': 'Cacat Tampilan',
    'other': 'Lainnya'
  };
  
  const labels = itemType === 'material' ? materialLabels : productLabels;
  return labels[key] || key;
};

/**
 * Get status color for QC inspection
 */
export const getStatusColor = (status) => {
  const colors = {
    'pending': 'orange',
    'completed': 'green',
    'rejected': 'red',
    'approved': 'green'
  };
  return colors[status] || 'default';
};

/**
 * Get approval status color
 */
export const getApprovalStatusColor = (status) => {
  const colors = {
    'pending': 'orange',
    'approved': 'green',
    'rejected': 'red'
  };
  return colors[status] || 'default';
};

/**
 * Get item type label in Indonesian
 */
export const getItemTypeLabel = (itemType) => {
  const labels = {
    'material': 'Bahan Baku',
    'product': 'Produk Jadi',
    'semi_finished': 'Semi-Finished'
  };
  return labels[itemType] || itemType;
};

/**
 * Format inspection data for export
 */
export const formatInspectionForExport = (insp) => ({
  inspection_number: insp.inspection_number || '-',
  inspection_date: insp.inspection_date,
  reference_type: insp.reference_type || '-',
  reference_number: insp.reference_number || '-',
  batch_number: insp.batch_number || '-',
  item_type: getItemTypeLabel(insp.item_type),
  item_name: insp.item_name || '-',
  item_sku: insp.item_sku || '-',
  quantity_inspected: insp.quantity_inspected || 0,
  quantity_passed: insp.quantity_passed || 0,
  quantity_failed: insp.quantity_failed || 0,
  unit: insp.item_unit || insp.unit || 'pcs',
  status: insp.status === 'pending' ? 'Pending' : 'Completed',
  approval_status: insp.approval_status === 'pending' ? 'Pending' : 
                   insp.approval_status === 'approved' ? 'Approved' : 'Rejected',
  inspector_name: insp.inspector?.full_name || insp.inspector?.name || '-',
  approver_name: insp.approver?.full_name || insp.approver?.name || '-',
  notes: insp.notes || '-'
});

/**
 * Export columns configuration
 */
export const exportColumns = [
  { key: 'inspection_number', header: 'Inspection No' },
  { key: 'inspection_date', header: 'Date' },
  { key: 'reference_type', header: 'Reference Type' },
  { key: 'reference_number', header: 'Reference No' },
  { key: 'batch_number', header: 'Batch No' },
  { key: 'item_type', header: 'Item Type' },
  { key: 'item_name', header: 'Item Name' },
  { key: 'item_sku', header: 'Item SKU' },
  { key: 'quantity_inspected', header: 'Qty Inspected' },
  { key: 'quantity_passed', header: 'Qty Passed' },
  { key: 'quantity_failed', header: 'Qty Failed' },
  { key: 'unit', header: 'Unit' },
  { key: 'status', header: 'Status' },
  { key: 'approval_status', header: 'Approval' },
  { key: 'inspector_name', header: 'Inspector' },
  { key: 'approver_name', header: 'Approver' },
  { key: 'notes', header: 'Notes' }
];

export default {
  parseQuantity,
  generateBatchNumber,
  generateReferenceNumber,
  getDefectCategoryLabel,
  getStatusColor,
  getApprovalStatusColor,
  getItemTypeLabel,
  formatInspectionForExport,
  exportColumns
};
