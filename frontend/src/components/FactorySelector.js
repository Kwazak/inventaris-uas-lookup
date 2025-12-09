import React, { useState } from 'react';
import { Select, Card, Tag, Space, Divider, Button, message as antMessage } from 'antd';
import { 
  Store as ShopOutlined,
  CheckCircle as CheckCircleOutlined,
  Home as HomeOutlined
} from '@mui/icons-material';
import { switchFactory, getCurrentFactory, getFactoryInfo } from '../services/api';
import { useNavigate } from 'react-router-dom';

const { Option } = Select;

const FactorySelector = ({ size = 'small', compact = false }) => {
  const navigate = useNavigate();
  const [currentFactory, setCurrentFactory] = useState(getCurrentFactory());
  const [switching, setSwitching] = useState(false);
  const factoryInfo = getFactoryInfo();

  const handleFactoryChange = async (factoryId) => {
    setSwitching(true);
    antMessage.loading('Switching factory...', 0);
    
    try {
      await new Promise(resolve => setTimeout(resolve, 500)); // Simulate async
      switchFactory(factoryId);
      setCurrentFactory(factoryId);
      
      antMessage.destroy();
      antMessage.success(`Switched to Factory ${factoryId}`);
      
      // Navigate to dashboard without full page reload
      navigate('/dashboard', { replace: true });
      // Force re-render by updating the api baseURL
      window.dispatchEvent(new Event('factory-changed'));
    } finally {
      setSwitching(false);
    }
  };

  const handleSwitchClick = () => {
    navigate('/factory-selector');
  };

  const getFactoryIcon = (id) => {
    return id === 1 ? <HomeOutlined /> : <ShopOutlined />;
  };

  const getFactoryColor = (id) => {
    return id === 1 ? 'blue' : 'green';
  };

  // Compact mode for header
  if (compact) {
    return (
      <Button
        icon={getFactoryIcon(currentFactory)}
        onClick={handleSwitchClick}
        style={{
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          border: 'none',
          color: 'white'
        }}
      >
        {factoryInfo.name}
      </Button>
    );
  }

  return (
    <Card 
      size="small" 
      style={{ 
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        border: 'none',
        color: 'white'
      }}
    >
      <Space direction="vertical" size="small" style={{ width: '100%' }}>
        <div style={{ fontSize: '12px', opacity: 0.9 }}>Current Factory:</div>
        <Select
          value={currentFactory}
          onChange={handleFactoryChange}
          style={{ width: '100%' }}
          size="large"
          loading={switching}
          disabled={switching}
        >
          <Option value={1}>
            <Space>
              <HomeOutlined />
              Factory 1 - Manufacturing Hub
            </Space>
          </Option>
          <Option value={2}>
            <Space>
              <ShopOutlined />
              Factory 2 - Retail Hub
            </Space>
          </Option>
        </Select>

        <Divider style={{ margin: '8px 0', borderColor: 'rgba(255,255,255,0.2)' }} />

        <div style={{ fontSize: '11px' }}>
          <div style={{ marginBottom: 4, opacity: 0.9 }}>Available Features:</div>
          <Space wrap size={[4, 4]}>
            {factoryInfo.features.map(feature => (
              <Tag 
                key={feature} 
                color={getFactoryColor(currentFactory)}
                icon={<CheckCircleOutlined />}
                style={{ margin: 0, fontSize: '10px' }}
              >
                {feature}
              </Tag>
            ))}
          </Space>
        </div>

        <div style={{ fontSize: '10px', opacity: 0.7, marginTop: 4 }}>
          {getFactoryIcon(currentFactory)} {factoryInfo.description} | {factoryInfo.url}
        </div>
      </Space>
    </Card>
  );
};

export default FactorySelector;
