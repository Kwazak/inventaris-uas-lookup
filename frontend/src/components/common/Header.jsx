import React, { useState, useEffect } from 'react';
import { Layout, Typography, Dropdown, Avatar, Space, Button, Badge, Drawer, Form, Input, message, Radio, Tag, List, Empty, Spin } from 'antd';
import { 
  Person as UserOutlined, 
  Logout as LogoutOutlined,
  Notifications as BellOutlined,
  Settings as SettingOutlined,
  Home as HomeOutlined,
  Store as ShopOutlined,
  Wifi as WifiOutlined,
  WifiOff as DisconnectOutlined,
  CheckCircle as CheckCircleOutlined,
  Info as InfoCircleOutlined,
  Warning as WarningOutlined,
  Cancel as CloseCircleOutlined
} from '@mui/icons-material';
import { useAuth } from '../../hooks/useAuth';
import { useTheme } from '../../context/ThemeContext';
import { getRoleText } from '../../utils/helpers';
import { getCurrentFactory, getFactoryInfo } from '../../services/api';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { useNavigate } from 'react-router-dom';
import FactorySelector from '../FactorySelector';
import { BUILD_VERSION } from '../../version';
import api from '../../services/api';
import './Header.css';

const { Header: AntHeader } = Layout;
const { Title } = Typography;

