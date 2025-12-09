import React, { useState, useEffect } from 'react';
import {
  Card,
  Button,
  Table,
  Space,
  Alert,
  Modal,
  Tag,
  message,
  Tooltip,
  Typography,
  Row,
  Col,
} from 'antd';
import {
  CloudDownload,
  Refresh as ArrowClockwise,
  Delete as Trash,
  FileDownload as Download,
  Error as ExclamationCircleFill,
  CheckCircle as CheckCircleFill,
  Storage as DatabaseFill
} from '@mui/icons-material';
import axios from 'axios';
import api from '../services/api';
import { useFactory } from '../context/FactoryContext';

const { Title, Paragraph, Text } = Typography;
const { confirm } = Modal;

const DatabaseBackup = () => {
  const [backups, setBackups] = useState([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const { currentFactory } = useFactory();

  useEffect(() => {
    loadBackups();
  }, [currentFactory]);

  const loadBackups = async () => {
    setLoading(true);
    try {
      const response = await api.get('/backup/list');
      
      // Handle response structure
      if (response?.success && response?.backups) {
        setBackups(response.backups);
      } else if (response?.data?.success && response?.data?.backups) {
        setBackups(response.data.backups);
      } else {
        setBackups([]);
      }
    } catch (error) {
      console.error('Error loading backups:', error);
      message.error(error.response?.data?.message || error.message || 'Failed to load backup files');
      setBackups([]);
    } finally {
      setLoading(false);
    }
  };

  const createBackup = async () => {
    setCreating(true);
    
    try {
      const response = await api.post('/backup/create', {});
      
      // Handle response structure
      const success = response?.success || response?.data?.success;
      
      if (success) {
        message.success('Backup process started! Refreshing in 5 seconds...');
        
        // Refresh after 5 seconds to show new backup
        setTimeout(() => {
          loadBackups();
        }, 5000);
      } else {
        message.error('Backup creation failed');
      }
    } catch (error) {
      console.error('Error creating backup:', error);
      message.error(error.response?.data?.message || error.message || 'Failed to create backup');
    } finally {
      setCreating(false);
    }
  };

  const downloadBackup = async (filename) => {
    try {
      // Use axios directly for blob download
      const token = localStorage.getItem('token');
      const baseURL = api.defaults.baseURL;
      const response = await axios.get(`${baseURL}/backup/download/${filename}`, {
        headers: { Authorization: `Bearer ${token}` },
        responseType: 'blob'
      });

      // Create download link
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();

      message.success(`Downloading ${filename}...`);
    } catch (error) {
      console.error('Error downloading backup:', error);
      message.error('Failed to download backup file');
    }
  };

  const deleteBackup = (filename) => {
    confirm({
      title: 'Delete Backup File?',
      icon: <ExclamationCircleFill />,
      content: `Are you sure you want to delete ${filename}? This action cannot be undone.`,
      okText: 'Delete',
      okType: 'danger',
      cancelText: 'Cancel',
      async onOk() {
        try {
          const response = await api.delete(`/backup/delete/${filename}`);

          // Handle response structure
          const success = response?.success || response?.data?.success;
          
          if (success) {
            message.success('Backup file deleted successfully');
            loadBackups();
          } else {
            message.error('Failed to delete backup file');
          }
        } catch (error) {
          console.error('Error deleting backup:', error);
          message.error(error.response?.data?.message || error.message || 'Failed to delete backup file');
        }
      },
    });
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleString('id-ID', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatSize = (sizeKB, sizeMB) => {
    if (sizeMB > 1) {
      return `${sizeMB} MB`;
    }
    return `${sizeKB} KB`;
  };

  const columns = [
    {
      title: 'Filename',
      dataIndex: 'name',
      key: 'name',
      width: '35%',
      render: (text) => <Text code>{text}</Text>,
    },
    {
      title: 'Type',
      dataIndex: 'isComplete',
      key: 'type',
      width: '15%',
      render: (isComplete) => (
        isComplete ? (
          <Tag icon={<CheckCircleFill />} color="success">
            Complete Backup
          </Tag>
        ) : (
          <Tag color="default">Partial</Tag>
        )
      ),
    },
    {
      title: 'Size',
      dataIndex: 'size',
      key: 'size',
      width: '15%',
      render: (_, record) => formatSize(record.sizeKB, record.sizeMB),
    },
    {
      title: 'Created',
      dataIndex: 'modified',
      key: 'modified',
      width: '20%',
      render: (text) => formatDate(text),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: '15%',
      align: 'center',
      render: (_, record) => (
        <Space>
          <Tooltip title="Download">
            <Button
              type="primary"
              icon={<Download />}
              size="small"
              onClick={() => downloadBackup(record.name)}
            />
          </Tooltip>
          <Tooltip title="Delete">
            <Button
              danger
              icon={<Trash />}
              size="small"
              onClick={() => deleteBackup(record.name)}
            />
          </Tooltip>
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: '24px' }}>
      <Card>
        <Row justify="space-between" align="middle" style={{ marginBottom: 24 }}>
          <Col>
            <Title level={3}>
              <DatabaseFill style={{ marginRight: 8 }} />
              Database Backup
            </Title>
            <Paragraph type="secondary" style={{ marginBottom: 0 }}>
              Backup dan restore database aplikasi. Password user sudah diamankan dengan bcrypt.
            </Paragraph>
          </Col>
          <Col>
            <Space>
              <Button
                icon={<ArrowClockwise />}
                onClick={loadBackups}
                disabled={loading || creating}
              >
                Refresh
              </Button>
              <Button
                type="primary"
                icon={<CloudDownload />}
                onClick={createBackup}
                loading={creating}
                disabled={loading}
              >
                {creating ? 'Creating Backup...' : 'Create Backup'}
              </Button>
            </Space>
          </Col>
        </Row>

        {backups.length === 0 && !loading ? (
          <div style={{ textAlign: 'center', padding: '60px 0' }}>
            <CloudDownload style={{ fontSize: 60, color: '#d9d9d9', marginBottom: 16 }} />
            <Paragraph type="secondary">
              No backup files found. Create your first backup!
            </Paragraph>
          </div>
        ) : (
          <Table
            columns={columns}
            dataSource={backups}
            rowKey="name"
            loading={loading}
            pagination={{
              pageSize: 10,
              showSizeChanger: true,
              showTotal: (total) => `Total ${total} backup files`,
            }}
          />
        )}

        <Alert
          message="💡 Tips"
          description={
            <ul style={{ marginLeft: 20, marginBottom: 0 }}>
              <li>Gunakan "Complete Backup" untuk backup lengkap semua database</li>
              <li>Password user sudah diamankan dengan bcrypt hashing</li>
              <li>Backup dilakukan pada server, tidak memerlukan koneksi database dari browser</li>
              <li>Download backup file untuk menyimpan di tempat aman</li>
            </ul>
          }
          type="info"
          showIcon
          style={{ marginTop: 24 }}
        />
      </Card>
    </div>
  );
};

export default DatabaseBackup;
