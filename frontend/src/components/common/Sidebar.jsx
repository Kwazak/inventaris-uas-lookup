import React, { useState, useMemo, useEffect } from 'react';
import { Layout, Menu, Button } from 'antd';
import { useNavigate, useLocation } from 'react-router-dom';
import './Sidebar.css';
import {
  // Icons temporarily disabled for alignment fix
  // Speed as DashboardOutlined,
  // Inbox as InboxOutlined,
  // ShoppingBag as ShoppingOutlined,
  // People as TeamOutlined,
  // Description as FileTextOutlined,
  // Settings as SettingOutlined,
  // Apps as AppstoreOutlined,
  // ShoppingCart as ShoppingCartOutlined,
  // Build as ToolOutlined,
  // Store as ShopOutlined,
  // BarChart as BarChartOutlined,
  // Person as UserOutlined,
  // SwapHoriz as SwapOutlined,
  // Undo as RollbackOutlined,
  // Storage as DatabaseOutlined,
  // PlayCircle as PlayCircleOutlined,
  // Science as ExperimentOutlined,
  MenuOpen as MenuFoldOutlined,
  Menu as MenuUnfoldOutlined,
} from '@mui/icons-material';
import { useAuth } from '../../hooks/useAuth';
import { useTheme } from '../../context/ThemeContext';
import { useFactory } from '../../context/FactoryContext';
import { hasFeature } from '../../services/api';

const { Sider } = Layout;

