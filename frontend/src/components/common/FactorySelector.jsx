import React, { useEffect, useState } from 'react';
import { Button, Space, Tag } from 'antd';
import { Public as GlobalOutlined, ArrowBack as ArrowLeftOutlined, Store as ShopOutlined } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useFactory } from '../../context/FactoryContext';
import './FactorySelector.css';

const FactorySelector = ({ style, size = 'default' }) => {
  const navigate = useNavigate();
  const { isSuperAdmin, selectedFactory, factories } = useFactory();
  const [currentFactory, setCurrentFactory] = useState(null);

  useEffect(() => {
    if (selectedFactory !== null && factories.length > 0) {
      const factory = factories.find(f => f.id === selectedFactory);
      setCurrentFactory(factory);
    } else {
      setCurrentFactory(null);
    }
  }, [selectedFactory, factories]);

  // Don't show button for non-super admin users
  if (!isSuperAdmin) {
    return null;
  }

  const handleBackToSelector = () => {
    navigate('/factory-selector');
  };

  const getDisplayInfo = () => {
    if (selectedFactory === null || !currentFactory) {
      return {
        icon: <GlobalOutlined />,
        text: 'Semua Pabrik',
        color: '#1890ff'
      };
    }
    
    return {
      icon: <ShopOutlined />,
      text: currentFactory.name || `Pabrik ${selectedFactory}`,
      color: selectedFactory === 1 ? '#52c41a' : '#fa8c16'
    };
  };

  const displayInfo = getDisplayInfo();

  return (
    <Button 
      type="default"
      onClick={handleBackToSelector}
      size={size}
      style={{
        display: 'flex',
        alignItems: 'center',
        height: '40px',
        padding: '0 16px',
        borderRadius: '8px',
        border: '1px solid #d9d9d9',
        background: '#fff',
        boxShadow: '0 2px 4px rgba(0,0,0,0.05)',
        transition: 'all 0.3s',
        ...style
      }}
      className="factory-selector-button"
    >
      <Space size={8} style={{ width: '100%', justifyContent: 'space-between' }}>
        <Space size={6}>
          <ArrowLeftOutlined style={{ fontSize: 14, color: '#8c8c8c' }} />
          <span style={{ 
            fontSize: 14, 
            color: displayInfo.color,
            fontWeight: 500 
          }}>
            {displayInfo.icon}
          </span>
          <span style={{ 
            fontSize: 14, 
            color: '#262626',
            fontWeight: 500,
            whiteSpace: 'nowrap'
          }}>
            {displayInfo.text}
          </span>
        </Space>
        {selectedFactory !== null && (
          <Tag color={displayInfo.color} style={{ margin: 0, fontSize: 12 }}>
            F{selectedFactory}
          </Tag>
        )}
      </Space>
    </Button>
  );
};

export default FactorySelector;
