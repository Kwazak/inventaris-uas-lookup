// No longer need Sequelize
// const { QCInspection } = require('../../models');
// const { Op } = require('sequelize');

/**
 * Generate nomor inspeksi QC otomatis
 * Format: QC-YYYYMMDD-XXXX
 */
const generateInspectionNumber = async () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const prefix = `QC-${year}${month}${day}`;

  // Generate random sequence for now (better than sequential for multi-user)
  const sequence = Math.floor(Math.random() * 9999) + 1;

  return `${prefix}-${String(sequence).padStart(4, '0')}`;
};

/**
 * Kalkulasi status inspeksi berdasarkan hasil item
 */
const calculateInspectionStatus = (items) => {
  if (!items || items.length === 0) return 'pending';
  
  const passCount = items.filter(item => item.result === 'pass').length;
  const failCount = items.filter(item => item.result === 'fail').length;

  if (failCount === 0) return 'passed';
  if (passCount === 0) return 'failed';
  return 'partial';
};

/**
 * Generate nomor defect otomatis
 * Format: DEF-YYYYMMDD-XXXX
 */
const generateDefectCode = async () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const prefix = `DEF-${year}${month}${day}`;

  // Generate random sequence for now (better than sequential for multi-user)
  const sequence = Math.floor(Math.random() * 9999) + 1;

  return `${prefix}-${String(sequence).padStart(4, '0')}`;
};

module.exports = {
  generateInspectionNumber,
  calculateInspectionStatus,
  generateDefectCode
};
