import React from 'react';
import { Button, Dropdown, message } from 'antd';
import { FileDownload as DownloadOutlined, PictureAsPdf as FilePdfOutlined, TableChart as FileExcelOutlined } from '@mui/icons-material';
import { exportToCSV, exportToPDF, exportToXLSX } from '../../utils/exportUtils';
import { storageService } from '../../services/storage';

/**
 * Reusable Export Button Component
 * @param {Array} data - Data to export
 * @param {string} filename - Base filename for export
 * @param {string} title - Title for PDF document
 * @param {Array} columns - Column definitions [{key, header}]
 * @param {Object} pdfOptions - Additional PDF options
 */
const ExportButton = ({ 
  data, 
  filename, 
  title, 
  columns,
  pdfOptions = {},
  disabled = false,
  type = 'default',
  size = 'middle'
}) => {
  
  // Get user role from storage
  const getUserRole = () => {
    const user = storageService.getUser();
    return user?.role || 'user';
  };

  const isAdmin = getUserRole() === 'admin';

  const handleExportCSV = () => {
    try {
      if (!data || data.length === 0) {
        message.warning('No data to export');
        return;
      }
      exportToCSV(data, filename, columns);
      message.success('Data exported to CSV successfully');
    } catch (error) {
      console.error('Error exporting CSV:', error);
      message.error('Failed to export CSV');
    }
  };

  const handleExportXLSX = () => {
    try {
      if (!data || data.length === 0) {
        message.warning('No data to export');
        return;
      }
      exportToXLSX(data, filename, columns);
      message.success('Data exported to Excel successfully');
    } catch (error) {
      console.error('Error exporting Excel:', error);
      message.error('Failed to export Excel');
    }
  };

  const handleExportPDF = () => {
    try {
      if (!data || data.length === 0) {
        message.warning('No data to export');
        return;
      }
      exportToPDF(data, filename, title, columns, pdfOptions);
      message.success('Data exported to PDF successfully');
    } catch (error) {
      console.error('Error exporting PDF:', error);
      message.error('Failed to export PDF');
    }
  };

  // Build menu items based on user role
  const menuItems = [
    {
      key: 'xlsx',
      icon: <FileExcelOutlined />,
      label: 'Export to Excel',
      onClick: handleExportXLSX
    },
    {
      key: 'pdf',
      icon: <FilePdfOutlined />,
      label: 'Export to PDF',
      onClick: handleExportPDF
    }
  ];

  // Add CSV option only for admin
  if (isAdmin) {
    menuItems.splice(1, 0, {
      key: 'csv',
      icon: <FileExcelOutlined />,
      label: 'Export to CSV',
      onClick: handleExportCSV
    });
  }

  return (
    <Dropdown 
      menu={{ items: menuItems }}
      disabled={disabled}
      placement="bottomRight"
    >
      <Button 
        icon={<DownloadOutlined />}
        type={type}
        size={size}
        disabled={disabled}
      >
        Export
      </Button>
    </Dropdown>
  );
};

export default ExportButton;
