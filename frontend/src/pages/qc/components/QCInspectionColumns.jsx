import React from 'react';
import { Button, Space, Tag, Tooltip, Popconfirm } from 'antd';
import {
  Visibility,
  Edit,
  Delete,
  CheckCircle,
  Cancel,
  AccessTime,
  Help
} from '@mui/icons-material';
import { formatDate } from '../../../utils/helpers';
import qcService from '../../../services/qcService';

/**
 * Get status tag component
 */
export const getStatusTag = (status) => {
  const config = {
    pending: { color: 'orange', icon: <AccessTime />, text: 'Pending' },
    completed: { color: 'green', icon: <CheckCircleFill />, text: 'Selesai' }
  };
  
  const cfg = config[status] || { color: 'default', icon: null, text: status };
  return (
    <Tag color={cfg.color} icon={cfg.icon}>
      {cfg.text}
    </Tag>
  );
};

/**
 * Get approval tag component
 */
export const getApprovalTag = (status) => {
  const config = {
    pending: { color: 'orange', icon: <QuestionCircleFill />, text: 'Menunggu' },
    approved: { color: 'green', icon: <CheckCircleFill />, text: 'Disetujui' },
    rejected: { color: 'red', icon: <XCircleFill />, text: 'Ditolak' }
  };
  
  const cfg = config[status] || { color: 'default', icon: null, text: status || '-' };
  return (
    <Tag color={cfg.color} icon={cfg.icon}>
      {cfg.text}
    </Tag>
  );
};

/**
 * Generate table columns for QC Inspections
 */
export const getInspectionColumns = ({
  handleViewDetail,
  handleEdit,
  handleDelete
}) => [
  {
    title: 'No. Inspeksi',
    dataIndex: 'inspection_number',
    key: 'inspection_number',
    width: 150,
    fixed: 'left',
    render: (text) => <strong>{text}</strong>
  },
  {
    title: 'Tanggal',
    dataIndex: 'inspection_date',
    key: 'inspection_date',
    width: 120,
    sorter: (a, b) => new Date(a.inspection_date) - new Date(b.inspection_date),
    defaultSortOrder: 'descend',
    render: (date) => formatDate(date)
  },
  {
    title: 'Item',
    key: 'item',
    width: 200,
    render: (_, record) => {
      const itemName = record.item_name || record.item?.name || '-';
      const itemSku = record.item_sku || record.item?.sku || '-';
      
      return (
        <div>
          <div><strong>{itemName}</strong></div>
          <div style={{ fontSize: '12px', color: '#888' }}>
            {itemSku}
          </div>
        </div>
      );
    }
  },
  {
    title: 'Referensi',
    key: 'reference',
    width: 150,
    render: (_, record) => (
      <div>
        <div style={{ fontSize: '12px', color: '#888' }}>
          {qcService.getReferenceTypeLabel(record.reference_type)}
        </div>
        <div>{record.reference_number || '-'}</div>
      </div>
    )
  },
  {
    title: 'Batch',
    dataIndex: 'batch_number',
    key: 'batch_number',
    width: 120
  },
  {
    title: 'Qty Inspeksi',
    key: 'quantity',
    width: 120,
    render: (_, record) => (
      <div>
        <div>{parseFloat(record.quantity_inspected || 0).toFixed(2)}</div>
        <div style={{ fontSize: '12px', color: '#888' }}>{record.item_unit || record.unit || 'pcs'}</div>
      </div>
    )
  },
  {
    title: 'Hasil',
    key: 'result',
    width: 140,
    render: (_, record) => (
      <div>
        <div style={{ color: 'green' }}>✓ {parseFloat(record.quantity_passed || 0).toFixed(2)}</div>
        <div style={{ color: 'red' }}>✗ {parseFloat(record.quantity_failed || 0).toFixed(2)}</div>
      </div>
    )
  },
  {
    title: 'Status',
    dataIndex: 'status',
    key: 'status',
    width: 100,
    render: (status) => getStatusTag(status)
  },
  {
    title: 'Approval',
    dataIndex: 'approval_status',
    key: 'approval_status',
    width: 120,
    render: (status) => getApprovalTag(status)
  },
  {
    title: 'Inspector',
    key: 'inspector',
    width: 150,
    render: (_, record) => record.inspector?.full_name || record.inspector?.name || '-'
  },
  {
    title: 'Aksi',
    key: 'action',
    fixed: 'right',
    width: 200,
    render: (_, record) => {
      const isQCFilled = record.status !== 'pending';
      
      return (
        <Space size="small">
          <Tooltip title="Lihat Detail">
            <Button
              type="primary"
              ghost
              size="small"
              icon={<Eye />}
              onClick={() => handleViewDetail(record)}
            />
          </Tooltip>
          
          {record.status === 'pending' && (
            <Tooltip title="Edit & Input Hasil QC">
              <Button
                type="primary"
                size="small"
                icon={<PencilSquare />}
                onClick={() => handleEdit(record)}
              >
                QC
              </Button>
            </Tooltip>
          )}
          
          {record.status === 'pending' && (
            <Tooltip title="Hapus">
              <Popconfirm
                title="Apakah Anda yakin ingin menghapus inspeksi ini?"
                onConfirm={() => handleDelete(record.id)}
                okText="Ya"
                cancelText="Tidak"
              >
                <Button
                  danger
                  size="small"
                  icon={<Trash />}
                />
              </Popconfirm>
            </Tooltip>
          )}
          
          {isQCFilled && (
            <Tag color="green">Selesai</Tag>
          )}
        </Space>
      );
    }
  }
];

export default getInspectionColumns;
