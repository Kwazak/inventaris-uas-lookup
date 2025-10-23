/**
 * 📱 RESPONSIVE LAYOUT COMPONENT
 * ===========================================
 * Mobile-optimized layout wrapper dengan bottom navigation
 */

import React, { useState, useEffect } from 'react';
import { Layout, Menu, Drawer, Button, Badge, Avatar } from 'antd';
import {
  MenuOutlined,
  DashboardOutlined,
  ShoppingCartOutlined,
  ToolOutlined,
  FileSearchOutlined,
  UserOutlined,
  BellOutlined,
  MenuUnfoldOutlined,
  MenuFoldOutlined,
  HomeOutlined,
  InboxOutlined,
  SettingOutlined
} from '@ant-design/icons';
import { useNavigate, useLocation, Outlet } from 'react-router-dom';
import { useResponsive, useOnlineStatus } from '../../utils/mobileUtils';
import './ResponsiveLayout.css';

const { Header, Sider, Content } = Layout;

const ResponsiveLayout = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isMobile } = useResponsive();
  const isOnline = useOnlineStatus();
  
  const [mobileMenuVisible, setMobileMenuVisible] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  // Debug: Log responsive state
  useEffect(() => {
    console.log('📱 Responsive State:', {
      isMobile,
      width: window.innerWidth,
      height: window.innerHeight,
      breakpoint: window.innerWidth < 768 ? 'mobile' : window.innerWidth < 992 ? 'tablet' : 'desktop'
    });
  }, [isMobile]);

  // Auto-collapse sidebar on mobile
  useEffect(() => {
    if (isMobile) {
      setCollapsed(true);
    }
  }, [isMobile]);

  // Menu items configuration
  const menuItems = [
    {
      key: '/dashboard',
      icon: <DashboardOutlined />,
      label: 'Dashboard',
      onClick: () => navigate('/dashboard')
    },
    {
      key: 'inventory',
      icon: <InboxOutlined />,
      label: 'Inventory',
      children: [
        {
          key: '/inventory/materials',
          label: 'Materials',
          onClick: () => navigate('/inventory/materials')
        },
        {
          key: '/inventory/products',
          label: 'Products',
          onClick: () => navigate('/inventory/products')
        },
        {
          key: '/inventory/stock-logs',
          label: 'Stock Logs',
          onClick: () => navigate('/inventory/stock-logs')
        }
      ]
    },
    {
      key: 'transactions',
      icon: <ShoppingCartOutlined />,
      label: 'Transactions',
      children: [
        {
          key: '/transactions/purchase-orders',
          label: 'Purchase Orders',
          onClick: () => navigate('/transactions/purchase-orders')
        },
        {
          key: '/transactions/sales-orders',
          label: 'Sales Orders',
          onClick: () => navigate('/transactions/sales-orders')
        },
        {
          key: '/transactions/work-orders',
          label: 'Work Orders',
          onClick: () => navigate('/transactions/work-orders')
        }
      ]
    },
    {
      key: 'management',
      icon: <ToolOutlined />,
      label: 'Management',
      children: [
        {
          key: '/management/bom',
          label: 'BOM',
          onClick: () => navigate('/management/bom')
        },
        {
          key: '/management/customers',
          label: 'Customers',
          onClick: () => navigate('/management/customers')
        },
        {
          key: '/management/suppliers',
          label: 'Suppliers',
          onClick: () => navigate('/management/suppliers')
        }
      ]
    },
    {
      key: 'qc',
      icon: <FileSearchOutlined />,
      label: 'Quality Control',
      children: [
        {
          key: '/qc/inspections',
          label: 'Inspections',
          onClick: () => navigate('/qc/inspections')
        },
        {
          key: '/qc/standards',
          label: 'Standards',
          onClick: () => navigate('/qc/standards')
        }
      ]
    }
  ];

  // Bottom navigation items (mobile only)
  const bottomNavItems = [
    {
      key: '/dashboard',
      icon: <HomeOutlined style={{ fontSize: 20 }} />,
      label: 'Home'
    },
    {
      key: 'inventory',
      icon: <InboxOutlined style={{ fontSize: 20 }} />,
      label: 'Inventory'
    },
    {
      key: 'transactions',
      icon: <ShoppingCartOutlined style={{ fontSize: 20 }} />,
      label: 'Orders'
    },
    {
      key: 'qc',
      icon: <FileSearchOutlined style={{ fontSize: 20 }} />,
      label: 'QC'
    },
    {
      key: 'more',
      icon: <SettingOutlined style={{ fontSize: 20 }} />,
      label: 'More'
    }
  ];

  const handleBottomNavClick = (key) => {
    if (key === 'more') {
      setMobileMenuVisible(true);
    } else if (key.startsWith('/')) {
      navigate(key);
    } else {
      // Untuk grouped menu, buka drawer
      setMobileMenuVisible(true);
    }
  };
  
  // Keyboard navigation handler for bottom nav
  const handleBottomNavKeyPress = (event, key) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handleBottomNavClick(key);
    }
  };

  // Get current active menu
  const getCurrentActiveKey = () => {
    const path = location.pathname;
    // Check exact match first
    if (path === '/dashboard') return '/dashboard';
    
    // Check grouped menus
    if (path.startsWith('/inventory')) return 'inventory';
    if (path.startsWith('/transactions')) return 'transactions';
    if (path.startsWith('/management')) return 'management';
    if (path.startsWith('/qc')) return 'qc';
    
    return path;
  };

  return (
    <Layout className="responsive-layout">
      {/* Desktop Sidebar */}
      {!isMobile && (
        <Sider
          collapsible
          collapsed={collapsed}
          onCollapse={setCollapsed}
          breakpoint="lg"
          className="desktop-sider"
          width={250}
        >
          <div className="logo-container">
            <h2 style={{ color: 'white', margin: 0 }}>
              {collapsed ? 'FI' : 'Factory Inventory'}
            </h2>
          </div>
          <Menu
            theme="dark"
            mode="inline"
            selectedKeys={[location.pathname]}
            defaultOpenKeys={[getCurrentActiveKey()]}
            items={menuItems}
          />
        </Sider>
      )}

      <Layout>
        {/* Mobile/Tablet Header */}
        <Header className="responsive-header">
          {isMobile && (
            <Button
              type="text"
              icon={<MenuOutlined style={{ fontSize: 20, color: 'white' }} />}
              onClick={() => setMobileMenuVisible(true)}
              className="mobile-menu-trigger"
            />
          )}
          
          {!isMobile && (
            <Button
              type="text"
              icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => setCollapsed(!collapsed)}
              style={{ fontSize: 16, color: 'white' }}
            />
          )}

          <div className="header-title">
            <h3 style={{ margin: 0, color: 'white' }}>
              {isMobile ? 'FI' : 'Factory Inventory'}
            </h3>
          </div>

          <div className="header-actions">
            {/* Offline indicator */}
            {!isOnline && (
              <Badge status="error" text="Offline" style={{ color: 'white' }} />
            )}
            
            {/* Notifications */}
            <Badge count={5} size="small">
              <BellOutlined style={{ fontSize: 20, color: 'white', cursor: 'pointer' }} />
            </Badge>
            
            {/* User avatar */}
            <Avatar icon={<UserOutlined />} style={{ cursor: 'pointer' }} />
          </div>
        </Header>

        {/* Main Content */}
        <Content className={`responsive-content ${isMobile ? 'mobile-content' : ''}`}>
          <Outlet />
        </Content>

        {/* Mobile Bottom Navigation */}
        {isMobile && (
          <nav className="bottom-navigation" role="navigation" aria-label="Mobile primary navigation">
            {bottomNavItems.map(item => (
              <div
                key={item.key}
                className={`bottom-nav-item ${getCurrentActiveKey() === item.key ? 'active' : ''}`}
                onClick={() => handleBottomNavClick(item.key)}
                onKeyPress={(e) => handleBottomNavKeyPress(e, item.key)}
                role="button"
                tabIndex={0}
                aria-label={`Navigate to ${item.label}`}
                aria-current={getCurrentActiveKey() === item.key ? 'page' : undefined}
              >
                <div className="bottom-nav-icon" aria-hidden="true">{item.icon}</div>
                <div className="bottom-nav-label">{item.label}</div>
              </div>
            ))}
          </nav>
        )}

        {/* Mobile Menu Drawer */}
        <Drawer
          title="Menu"
          placement="left"
          onClose={() => setMobileMenuVisible(false)}
          open={mobileMenuVisible}
          width={isMobile ? '80%' : 320}
          className="mobile-menu-drawer"
        >
          <Menu
            mode="inline"
            selectedKeys={[location.pathname]}
            defaultOpenKeys={[getCurrentActiveKey()]}
            items={menuItems}
            onClick={() => setMobileMenuVisible(false)}
          />
        </Drawer>
      </Layout>
    </Layout>
  );
};

export default ResponsiveLayout;
