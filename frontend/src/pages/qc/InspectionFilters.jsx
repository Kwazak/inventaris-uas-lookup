import React from 'react';
import { Button, Card, Col, Input, Row, Select, Space } from 'antd';
import {
  Search as SearchOutlined,
  Refresh as ReloadOutlined,
  FilterAlt as FilterOutlined
} from '@mui/icons-material';

const { Search } = Input;
const { Option } = Select;

/**
 * InspectionFilters Component
 * 
 * Provides search, filtering, and refresh controls for QC inspections list:
 * - Text search (inspection number, batch, etc.)
 * - Status filter (pending/completed)
 * - Approval status filter
 * - Item type filter (material/product)
 * - Refresh and Reset buttons
 * 
 * @param {Object} props
 * @param {string} props.searchText - Current search text
 * @param {Function} props.onSearchChange - Callback when search text changes
 * @param {Function} props.onSearch - Callback when search is submitted
 * @param {Object} props.filters - Current filter values
 * @param {Function} props.onFilterChange - Callback when filter changes
 * @param {Function} props.onClearFilters - Callback to clear all filters
 * @param {Function} props.onRefresh - Callback to refresh data
 * @returns {JSX.Element}
 */
const InspectionFilters = ({
  searchText,
  onSearchChange,
  onSearch,
  filters,
  onFilterChange,
  onClearFilters,
  onRefresh
}) => {
  return (
    <Card style={{ marginBottom: '16px' }}>
      <Row gutter={[16, 16]}>
        {/* Search Input */}
        <Col xs={24} sm={12} md={8}>
          <Search
            placeholder="Cari nomor inspeksi, batch..."
            allowClear
            enterButton={<SearchOutlined />}
            onSearch={onSearch}
            value={searchText}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </Col>

        {/* Status Filter */}
        <Col xs={24} sm={12} md={4}>
          <Select
            style={{ width: '100%' }}
            placeholder="Status"
            allowClear
            onChange={(value) => onFilterChange('status', value)}
            value={filters.status}
          >
            <Option value="pending">Pending</Option>
            <Option value="completed">Completed</Option>
          </Select>
        </Col>

        {/* Approval Status Filter */}
        <Col xs={24} sm={12} md={4}>
          <Select
            style={{ width: '100%' }}
            placeholder="Approval"
            allowClear
            onChange={(value) => onFilterChange('approval_status', value)}
            value={filters.approval_status}
          >
            <Option value="pending">Pending</Option>
            <Option value="approved">Approved</Option>
            <Option value="rejected">Rejected</Option>
          </Select>
        </Col>

        {/* Item Type Filter */}
        <Col xs={24} sm={12} md={4}>
          <Select
            style={{ width: '100%' }}
            placeholder="Tipe Item"
            allowClear
            onChange={(value) => onFilterChange('item_type', value)}
            value={filters.item_type}
          >
            <Option value="material">Material</Option>
            <Option value="product">Product</Option>
          </Select>
        </Col>

        {/* Product Type Filter - hanya tampil jika item_type adalah product */}
        {filters.item_type === 'product' && (
          <Col xs={24} sm={12} md={4}>
            <Select
              style={{ width: '100%' }}
              placeholder="Tipe Produk"
              allowClear
              onChange={(value) => onFilterChange('product_type', value)}
              value={filters.product_type}
            >
              <Option value="finished">Finished Goods</Option>
              <Option value="semi_finished">Semi-Finished</Option>
            </Select>
          </Col>
        )}

        {/* Action Buttons */}
        <Col xs={24} sm={24} md={4}>
          <Space>
            <Button
              icon={<ReloadOutlined />}
              onClick={onRefresh}
            >
              Refresh
            </Button>
            <Button
              icon={<FilterOutlined />}
              onClick={onClearFilters}
            >
              Reset
            </Button>
          </Space>
        </Col>
      </Row>
    </Card>
  );
};

export default InspectionFilters;
