import React, { useState, useEffect } from 'react';
import { 
  Table, 
  Card, 
  Select, 
  Tag, 
  DatePicker, 
  Space, 
  Button
} from 'antd';
import { 
  Refresh as ReloadOutlined,
  Close as ClearOutlined
} from '@mui/icons-material';
import { stockService } from '../../services';
import { getStockMovementTypeText, getItemTypeText, exportToCSV } from '../../utils/helpers';
import dayjs from 'dayjs';
import ExportButton from '../../components/common/ExportButton';

const { Option } = Select;
const { RangePicker } = DatePicker;

const StockLogs = () => {
  const [stockLogs, setStockLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0
  });
  const [filters, setFilters] = useState({});
  const [sorter, setSorter] = useState({});
  const [dateRange, setDateRange] = useState(null);
  
  useEffect(() => {
    fetchStockLogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagination.current, pagination.pageSize, filters, sorter]);
  
  const fetchStockLogs = async () => {
    try {
      setLoading(true);
      const params = {
        page: pagination.current,
        limit: pagination.pageSize,
        ...filters
      };
      
      // Add sorting parameters
      if (sorter && sorter.field) {
        params.sortBy = sorter.field;
        params.sortOrder = sorter.order; // Ant Design akan mengirim 'ascend' atau 'descend'
      }
      
      console.log('Fetching with params:', params);
      
      const response = await stockService.getStockLogs(params);
      
      setStockLogs(response.data || []);
      setPagination(prev => ({
        ...prev,
        total: response.meta?.totalItems || response.meta?.total || 0
      }));
    } catch (error) {
      console.error('Error fetching stock logs:', error);
      setStockLogs([]);
    } finally {
      setLoading(false);
    }
  };
  
  const handleTableChange = (newPagination, filterData, sorterData) => {
    console.log('handleTableChange called:', { pagination: newPagination, sorter: sorterData });
    
    // Update pagination
    setPagination(newPagination);
    
    // Update sorter if it changed
    if (sorterData && sorterData.field) {
      setSorter(sorterData);
    } else {
      setSorter({});
    }
  };
  
  const handleFilterChange = (key, value) => {
    const newFilters = { ...filters };
    
    if (value === undefined || value === '') {
      delete newFilters[key];
    } else {
      newFilters[key] = value;
    }
    
    setFilters(newFilters);
    setPagination(prev => ({ ...prev, current: 1 }));
  };
  
  const handleDateRangeChange = (dates) => {
    setDateRange(dates);
    if (dates && dates.length === 2) {
      setFilters(prev => ({
        ...prev,
        start_date: dates[0].format('YYYY-MM-DD'),
        end_date: dates[1].format('YYYY-MM-DD')
      }));
      setPagination(prev => ({ ...prev, current: 1 }));
    } else {
      setFilters(prev => {
        const newFilters = { ...prev };
        delete newFilters.start_date;
        delete newFilters.end_date;
        return newFilters;
      });
      setPagination(prev => ({ ...prev, current: 1 }));
    }
  };

  const handleResetFilters = () => {
    setFilters({});
    setDateRange(null);
    setSorter({});
    setPagination(prev => ({ ...prev, current: 1 }));
  };
  
  // eslint-disable-next-line no-unused-vars
  const handleExport = () => {
    const refTypeLabels = {
      'purchase_order': 'PO',
      'WO': 'WO',
      'work_order': 'WO',
      'sales_order': 'SO',
      'qc_inspection': 'QC',
      'QC': 'QC',
      'inter_factory_transfer': 'Transfer',
      'transfer_in': 'Transfer In',
      'adjustment': 'ADJ'
    };
    
    const exportData = stockLogs.map(log => {
      const label = refTypeLabels[log.reference_type] || log.reference_type || '';
      const refNumber = log.reference_number || log.reference_id || '';
      
      return {
        'Tanggal': dayjs(log.created_at).format('DD/MM/YYYY'),
        'Jam': dayjs(log.created_at).format('HH:mm'),
        'Tipe Item': getItemTypeText(log.item_type),
        'Item': log.item ? log.item.name : '-',
        'SKU': log.item ? log.item.sku : '-',
        'Tipe Pergerakan': getStockMovementTypeText(log.movement_type),
        'Jumlah': log.quantity,
        'Referensi': label ? `${label}${refNumber ? `-${refNumber}` : ''}` : '-',
        'Catatan': log.notes || '-',
        'Pengguna': log.creator ? log.creator.full_name : '-'
      };
    });
    
    exportToCSV(exportData, `stock_logs_${dayjs().format('YYYY-MM-DD')}`);
  };
  
  const columns = [
    {
      title: 'Tanggal',
      dataIndex: 'created_at',
      key: 'date',
      width: 110,
      render: (value) => dayjs(value).format('DD/MM/YYYY'),
      sorter: true,
    },
    {
      title: 'Jam',
      dataIndex: 'created_at',
      key: 'time',
      width: 80,
      render: (value) => dayjs(value).format('HH:mm'),
    },
    {
      title: 'Tipe Item',
      dataIndex: 'item_type',
      key: 'item_type',
      sorter: true,
      render: (value) => (
        <Tag color={value === 'material' ? 'blue' : 'green'}>
          {getItemTypeText(value)}
        </Tag>
      ),
    },
    {
      title: 'Item',
      dataIndex: 'item',
      key: 'item',
      render: (item) => item ? item.name : '-',
    },
    {
      title: 'SKU',
      dataIndex: ['item', 'sku'],
      key: 'sku',
      render: (sku, record) => {
        if (!record.item) return '-';
        return record.item.sku || '-';
      },
    },
    {
      title: 'Tipe Pergerakan',
      dataIndex: 'movement_type',
      key: 'movement_type',
      sorter: true,
      render: (value) => {
        const color = value === 'in' ? 'green' : value === 'out' ? 'red' : 'orange';
        return (
          <Tag color={color}>
            {getStockMovementTypeText(value)}
          </Tag>
        );
      },
    },
    {
      title: 'Jumlah',
      dataIndex: 'quantity',
      key: 'quantity',
    },
    {
      title: 'Referensi',
      key: 'reference',
      render: (_, record) => {
        if (!record.reference_type) return '-';
        
        // Map reference_type to readable label
        const refTypeLabels = {
          'purchase_order': 'PO',
          'WO': 'WO',
          'work_order': 'WO',
          'sales_order': 'SO',
          'qc_inspection': 'QC',
          'QC': 'QC',
          'inter_factory_transfer': 'Transfer',
          'transfer_in': 'Transfer In',
          'adjustment': 'ADJ'
        };
        
        const label = refTypeLabels[record.reference_type] || record.reference_type;
        const refNumber = record.reference_number || record.reference_id || '';
        
        return (
          <Tag color="blue">
            {label}{refNumber ? `-${refNumber}` : ''}
          </Tag>
        );
      },
    },
    {
      title: 'Catatan',
      dataIndex: 'notes',
      key: 'notes',
      render: (text) => text || '-',
    },
    {
      title: 'Pengguna',
      dataIndex: ['creator', 'full_name'],
      key: 'user',
      render: (user) => user || '-',
    },
  ];
  
  return (
    <div>
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
          <Space wrap>
            <Select
              placeholder="Tipe Item"
              style={{ width: 150 }}
              allowClear
              value={filters.item_type}
              onChange={(value) => handleFilterChange('item_type', value)}
            >
              <Option value="material">Bahan Baku</Option>
              <Option value="product">Produk</Option>
            </Select>
            
            <Select
              placeholder="Tipe Pergerakan"
              style={{ width: 150 }}
              allowClear
              value={filters.movement_type}
              onChange={(value) => handleFilterChange('movement_type', value)}
            >
              <Option value="in">Masuk</Option>
              <Option value="out">Keluar</Option>
              <Option value="adjust">Penyesuaian</Option>
            </Select>
            
            <Select
              placeholder="Referensi"
              style={{ width: 180 }}
              allowClear
              value={filters.reference_type}
              onChange={(value) => handleFilterChange('reference_type', value)}
            >
              <Option value="WO">Work Order</Option>
              <Option value="QC">QC</Option>
              <Option value="inter_factory_transfer">Transfer Antar Pabrik</Option>
            </Select>
            
            <RangePicker
              placeholder={['Tanggal Mulai', 'Tanggal Selesai']}
              value={dateRange}
              onChange={handleDateRangeChange}
            />
            
            <Button 
              icon={<ClearOutlined />} 
              onClick={handleResetFilters}
            >
              Reset Filter
            </Button>
          </Space>
          
          <Space>
            <Button 
              icon={<ReloadOutlined />} 
              onClick={fetchStockLogs}
            >
              Refresh
            </Button>
            <ExportButton
              data={stockLogs.map(log => {
                const refTypeLabels = {
                  'purchase_order': 'PO',
                  'WO': 'WO',
                  'work_order': 'WO',
                  'sales_order': 'SO',
                  'qc_inspection': 'QC',
                  'QC': 'QC',
                  'inter_factory_transfer': 'Transfer',
                  'transfer_in': 'Transfer In',
                  'adjustment': 'ADJ'
                };
                const label = refTypeLabels[log.reference_type] || log.reference_type || '';
                const refNumber = log.reference_number || log.reference_id || '';
                
                return {
                  date: dayjs(log.created_at).format('DD/MM/YYYY'),
                  time: dayjs(log.created_at).format('HH:mm'),
                  item_type: getItemTypeText(log.item_type),
                  item_name: log.item?.name || '-',
                  sku: log.item?.sku || '-',
                  movement_type: getStockMovementTypeText(log.movement_type),
                  quantity: log.quantity,
                  reference: label ? `${label}${refNumber ? `-${refNumber}` : ''}` : '-',
                  notes: log.notes || '-',
                  user: log.creator?.full_name || '-'
                };
              })}
              filename="stock_logs"
              title="Stock Logs"
              columns={[
                { key: 'date', header: 'Tanggal' },
                { key: 'time', header: 'Jam' },
                { key: 'item_type', header: 'Tipe Item' },
                { key: 'item_name', header: 'Item' },
                { key: 'sku', header: 'SKU' },
                { key: 'movement_type', header: 'Tipe Pergerakan' },
                { key: 'quantity', header: 'Jumlah' },
                { key: 'reference', header: 'Referensi' },
                { key: 'notes', header: 'Catatan' },
                { key: 'user', header: 'Pengguna' }
              ]}
              disabled={loading || stockLogs.length === 0}
            />
          </Space>
        </div>
        
        <Table
          columns={columns}
          dataSource={stockLogs}
          rowKey="id"
          pagination={{
            ...pagination,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total, range) => `${range[0]}-${range[1]} dari ${total} items`,
          }}
          loading={loading}
          onChange={handleTableChange}
        />
      </Card>
    </div>
  );
};

export default StockLogs;