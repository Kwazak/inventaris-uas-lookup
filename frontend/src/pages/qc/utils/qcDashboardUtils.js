import React from 'react';
import { Tag } from 'antd';
import {
  Inbox,
  Build,
  Store
} from '@mui/icons-material';

/**
 * Get QC Type tag component
 * @param {Object} inspection - Inspection object
 * @returns {React.Element} - Tag component
 */
export const getQCTypeTag = (inspection) => {
  if (inspection.inspection_type === 'incoming' || inspection.item_type === 'material') {
    return <Tag color="blue" icon={<Inbox />}>IQC</Tag>;
  } else if (inspection.inspection_type === 'in_process' || inspection.item_type === 'semi_finished') {
    return <Tag color="orange" icon={<Build />}>IPQC</Tag>;
  } else {
    return <Tag color="green" icon={<Store />}>FQC</Tag>;
  }
};

/**
 * Get item type text
 * @param {string} itemType - Item type code
 * @returns {string} - Human readable text
 */
export const getItemTypeText = (itemType) => {
  const types = {
    material: 'Raw Material',
    semi_finished: 'Semi-Finished',
    product: 'Finished Product'
  };
  return types[itemType] || itemType;
};

/**
 * Get status tag
 * @param {string} status - Status value
 * @returns {React.Element} - Tag component
 */
export const getStatusTag = (status) => {
  const statusConfig = {
    pending: { color: 'warning', text: 'Pending' },
    in_progress: { color: 'processing', text: 'In Progress' },
    completed: { color: 'success', text: 'Completed' },
    failed: { color: 'error', text: 'Failed' },
    open: { color: 'blue', text: 'Open' },
    resolved: { color: 'green', text: 'Resolved' },
    closed: { color: 'default', text: 'Closed' }
  };
  
  const config = statusConfig[status] || { color: 'default', text: status };
  return <Tag color={config.color}>{config.text}</Tag>;
};

/**
 * Get approval status tag
 * @param {string} status - Approval status value
 * @returns {React.Element} - Tag component
 */
export const getApprovalTag = (status) => {
  const statusConfig = {
    approved: { color: 'success', text: 'Approved' },
    rejected: { color: 'error', text: 'Rejected' },
    pending: { color: 'warning', text: 'Pending' }
  };
  
  const config = statusConfig[status] || { color: 'default', text: status };
  return <Tag color={config.color}>{config.text}</Tag>;
};

/**
 * Get severity tag
 * @param {string} severity - Severity value
 * @returns {React.Element} - Tag component
 */
export const getSeverityTag = (severity) => {
  const severityConfig = {
    critical: { color: 'red', text: 'Critical' },
    major: { color: 'orange', text: 'Major' },
    minor: { color: 'yellow', text: 'Minor' },
    cosmetic: { color: 'blue', text: 'Cosmetic' }
  };
  
  const config = severityConfig[severity] || { color: 'default', text: severity };
  return <Tag color={config.color}>{config.text}</Tag>;
};

/**
 * Calculate pass rate
 * @param {number} passed - Number of passed inspections
 * @param {number} total - Total number of inspections
 * @returns {string} - Pass rate as percentage string
 */
export const calculatePassRate = (passed, total) => {
  if (total === 0) return '0';
  return ((passed / total) * 100).toFixed(1);
};

/**
 * Get activity description
 * @param {Object} activity - Activity object
 * @returns {string} - Description text
 */
export const getActivityDescription = (activity) => {
  const type = activity.inspection_type || activity.item_type;
  const typeMap = {
    incoming: 'IQC',
    in_process: 'IPQC',
    final: 'FQC',
    material: 'Material',
    semi_finished: 'Semi-Finished',
    product: 'Product'
  };
  
  const typeText = typeMap[type] || type;
  const status = activity.status === 'completed' 
    ? (activity.approval_status === 'approved' ? 'passed' : 'failed')
    : activity.status;
    
  return `${typeText} inspection ${activity.inspection_number || '#'} - ${status}`;
};

export default {
  getQCTypeTag,
  getItemTypeText,
  getStatusTag,
  getApprovalTag,
  getSeverityTag,
  calculatePassRate,
  getActivityDescription
};
