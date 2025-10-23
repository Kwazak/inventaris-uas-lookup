/**
 * 📱 RESPONSIVE TABLE WRAPPER
 * HOC that converts Ant Design Table to Mobile Cards on small screens
 */
/* eslint-disable no-unused-vars */

import React from 'react';
import { Table } from 'antd';
import { useResponsive } from '../../utils/mobileUtils';
import MobileCard, { MobileCardList } from './MobileCard';

/**
 * withResponsiveTable - Higher Order Component
 * Automatically switches between Table (desktop) and Cards (mobile)
 * 
 * @param {Function} renderMobileCard - Function to render mobile card from record
 * @returns {React.Component} - Responsive table component
 * 
 * @example
 * const ResponsiveInventoryTable = withResponsiveTable(
 *   (record, actions) => (
 *     <MobileCard
 *       title={record.name}
 *       subtitle={`SKU: ${record.sku}`}
 *       content={
 *         <>
 *           <p>Stock: {record.stock}</p>
 *           <p>Price: {formatCurrency(record.price)}</p>
 *         </>
 *       }
 *       onEdit={() => actions.onEdit(record)}
 *       onDelete={() => actions.onDelete(record)}
 *     />
 *   )
 * );
 */
const withResponsiveTable = (renderMobileCard) => {
  return function ResponsiveTable({ 
    dataSource = [], 
    columns = [], 
    loading = false,
    onEdit,
    onDelete,
    onView,
    ...tableProps 
  }) {
    const { isMobile, isTablet } = useResponsive();

    // Prepare actions for mobile cards
    const actions = {
      onEdit,
      onDelete,
      onView
    };

    // Render mobile cards
    if (isMobile || isTablet) {
      return (
        <MobileCardList loading={loading}>
          {!loading && dataSource.map((record, index) => (
            <div key={record.key || record.id || index}>
              {renderMobileCard(record, actions)}
            </div>
          ))}
        </MobileCardList>
      );
    }

    // Render desktop table
    return (
      <Table
        dataSource={dataSource}
        columns={columns}
        loading={loading}
        scroll={{ x: 'max-content' }}
        {...tableProps}
      />
    );
  };
};

/**
 * ResponsiveTable - Direct component (alternative to HOC)
 * Use when you want more control over the rendering
 */
export const ResponsiveTable = ({ 
  dataSource = [], 
  columns = [], 
  loading = false,
  renderMobileCard,
  mobileCardProps = {},
  ...tableProps 
}) => {
  const { isMobile, isTablet } = useResponsive();

  if ((isMobile || isTablet) && renderMobileCard) {
    return (
      <MobileCardList loading={loading}>
        {!loading && dataSource.map((record, index) => (
          <div key={record.key || record.id || index}>
            {renderMobileCard(record)}
          </div>
        ))}
      </MobileCardList>
    );
  }

  return (
    <Table
      dataSource={dataSource}
      columns={columns}
      loading={loading}
      scroll={{ x: 'max-content' }}
      {...tableProps}
    />
  );
};

export default withResponsiveTable;