const Header = () => {
  const { user, logout } = useAuth();
  const { currentTheme, changeTheme, themeConfig } = useTheme();
  const { isOnline, wasOffline, queueStats } = useOnlineStatus();
  const navigate = useNavigate();
  const [profileDrawerOpen, setProfileDrawerOpen] = useState(false);
  const [settingsDrawerOpen, setSettingsDrawerOpen] = useState(false);
  const [notificationDrawerOpen, setNotificationDrawerOpen] = useState(false);
  const [currentFactory, setCurrentFactory] = useState(getCurrentFactory());
  // eslint-disable-next-line no-unused-vars
  const [factoryInfo, setFactoryInfo] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [loadingNotifications, setLoadingNotifications] = useState(false);
  const [form] = Form.useForm();
  
  // Fetch notifications from backend
  const fetchNotifications = async () => {
    try {
      setLoadingNotifications(true);
      const response = await api.get('/notifications', {
        params: { limit: 20 }
      });
      
      if (response.data?.notifications) {
        setNotifications(response.data.notifications);
      }
    } catch (error) {
      console.error('Error fetching notifications:', error);
      // Jangan tampilkan error message agar tidak mengganggu UX
    } finally {
      setLoadingNotifications(false);
    }
  };
  
  // Fetch notifications on mount and every 5 minutes
  useEffect(() => {
    if (user) {
      fetchNotifications();
      
      // Refresh notifications every 5 minutes
      const interval = setInterval(fetchNotifications, 5 * 60 * 1000);
      
      return () => clearInterval(interval);
    }
  }, [user]);
  
  // Show message when connection status changes
  useEffect(() => {
    if (wasOffline) {
      message.success('Connection restored! You are back online.', 3);
    }
  }, [wasOffline]);
  
  useEffect(() => {
    if (!isOnline) {
      message.warning('You are offline. Some features may be limited.', 5);
    }
  }, [isOnline]);
  
  // Load factory info on mount and when factory changes
  useEffect(() => {
    const loadFactoryInfo = async () => {
      const info = await getFactoryInfo();
      setFactoryInfo(info);
    };
    
    loadFactoryInfo();
  }, [currentFactory]);
  
  // Listen for factory changes
  useEffect(() => {
    const handleFactoryChange = () => {
      setCurrentFactory(getCurrentFactory());
    };
    
    window.addEventListener('factory-changed', handleFactoryChange);
    return () => window.removeEventListener('factory-changed', handleFactoryChange);
  }, []);
  const getFactoryBadge = () => {
    const isFactory1 = currentFactory === 1;
    return (
      <Tag 
        icon={isFactory1 ? <HomeOutlined /> : <ShopOutlined />}
        color={isFactory1 ? 'blue' : 'green'}
        style={{ 
          margin: 0, 
          fontSize: '13px', 
          padding: '4px 12px',
          fontWeight: 500,
          borderRadius: '6px'
        }}
      >
        {isFactory1 ? 'F1: Manufacturing' : 'F2: Retail'}
      </Tag>
    );
  };
  
  const handleMenuClick = ({ key }) => {
    switch (key) {
      case 'profile':
        setProfileDrawerOpen(true);
        break;
      case 'settings':
        setSettingsDrawerOpen(true);
        break;
      default:
        break;
    }
  };
  
  const handleNotificationClick = () => {
    setNotificationDrawerOpen(true);
    // Refresh notifications when drawer opens
    fetchNotifications();
  };
  
  const handleMarkAsRead = async (id) => {
    try {
      // Update local state immediately for better UX
      setNotifications(notifications.map(notif => 
        notif.id === id ? { ...notif, read: true } : notif
      ));
      
      // Call backend to mark as read (optional, for future persistence)
      await api.put(`/notifications/${id}/read`);
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };
  
  const handleMarkAllAsRead = () => {
    setNotifications(notifications.map(notif => ({ ...notif, read: true })));
  };
  
  const handleNotificationItemClick = (notification) => {
    // Mark as read
    handleMarkAsRead(notification.id);
    
    // Navigate to link if exists
    if (notification.link) {
      navigate(notification.link);
      setNotificationDrawerOpen(false);
    }
  };
  
  const unreadCount = notifications.filter(n => !n.read).length;
  
  const handleProfileSubmit = async (values) => {
    try {
      // TODO: Implementasi API update profile
      console.log('Update profile:', values);
      message.success('Profile berhasil diupdate');
      setProfileDrawerOpen(false);
    } catch (error) {
      message.error('Gagal mengupdate profile');
    }
  };
  
  const handleSettingsSubmit = async (values) => {
    try {
      // TODO: Implementasi API update settings
      console.log('Update settings:', values);
      message.success('Pengaturan berhasil disimpan');
      setSettingsDrawerOpen(false);
    } catch (error) {
      message.error('Gagal menyimpan pengaturan');
    }
  };
  
  const userMenuItems = [
    {
      key: 'profile',
      icon: <UserOutlined />,
      label: 'Profile',
      onClick: () => handleMenuClick({ key: 'profile' })
    },
    {
      key: 'settings',
      icon: <SettingOutlined />,
      label: 'Pengaturan',
      onClick: () => handleMenuClick({ key: 'settings' })
    },
    {
      type: 'divider'
    },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: 'Keluar',
      onClick: logout,
      danger: true
    }
  ];
  
  return (
    <AntHeader 
      className="site-header"
      style={{ 
        padding: '0 24px', 
        background: themeConfig?.customColors?.headerBg || '#ffffff', 
        display: 'flex', 
        justifyContent: 'space-between',
        alignItems: 'center',
        boxShadow: themeConfig?.customColors?.shadow || '0 2px 8px rgba(0,0,0,0.06)',
        position: 'sticky',
        top: 0,
        zIndex: 100,
        height: '64px',
        width: '100%'
      }}
    >
      <Space size="middle">
        <Title level={4} style={{ margin: 0, color: themeConfig?.token?.colorPrimary || '#1890ff', fontWeight: 600 }}>
          PROS {BUILD_VERSION}
        </Title>
      </Space>
      
      <Space size="large">
        {/* Offline/Online Indicator with Queue Stats */}
        {!isOnline && (
          <Badge count={queueStats.pending} offset={[-5, 5]}>
            <Tag 
              icon={<DisconnectOutlined />}
              color="red"
              style={{ 
                margin: 0, 
                fontSize: '13px', 
                padding: '4px 12px',
                fontWeight: 500,
                borderRadius: '6px',
                animation: 'pulse 2s infinite'
              }}
            >
              Offline Mode
              {queueStats.pending > 0 && ` (${queueStats.pending} queued)`}
            </Tag>
          </Badge>
        )}
        
        {isOnline && queueStats.pending > 0 && (
          <Badge count={queueStats.pending} offset={[-5, 5]}>
            <Tag 
              icon={<WifiOutlined spin />}
              color="orange"
              style={{ 
                margin: 0, 
                fontSize: '13px', 
                padding: '4px 12px',
                fontWeight: 500,
                borderRadius: '6px'
              }}
            >
              Syncing...
            </Tag>
          </Badge>
        )}
        
        {isOnline && queueStats.pending === 0 && (
          <Tag 
            icon={<WifiOutlined />}
            color="green"
            style={{ 
              margin: 0, 
              fontSize: '13px', 
              padding: '4px 12px',
              fontWeight: 500,
              borderRadius: '6px'
            }}
          >
            Online
          </Tag>
        )}
        
        {/* Factory Indicator Badge */}
        {getFactoryBadge()}
        
        {/* Factory Selector - Only visible for super admin */}
        <FactorySelector compact />
        
        <Badge 
          count={unreadCount} 
          size="small"
          offset={[-2, 2]}
          style={{ 
            boxShadow: '0 0 0 1px #fff'
          }}
        >
          <Button 
            type="text" 
            icon={<BellOutlined />} 
            size="large"
            onClick={handleNotificationClick}
            style={{ 
              fontSize: '18px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          />
        </Badge>
        
        <Dropdown 
          menu={{ items: userMenuItems }} 
          placement="bottomRight"
          arrow
          trigger={['click']}
        >
          <Space 
            style={{ 
              cursor: 'pointer',
              padding: '8px 12px',
              borderRadius: '8px',
              transition: 'background-color 0.2s ease'
            }}
            size={12}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f5f5f5'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
          >
            <Avatar 
              size={40}
              icon={<UserOutlined />} 
              style={{ 
                backgroundColor: '#1890ff',
                boxShadow: '0 2px 4px rgba(24,144,255,0.2)'
              }}
            />
            <div style={{ textAlign: 'left' }}>
              <div style={{ fontWeight: 500, fontSize: '14px', lineHeight: '20px' }}>{user?.full_name}</div>
              <div style={{ fontSize: '12px', color: '#8c8c8c', lineHeight: '16px' }}>@{user?.username}</div>
            </div>
          </Space>
        </Dropdown>
      </Space>

      {/* Profile Drawer */}
      <Drawer
        title="Profile Saya"
        placement="right"
        onClose={() => setProfileDrawerOpen(false)}
        open={profileDrawerOpen}
        width={400}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleProfileSubmit}
          initialValues={{
            username: user?.username,
            full_name: user?.full_name,
            email: user?.email || '',
            role: getRoleText(user?.role)
          }}
        >
          <Form.Item label="Username" name="username">
            <Input disabled />
          </Form.Item>
          
          <Form.Item label="Role" name="role">
            <Input disabled />
          </Form.Item>
          
          <Form.Item 
            label="Nama Lengkap" 
            name="full_name"
            rules={[{ required: true, message: 'Nama lengkap wajib diisi' }]}
          >
            <Input />
          </Form.Item>
          
          <Form.Item 
            label="Email" 
            name="email"
            rules={[
              { type: 'email', message: 'Format email tidak valid' }
            ]}
          >
            <Input />
          </Form.Item>
          
          <Form.Item label="Password Baru" name="new_password">
            <Input.Password placeholder="Kosongkan jika tidak ingin mengubah" />
          </Form.Item>
          
          <Form.Item 
            label="Konfirmasi Password" 
            name="confirm_password"
            dependencies={['new_password']}
            rules={[
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('new_password') === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error('Password tidak sama'));
                },
              }),
            ]}
          >
            <Input.Password placeholder="Ulangi password baru" />
          </Form.Item>
          
          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit">
                Simpan Perubahan
              </Button>
              <Button onClick={() => setProfileDrawerOpen(false)}>
                Batal
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Drawer>

      {/* Notification Drawer */}
      <Drawer
        title={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>Notifikasi</span>
            {unreadCount > 0 && (
              <Button type="link" size="small" onClick={handleMarkAllAsRead}>
                Tandai Semua Dibaca
              </Button>
            )}
          </div>
        }
        placement="right"
        onClose={() => setNotificationDrawerOpen(false)}
        open={notificationDrawerOpen}
        width={400}
      >
        {loadingNotifications ? (
          <div style={{ textAlign: 'center', padding: '40px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
            <Spin size="large" />
            <span style={{ color: '#666' }}>Memuat notifikasi...</span>
          </div>
        ) : notifications.length === 0 ? (
          <Empty 
            description="Tidak ada notifikasi"
            image={Empty.PRESENTED_IMAGE_SIMPLE}
          />
        ) : (
          <List
            dataSource={notifications}
            renderItem={(item) => {
              const getIcon = () => {
                switch (item.type) {
                  case 'success':
                    return <CheckCircleOutlined style={{ color: '#52c41a', fontSize: '20px' }} />;
                  case 'warning':
                    return <WarningOutlined style={{ color: '#faad14', fontSize: '20px' }} />;
                  case 'error':
                    return <CloseCircleOutlined style={{ color: '#ff4d4f', fontSize: '20px' }} />;
                  default:
                    return <InfoCircleOutlined style={{ color: '#1890ff', fontSize: '20px' }} />;
                }
              };

              return (
                <List.Item
                  style={{
                    backgroundColor: item.read ? 'transparent' : '#f0f5ff',
                    padding: '16px',
                    marginBottom: '8px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    border: item.read ? '1px solid #f0f0f0' : '1px solid #d6e4ff'
                  }}
                  onClick={() => handleNotificationItemClick(item)}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.1)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.boxShadow = 'none';
                  }}
                >
                  <List.Item.Meta
                    avatar={getIcon()}
                    title={
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontWeight: item.read ? 'normal' : 'bold' }}>
                          {item.title}
                        </span>
                        {!item.read && (
                          <Badge status="processing" />
                        )}
                      </div>
                    }
                    description={
                      <div>
                        <div style={{ marginBottom: '4px', color: '#595959' }}>{item.message}</div>
                        <div style={{ fontSize: '12px', color: '#8c8c8c' }}>
                          {item.time}
                          {item.category && (
                            <Tag size="small" style={{ marginLeft: '8px' }}>
                              {item.category}
                            </Tag>
                          )}
                        </div>
                      </div>
                    }
                  />
                </List.Item>
              );
            }}
          />
        )}
      </Drawer>

      {/* Settings Drawer */}
      <Drawer
        title="Pengaturan Aplikasi"
        placement="right"
        onClose={() => setSettingsDrawerOpen(false)}
        open={settingsDrawerOpen}
        width={400}
      >
        <Form
          layout="vertical"
          onFinish={handleSettingsSubmit}
        >
          <Form.Item label="Tema Aplikasi">
            <Radio.Group 
              value={currentTheme} 
              onChange={(e) => changeTheme(e.target.value)}
              style={{ width: '100%' }}
            >
              <Space direction="vertical" style={{ width: '100%' }}>
                <Radio value="light">
                  <Space>
                    <div style={{ 
                      width: 20, 
                      height: 20, 
                      borderRadius: 4, 
                      background: 'linear-gradient(135deg, #ffffff 50%, #1890ff 50%)',
                      border: '1px solid #d9d9d9'
                    }} />
                    <span><strong>Light</strong> - Tema terang klasik</span>
                  </Space>
                </Radio>
                <Radio value="darkNavy">
                  <Space>
                    <div style={{ 
                      width: 20, 
                      height: 20, 
                      borderRadius: 4, 
                      background: 'linear-gradient(135deg, #1e1e1e 50%, #1890ff 50%)',
                      border: '1px solid #3e3e42'
                    }} />
                    <span><strong>Dark Navy</strong> - Tema gelap seperti VS Code</span>
                  </Space>
                </Radio>
                <Radio value="beige">
                  <Space>
                    <div style={{ 
                      width: 20, 
                      height: 20, 
                      borderRadius: 4, 
                      background: 'linear-gradient(135deg, #faf8f3 50%, #8b7355 50%)',
                      border: '1px solid #d7ccc8'
                    }} />
                    <span><strong>Beige</strong> - Tema hangat dan nyaman</span>
                  </Space>
                </Radio>
              </Space>
            </Radio.Group>
          </Form.Item>
          
          <Form.Item label="Notifikasi">
            <Space direction="vertical" style={{ width: '100%' }}>
              <div style={{ fontSize: '12px', opacity: 0.6 }}>
                Pengaturan notifikasi akan tersedia dalam versi mendatang
              </div>
            </Space>
          </Form.Item>
          
          <Form.Item label="Info Aplikasi">
            <Space direction="vertical" style={{ width: '100%' }}>
              <div><strong>Nama:</strong> Factory Inventory System</div>
              <div><strong>Versi:</strong> 1.0.0</div>
              <div><strong>Tema Aktif:</strong> {currentTheme === 'light' ? 'Light' : currentTheme === 'darkNavy' ? 'Dark Navy' : 'Beige'}</div>
            </Space>
          </Form.Item>
          
          <Form.Item>
            <Button onClick={() => setSettingsDrawerOpen(false)}>
              Tutup
            </Button>
          </Form.Item>
        </Form>
      </Drawer>
    </AntHeader>
  );
};

export default Header;