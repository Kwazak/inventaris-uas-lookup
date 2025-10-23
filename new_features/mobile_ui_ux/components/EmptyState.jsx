import React from 'react';
import { Empty, Button } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import PropTypes from 'prop-types';
import './EmptyState.css';

/**
 * 📭 Enhanced Empty State Component
 * Mobile-optimized dengan custom styling
 * 
 * @param {string} title - Main title
 * @param {string} description - Description text
 * @param {string} actionText - Button text
 * @param {function} onAction - Button click handler
 * @param {ReactNode} icon - Custom icon
 * @param {ReactNode} actionIcon - Custom action button icon
 * @param {string} size - Size variant: 'small' | 'default' | 'large'
 */
const EmptyState = ({ 
  title,
  description = 'Tidak ada data',
  actionText,
  onAction,
  icon,
  actionIcon = <PlusOutlined />,
  size = 'default'
}) => {
  return (
    <div className={`empty-state empty-state--${size}`}>
      {/* Icon */}
      <div className="empty-state__icon">
        {icon || <Empty.PRESENTED_IMAGE_SIMPLE />}
      </div>

      {/* Title (optional) */}
      {title && (
        <h3 className="empty-state__title">{title}</h3>
      )}

      {/* Description */}
      <p className="empty-state__description">{description}</p>

      {/* Action Button */}
      {actionText && onAction && (
        <div className="empty-state__action">
          <Button 
            type="primary" 
            icon={actionIcon}
            onClick={onAction}
            size="large"
          >
            {actionText}
          </Button>
        </div>
      )}
    </div>
  );
};

EmptyState.propTypes = {
  title: PropTypes.string,
  description: PropTypes.string,
  actionText: PropTypes.string,
  onAction: PropTypes.func,
  icon: PropTypes.node,
  actionIcon: PropTypes.node,
  size: PropTypes.oneOf(['small', 'default', 'large'])
};

export default EmptyState;