const Sidebar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { themeConfig } = useTheme();
  const { selectedFactory } = useFactory();
  const [collapsed, setCollapsed] = useState(true); // Default collapsed (icon only)
  const [openKeys, setOpenKeys] = useState(getInitialOpenKeys());
  const [features, setFeatures] = useState({
    customers: false,  // Hide by default, show only if API confirms
    salesOrders: false // Hide by default, show only if API confirms
  });
  const [featuresLoaded, setFeaturesLoaded] = useState(false);
  
  // Handle toggle button click
  const toggleSidebar = () => {
    const newCollapsed = !collapsed;
    setCollapsed(newCollapsed);
    // Dispatch event untuk Layout bisa adjust margin
    window.dispatchEvent(new CustomEvent('sidebar-toggle', { detail: { collapsed: newCollapsed } }));
  };
  
  // Load features on mount and when factory changes
  useEffect(() => {
    let mounted = true;
    const loadFeatures = async () => {
      setFeaturesLoaded(false);
      try {
        const hasCustomers = await hasFeature('customers');
        const hasSalesOrders = await hasFeature('sales-orders');
        console.log('🔍 Features loaded:', { hasCustomers, hasSalesOrders });
        if (!mounted) return;
        setFeatures({
          customers: hasCustomers,
          salesOrders: hasSalesOrders
        });
      } catch (error) {
        console.error('❌ Error loading features:', error);
        // On error, keep them hidden
        if (!mounted) return;
        setFeatures({
          customers: false,
          salesOrders: false
        });
      } finally {
        if (mounted) setFeaturesLoaded(true);
      }
    };
    
    loadFeatures();
    
    // Listen for factory changes
    const handleFactoryChange = () => {
      loadFeatures();
    };
    
    window.addEventListener('factory-changed', handleFactoryChange);
    return () => { mounted = false; window.removeEventListener('factory-changed', handleFactoryChange); };
  }, []);
  
  function getInitialOpenKeys() {
    const path = location.pathname;
    if (path.startsWith('/inventory')) return ['/inventory'];
    if (path.startsWith('/management')) return ['/management'];
    if (path.startsWith('/transactions')) return ['/transactions'];
    if (path.startsWith('/qc')) return ['/qc'];
    return [];
  }
  
  // Build menu items based on user role
  const menuItems = useMemo(() => {
    console.log('🏭 Selected Factory:', selectedFactory);
    
    // Base menu items
    const baseMenuItems = [
      {
        key: '/dashboard',
        // icon: <DashboardOutlined />,
        label: 'Dashboard',
      },
      {
        key: '/inventory',
        // icon: <InboxOutlined />,
        label: 'Inventaris',
        children: [
          {
            key: '/inventory/materials',
            // icon: <AppstoreOutlined />,
            label: 'Bahan Baku',
          },
          {
            key: '/inventory/products',
            // icon: <ShopOutlined />,
            label: 'Produk',
          },
          // Semi-Finished Goods - Only for Factory 1
          ...(selectedFactory === 1 ? [{
            key: '/inventory/semi-finished-goods',
            // icon: <ToolOutlined />,
            label: 'Semi-Finished Goods',
          }] : []),
          {
            key: '/inventory/stock-logs',
            // icon: <BarChartOutlined />,
            label: 'Log Stok',
          },
        ],
      },
      {
        key: '/management',
        // icon: <SettingOutlined />,
        label: 'Manajemen',
        children: [
          {
            key: '/management/bom',
            // icon: <ToolOutlined />,
            label: 'Bill of Materials',
          },
          {
            key: '/management/suppliers',
            // icon: <ShoppingCartOutlined />,
            label: 'Pemasok',
          },
          // Customers - Only show if available (Factory 2 only)
          ...(featuresLoaded && features.customers ? [{
            key: '/management/customers',
            // icon: <TeamOutlined />,
            label: 'Pelanggan',
          }] : []),
        ],
      },
      {
        key: '/transactions',
        // icon: <FileTextOutlined />,
        label: 'Transaksi',
        children: [
          {
            key: '/transactions/purchase-orders',
            // icon: <ShoppingCartOutlined />,
            label: 'Pesanan Pembelian',
          },
          // Work Orders - For Factory 1 only OR Super Admin viewing all
          ...(selectedFactory === 1 ? [{
            key: '/transactions/work-orders',
            // icon: <ToolOutlined />,
            label: 'Pesanan Produksi',
          }] : selectedFactory === null ? [{
            key: '/transactions/work-orders',
            // icon: <ToolOutlined />,
            label: 'Pesanan Produksi (F1)',
          }] : []),
          // Assembly Orders - For Factory 2 only OR Super Admin viewing all
          ...(selectedFactory === 2 ? [{
            key: '/transactions/assembly-orders',
            // icon: <ToolOutlined />,
            label: 'Pesanan Perakitan',
          }] : selectedFactory === null ? [{
            key: '/transactions/assembly-orders',
            // icon: <ToolOutlined />,
            label: 'Pesanan Perakitan (F2)',
          }] : []),
          // Sales Orders - Only show if available (Factory 2 only)
          ...(featuresLoaded && features.salesOrders ? [{
            key: '/transactions/sales-orders',
            // icon: <ShoppingOutlined />,
            label: 'Pesanan Penjualan',
          }] : []),
        ],
      },
      {
        key: '/qc/quality-control',
        // icon: <ExperimentOutlined />,
        label: 'Quality Control',
      },
      {
        key: '/inter-factory-transfers',
        // icon: <SwapOutlined />,
        label: 'Inter-Factory Transfers',
      },
    ];
    
    // Add "Returns Management" (combines Returns from F2 and Return to Supplier)
    baseMenuItems.push({
      key: '/returns-management',
      // icon: <RollbackOutlined />,
      label: 'Returns Management',
    });
    
    // Add "Video Tutorials" for all users
    baseMenuItems.push({
      key: '/video-tutorials',
      // icon: <PlayCircleOutlined />,
      label: 'Video Tutorials',
    });
    
    // Viewer role: Only show Dashboard
    if (user?.role === 'viewer' || user?.role_name === 'viewer') {
      return [
        {
          key: '/dashboard',
          // icon: <DashboardOutlined />,
          label: 'Dashboard',
        }
      ];
    }
    
    // Staff/Manager/Admin: Show all base menus
    const items = [...baseMenuItems];
    
    // Add User Management menu for admin users only
    // Support both old user.role (string) and new user.role_name (from RBAC)
    if (user?.role === 'admin' || user?.role === 'superadmin' || user?.role_name === 'admin' || user?.role_name === 'superadmin') {
      items.push({
        key: '/admin',
        // icon: <UserOutlined />,
        label: 'Admin Management',
      });
      
      // Add Database Backup menu
      items.push({
        key: '/backup',
        // icon: <DatabaseOutlined />,
        label: 'Database Backup',
      });
    }
    
    return items;
  }, [user?.role, user?.role_name, features, featuresLoaded, selectedFactory]);
  
  const handleMenuClick = ({ key }) => {
    console.log('✅ Menu clicked:', key);
    navigate(key);
  };
  
  const handleOpenChange = (keys) => {
    setOpenKeys(keys);
  };
  
  const getSelectedKeys = () => {
    return [location.pathname];
  };
  
  return (
    <Sider 
      trigger={null} 
      collapsible 
      collapsed={collapsed}
      collapsedWidth={64}
      width={220}
      className="hover-sidebar"
      style={{
        overflow: 'visible',
        height: '100vh',
        boxShadow: themeConfig?.customColors?.shadow || '2px 0 8px rgba(0,0,0,0.15)',
        background: themeConfig?.customColors?.siderBg || '#001529'
      }}
    >
      <div className="logo" style={{
        height: 64,
        display: 'flex',
        alignItems: 'center',
        justifyContent: collapsed ? 'center' : 'space-between',
        background: 'rgba(255, 255, 255, 0.1)',
        margin: 0,
        padding: collapsed ? '0' : '0 16px',
        borderRadius: 0,
        fontSize: collapsed ? '14px' : '16px',
        fontWeight: 'bold',
        color: themeConfig?.customColors?.siderText || '#ffffff',
        transition: 'all 0.2s'
      }}>
        {collapsed ? (
          <Button 
            type="text" 
            icon={<MenuUnfoldOutlined style={{ fontSize: '20px', color: '#ffffff' }} />}
            onClick={toggleSidebar}
            style={{ border: 'none', background: 'transparent' }}
          />
        ) : (
          <>
            <span>🏭 Factory Inventory</span>
            <Button 
              type="text" 
              icon={<MenuFoldOutlined style={{ fontSize: '18px', color: '#ffffff' }} />}
              onClick={toggleSidebar}
              style={{ border: 'none', background: 'transparent' }}
            />
          </>
        )}
      </div>
      <Menu
        mode="inline"
        selectedKeys={getSelectedKeys()}
        openKeys={openKeys}
        onOpenChange={handleOpenChange}
        items={menuItems}
        onClick={handleMenuClick}
        theme="dark"
        style={{
          borderRight: 0,
          background: themeConfig?.customColors?.siderBg || '#001529'
        }}
      />
    </Sider>
  );
};

export default Sidebar;