/**
 * 📱 MOBILE CARD COMPONENT
 * Reusable card component optimized for mobile devices
 * Converts table rows into touch-friendly cards
 */

import React from 'react';
import { Card, Button, Space, Tag } from 'antd';
import { EditOutlined, DeleteOutlined, EyeOutlined } from '@ant-design/icons';
import { useHaptic } from '../../utils/mobileUtils';
import './MobileCard.css';

/**
 * MobileCard - Touch-optimized card for list items
 * 
 * @param {Object} props
 * @param {string} props.title - Card title
 * @param {string} props.subtitle - Card subtitle/secondary info
 * @param {React.ReactNode} props.content - Card body content
 * @param {Object} props.badge - Badge info { text, color }
 * @param {Function} props.onView - View action handler
 * @param {Function} props.onEdit - Edit action handler
 * @param {Function} props.onDelete - Delete action handler
 * @param {string} props.status - Status tag (e.g., 'active', 'pending')
 * @param {React.ReactNode} props.extra - Extra content in header
 */
const MobileCard = ({
  title,
  subtitle,
  content,
  badge,
  onView,
  onEdit,
  onDelete,
  status,
  extra,
  className = '',
  ...props
}) => {
  const { light } = useHaptic();

  const handleAction = (callback) => (e) => {
    e.stopPropagation();
    light(); // Haptic feedback
    callback && callback();
  };

  return (
    <Card 
      className={`mobile-card ${className}`}
      bordered={false}
      {...props}
    >
      {/* Card Header */}
      <div className="mobile-card__header">
        <div className="mobile-card__title-group">
          <h3 className="mobile-card__title">{title}</h3>
          {subtitle && (
            <span className="mobile-card__subtitle">{subtitle}</span>
          )}
        </div>
        
        <div className="mobile-card__header-right">
          {badge && (
            <Tag color={badge.color || 'blue'} className="mobile-card__badge">
              {badge.text}
            </Tag>
          )}
          {status && (
            <Tag 
              color={
                status === 'active' ? 'success' :
                status === 'pending' ? 'warning' :
                status === 'completed' ? 'blue' :
                'default'
              }
            >
              {status.toUpperCase()}
            </Tag>
          )}
          {extra}
        </div>
      </div>

      {/* Card Content */}
      {content && (
        <div className="mobile-card__content">
          {content}
        </div>
      )}

      {/* Card Actions */}
      {(onView || onEdit || onDelete) && (
        <div className="mobile-card__actions">
          <Space size="small">
            {onView && (
              <Button
                icon={<EyeOutlined />}
                onClick={handleAction(onView)}
                size="large"
              >
                View
              </Button>
            )}
            {onEdit && (
              <Button
                icon={<EditOutlined />}
                onClick={handleAction(onEdit)}
                type="primary"
                size="large"
              >
                Edit
              </Button>
            )}
            {onDelete && (
              <Button
                icon={<DeleteOutlined />}
                onClick={handleAction(onDelete)}
                danger
                size="large"
              >
                Delete
              </Button>
            )}
          </Space>
        </div>
      )}
    </Card>
  );
};

/**
 * MobileCardList - Container for multiple mobile cards
 */
export const MobileCardList = ({ children, loading = false }) => {
  if (loading) {
    return (
      <div className="mobile-card-list">
        {[1, 2, 3].map(i => (
          <Card key={i} loading className="mobile-card" />
        ))}
      </div>
    );
  }

  return (
    <div className="mobile-card-list">
      {children}
    </div>
  );
};

export default MobileCard;
