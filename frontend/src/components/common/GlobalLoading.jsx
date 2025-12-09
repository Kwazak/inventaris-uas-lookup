import React from 'react';
import { Spin, Space, Typography } from 'antd';
import { Autorenew as LoadingOutlined } from '@mui/icons-material';

const { Text } = Typography;

const GlobalLoading = ({ message = 'Loading...', fullScreen = false }) => {
  const antIcon = <LoadingOutlined style={{ fontSize: 48 }} spin />;

  const content = (
    <Space direction="vertical" align="center" size="middle">
      <Spin indicator={antIcon} size="large" />
      <Text style={{ fontSize: 16, color: '#8c8c8c' }}>{message}</Text>
    </Space>
  );

  if (fullScreen) {
    return (
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'rgba(255, 255, 255, 0.9)',
          zIndex: 9999,
          backdropFilter: 'blur(4px)'
        }}
      >
        {content}
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '48px',
        minHeight: '200px'
      }}
    >
      {content}
    </div>
  );
};

export default GlobalLoading;
import { LoadingOutlined } from '@ant-design/icons';
