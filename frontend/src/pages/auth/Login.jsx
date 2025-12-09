import React, { useState } from 'react';
import { Form, Input, Button, Card, Typography, Alert, Divider, Checkbox } from 'antd';
import { Person as UserOutlined, Lock as LockOutlined, Security as SafetyOutlined, Login as LoginOutlined } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { formatRateLimitMessage } from '../../utils/formatDuration';
import { switchFactory } from '../../services/api';
import './Login.css';

const { Title, Text } = Typography;

const Login = () => {
  console.log('=== LOGIN PAGE RENDERING ===');
  
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  // eslint-disable-next-line no-unused-vars
  const [selectedFactory, setSelectedFactory] = useState(1);
  const { login } = useAuth();
  
  const handleSubmit = async (values) => {
    console.log('=== LOGIN FORM SUBMITTED ===');
    console.log('Form values:', values);
    console.log('Selected factory:', selectedFactory);
    
    setLoading(true);
    setError('');
    
    try {
      // Set factory before login
      switchFactory(selectedFactory);
      
      const result = await login(values);
      console.log('Login result:', result);
      
      if (result.success) {
        console.log('✅ Login successful');
        
        // Check if user is super admin (role=admin AND factory_id=null)
        // Support both old user.role and new user.role_name
        const isSuperAdmin = result.user && 
                            (result.user.role === 'admin' || result.user.role_name === 'admin') && 
                            result.user.factory_id === null;
        
        // Small delay to ensure state update completes
        setTimeout(() => {
          if (isSuperAdmin) {
            console.log('🔑 Super admin detected, navigating to factory selector...');
            navigate('/factory-selector', { replace: true });
          } else {
            console.log('👤 Regular user, navigating to dashboard...');
            navigate('/dashboard', { replace: true });
          }
        }, 100);
      } else {
        console.log('❌ Login failed:', result.message);
        
        // Check if this is a rate limit error
        if (result.retryAfter) {
          const rateLimitMessage = formatRateLimitMessage(result.retryAfter);
          console.log('⏱️ Rate limit active:', rateLimitMessage);
          setError(rateLimitMessage);
        } else {
          setError(result.message || 'Login gagal. Periksa username dan password Anda.');
        }
        
        setLoading(false);
      }
    } catch (err) {
      console.error('Login error:', err);
      
      // Check if error response contains rate limit info
      if (err.response?.status === 429 && err.response?.data?.retryAfter) {
        const rateLimitMessage = formatRateLimitMessage(err.response.data.retryAfter);
        console.log('⏱️ Rate limit active (from error):', rateLimitMessage);
        setError(rateLimitMessage);
      } else {
        setError('Terjadi kesalahan. Silakan coba lagi.');
      }
      
      setLoading(false);
    }
  };
  
  return (
    <div className="login-container">
      <div className="login-background">
        <div className="login-overlay" />
      </div>
      
      <div className="login-content">
        <Card 
          className="login-card fade-in"
          variant="borderless"
        >
          {/* Logo & Title Section */}
          <div className="login-header">
            <div className="login-logo">
              <SafetyOutlined style={{ fontSize: '48px', color: '#ffffff' }} />
            </div>
            <Title level={2} style={{ margin: '16px 0 8px 0', color: '#000000', fontFamily: 'SF Pro Display, sans-serif', fontWeight: 700 }}>
              Factory Inventory System
            </Title>
            <Text type="secondary" style={{ fontSize: '15px', fontFamily: 'SF Pro Text, sans-serif', color: '#666666' }}>
              Sistem Manajemen Inventaris Pabrik
            </Text>
          </div>
          
          <Divider style={{ margin: '24px 0' }} />
          
          {/* Error Alert */}
          {error && (
            <Alert 
              message="Login Gagal" 
              description={error}
              type="error" 
              showIcon 
              closable
              onClose={() => setError('')}
              style={{ marginBottom: 24 }} 
              className="login-alert"
            />
          )}
          
          {/* Login Form */}
          <Form
            form={form}
            name="login"
            onFinish={handleSubmit}
            layout="vertical"
            size="large"
            initialValues={{ remember: true, factory_id: 1 }}
          >
            <Form.Item
              label="Username"
              name="username"
              rules={[
                { required: true, message: 'Silakan masukkan username!' },
                { min: 3, message: 'Username minimal 3 karakter' }
              ]}
            >
              <Input 
                prefix={<UserOutlined style={{ color: '#bfbfbf' }} />} 
                placeholder="Masukkan username Anda" 
                autoComplete="username"
              />
            </Form.Item>
            
            <Form.Item
              label="Password"
              name="password"
              rules={[
                { required: true, message: 'Silakan masukkan password!' },
                { min: 6, message: 'Password minimal 6 karakter' }
              ]}
            >
              <Input.Password 
                prefix={<LockOutlined style={{ color: '#bfbfbf' }} />} 
                placeholder="Masukkan password Anda" 
                autoComplete="current-password"
              />
            </Form.Item>
            
            <Form.Item name="remember" valuePropName="checked" style={{ marginBottom: 16 }}>
              <Checkbox>Ingat saya</Checkbox>
            </Form.Item>
            
            <Form.Item style={{ marginBottom: 0 }}>
              <Button 
                type="primary" 
                htmlType="submit" 
                loading={loading}
                icon={<LoginOutlined />}
                block
                size="large"
                className="login-button"
              >
                {loading ? 'Memproses...' : 'Masuk'}
              </Button>
            </Form.Item>
          </Form>
          
          <Divider style={{ margin: '24px 0' }} />
          
          {/* Footer */}
          <div className="login-footer">
            <div style={{ textAlign: 'center' }}>
              <Text type="secondary" style={{ fontSize: '13px' }}>
                © 2025 Factory Inventory System. All rights reserved.
              </Text>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default Login;