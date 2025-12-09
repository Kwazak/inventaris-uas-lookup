import { jsPDF } from 'jspdf';
// eslint-disable-next-line no-unused-vars
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

/**
 * Export data to CSV format
 * @param {Array} data - Array of objects to export
 * @param {string} filename - Name of the file (without extension)
 * @param {Array} columns - Optional: Array of column definitions {key, header}
 */
export const exportToCSV = (data, filename, columns = null) => {
  if (!data || data.length === 0) {
    console.warn('No data to export');
    return;
  }

  let headers;
  let keys;

  if (columns) {
    // Use provided columns
    headers = columns.map(col => col.header);
    keys = columns.map(col => col.key);
  } else {
    // Auto-detect from first object
    keys = Object.keys(data[0]);
    headers = keys;
  }

  // Create CSV content
  const csvContent = [
    headers.join(','), // Header row
    ...data.map(row => 
      keys.map(key => {
        let value = row[key];
        
        // Handle different data types
        if (value === null || value === undefined) {
          return '';
        }
        
        if (typeof value === 'object') {
          value = JSON.stringify(value);
        }
        
        // Escape quotes and wrap in quotes if contains comma
        value = String(value).replace(/"/g, '""');
        if (value.includes(',') || value.includes('\n') || value.includes('"')) {
          return `"${value}"`;
        }
        
        return value;
      }).join(',')
    )
  ].join('\n');

  // Create blob and download
  const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}_${new Date().toISOString().slice(0, 10)}.csv`);
  link.style.visibility = 'hidden';
  
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

/**
 * Export data to PDF format
 * @param {Array} data - Array of objects to export
 * @param {string} filename - Name of the file (without extension)
 * @param {string} title - Title for the PDF document
 * @param {Array} columns - Array of column definitions {key, header}
 * @param {Object} options - Additional options {orientation, pageSize}
 */
export const exportToPDF = (data, filename, title, columns, options = {}) => {
  if (!data || data.length === 0) {
    console.warn('No data to export');
    return;
  }

  const {
    orientation = 'landscape',
    pageSize = 'a4',
    fontSize = 8,
    headerColor = [41, 128, 185],
    showFooter = true
  } = options;

  // Create new PDF document
  const doc = new jsPDF({
    orientation,
    unit: 'mm',
    format: pageSize
  });

  // Add title
  doc.setFontSize(16);
  doc.setTextColor(40);
  doc.text(title, 14, 15);

  // Add export date
  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.text(`Export Date: ${new Date().toLocaleString()}`, 14, 22);

  // Prepare table data
  const headers = columns.map(col => col.header);
  const keys = columns.map(col => col.key);
  
  const tableData = data.map(row => 
    keys.map(key => {
      let value = row[key];
      
      if (value === null || value === undefined) {
        return '';
      }
      
      if (typeof value === 'object') {
        return JSON.stringify(value);
      }
      
      return String(value);
    })
  );

  // Add table
  doc.autoTable({
    head: [headers],
    body: tableData,
    startY: 28,
    styles: {
      fontSize: fontSize,
      cellPadding: 2,
      overflow: 'linebreak'
    },
    headStyles: {
      fillColor: headerColor,
      textColor: 255,
      fontStyle: 'bold',
      halign: 'center'
    },
    alternateRowStyles: {
      fillColor: [245, 245, 245]
    },
    margin: { top: 28, left: 14, right: 14 },
    didDrawPage: (data) => {
      // Footer
      if (showFooter) {
        const pageCount = doc.internal.getNumberOfPages();
        doc.setFontSize(8);
        doc.setTextColor(128);
        doc.text(
          `Page ${data.pageNumber} of ${pageCount}`,
          doc.internal.pageSize.width / 2,
          doc.internal.pageSize.height - 10,
          { align: 'center' }
        );
      }
    }
  });

  // Save the PDF
  doc.save(`${filename}_${new Date().toISOString().slice(0, 10)}.pdf`);
};

/**
 * Format number for export
 */
export const formatNumber = (value) => {
  if (value === null || value === undefined) return '';
  return Number(value).toLocaleString();
};

/**
 * Format date for export
 */
export const formatDate = (date) => {
  if (!date) return '';
  return new Date(date).toLocaleDateString();
};

/**
 * Format datetime for export
 */
export const formatDateTime = (date) => {
  if (!date) return '';
  return new Date(date).toLocaleString();
};

/**
 * Format currency for export
 */
export const formatCurrency = (value, currency = 'Rp') => {
  if (value === null || value === undefined) return '';
  return `${currency} ${Number(value).toLocaleString()}`;
};

/**
 * Export data to XLSX (Excel) format
 * @param {Array} data - Array of objects to export
 * @param {string} filename - Name of the file (without extension)
 * @param {Array} columns - Optional: Array of column definitions {key, header}
 * @param {Object} options - Additional options {sheetName}
 */
export const exportToXLSX = (data, filename, columns = null, options = {}) => {
  if (!data || data.length === 0) {
    console.warn('No data to export');
    return;
  }

  const { sheetName = 'Sheet1' } = options;

  let headers;
  let keys;

  if (columns) {
    // Use provided columns
    headers = columns.map(col => col.header);
    keys = columns.map(col => col.key);
  } else {
    // Auto-detect from first object
    keys = Object.keys(data[0]);
    headers = keys;
  }

  // Prepare data for Excel
  const worksheetData = [
    headers, // Header row
    ...data.map(row => 
      keys.map(key => {
        let value = row[key];
        
        // Handle different data types
        if (value === null || value === undefined) {
          return '';
        }
        
        if (typeof value === 'object') {
          return JSON.stringify(value);
        }
        
        return value;
      })
    )
  ];

  // Create worksheet
  const worksheet = XLSX.utils.aoa_to_sheet(worksheetData);

  // Set column widths
  const columnWidths = headers.map(() => ({ wch: 15 }));
  worksheet['!cols'] = columnWidths;

  // Create workbook
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

  // Generate file and download
  XLSX.writeFile(workbook, `${filename}_${new Date().toISOString().slice(0, 10)}.xlsx`);
};
