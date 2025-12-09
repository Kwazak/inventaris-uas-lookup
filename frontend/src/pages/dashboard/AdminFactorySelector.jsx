import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Row, Col, Typography, Button, Statistic, Spin, message } from 'antd';
import { 
  Store as ShopOutlined, 
  Apps as AppstoreOutlined,
  ArrowForward as ArrowRightOutlined,
  Inbox as InboxOutlined
} from '@mui/icons-material';
import { useAuth } from '../../hooks/useAuth';
import { useFactory } from '../../context/FactoryContext';
import './AdminFactorySelector.css';

const { Title, Paragraph } = Typography;

const AdminFactorySelector = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { switchFactory: switchFactoryContext } = useFactory();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    factory1: null,
    factory2: null
  });
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  useEffect(() => {
    // Tunggu sampai user data loaded
    if (!user) {
      console.log('Waiting for user data...');
      return;
    }

    console.log('=== FACTORY SELECTOR DEBUG ===');
    console.log('User:', user);
    console.log('User role:', user.role);
    console.log('User role_name:', user.role_name);
    console.log('User factory_id:', user.factory_id);
    
    // Check: Harus role admin atau superadmin
    const isAdmin = user.role === 'admin' || user.role_name === 'admin' || user.role === 'superadmin';
    if (!isAdmin) {
      console.log('❌ User bukan admin, redirect ke dashboard');
      console.log('   user.role:', user.role);
      console.log('   user.role_name:', user.role_name);
      message.error('Anda tidak memiliki akses ke halaman ini');
      setTimeout(() => {
        navigate('/dashboard');
      }, 100);
      return;
    }
    
    console.log('✅ Admin access granted');
    setIsCheckingAuth(false);
    fetchAllStats();
  }, [user, navigate]);

  const fetchAllStats = async () => {
    try {
      setLoading(true);
      
      // TODO: Backend endpoint /factories/:id/stats belum ada
      // Sementara hardcode stats atau skip
      console.log('⚠️ Factory stats endpoint not implemented yet');
      
      setStats({
        factory1: {
          totalMaterials: 0,
          totalProducts: 0,
          totalPO: 0,
          totalWO: 0
        },
        factory2: {
          totalMaterials: 0,
          totalProducts: 0,
          totalPO: 0,
          totalWO: 0
        }
      });
      
    } catch (error) {
      console.error('Error fetching stats:', error);
      // Don't show error message since endpoint doesn't exist yet
    } finally {
      setLoading(false);
    }
  };

  const handleFactorySelect = async (factoryId) => {
    try {
      // Switch factory menggunakan context
      const success = await switchFactoryContext(factoryId);
      
      if (success) {
        message.success(`Beralih ke Pabrik ${factoryId}`);
        // Redirect ke dashboard
        navigate('/dashboard');
      }
    } catch (error) {
      message.error('Gagal beralih ke pabrik');
      console.error('Error switching factory:', error);
    }
  };

  // eslint-disable-next-line no-unused-vars
  const handleViewAll = async () => {
    try {
      // Switch ke view semua pabrik (factory_id = null)
      const success = await switchFactoryContext(null);
      
      if (success) {
        message.success('Beralih ke view semua pabrik');
        // Redirect ke dashboard
        navigate('/dashboard');
      }
    } catch (error) {
      message.error('Gagal beralih ke view semua pabrik');
      console.error('Error switching to all factories:', error);
    }
  };

  // Show loading while checking authentication
  if (isCheckingAuth) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100vh',
        flexDirection: 'column',
        gap: 16
      }}>
        <Spin size="large" />
        <span style={{ color: '#666' }}>Memeriksa autentikasi...</span>
      </div>
    );
  }

  if (loading) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100vh',
        flexDirection: 'column',
        gap: 16
      }}>
        <Spin size="large" />
        <span style={{ color: '#666' }}>Memuat data pabrik...</span>
      </div>
    );
  }

  return (
    <div className="factory-selector-container">
      <div className="factory-selector-header">
        <Title level={2} style={{ fontFamily: 'SF Pro Display, sans-serif', fontWeight: 700, color: '#ffffff' }}>
          <AppstoreOutlined style={{ color: '#ffffff' }} /> Pilih Pabrik
        </Title>
        <Paragraph type="secondary" style={{ fontFamily: 'SF Pro Text, sans-serif', fontSize: '16px', color: 'rgba(255, 255, 255, 0.7)' }}>
          Selamat datang, <strong style={{ color: '#ffffff' }}>{user?.full_name || user?.username}</strong>! 
          Pilih pabrik yang ingin Anda kelola.
        </Paragraph>
      </div>

      <Row gutter={[32, 32]} className="factory-cards-row" justify="center">
        {/* Factory 1 Card */}
        <Col xs={24} sm={24} md={12} lg={10}>
          <Card 
            className="factory-card factory-1-card"
            hoverable
            cover={
              <div className="factory-card-cover factory-1-gradient">
                <ShopOutlined className="factory-icon" />
                <Title level={3} style={{ margin: 0, color: 'white', fontFamily: 'SF Pro Display, sans-serif' }}>
                  Pabrik 1
                </Title>
              </div>
            }
          >
            <div className="factory-card-content">
              <Row gutter={16}>
                <Col span={12}>
                  <Statistic 
                    title="Material" 
                    value={stats.factory1?.materialCount || 0}
                    prefix={<InboxOutlined />}
                  />
                </Col>
                <Col span={12}>
                  <Statistic 
                    title="Produk" 
                    value={stats.factory1?.productCount || 0}
                    prefix={<ShopOutlined />}
                  />
                </Col>
              </Row>
              <Row gutter={16} style={{ marginTop: 16 }}>
                <Col span={12}>
                  <Statistic 
                    title="PO Aktif" 
                    value={stats.factory1?.activePOCount || 0}
                  />
                </Col>
                <Col span={12}>
                  <Statistic 
                    title="WO Aktif" 
                    value={stats.factory1?.activeWOCount || 0}
                  />
                </Col>
              </Row>
              <Button 
                type="primary" 
                size="large" 
                block 
                icon={<ArrowRightOutlined />}
                onClick={() => handleFactorySelect(1)}
                style={{ marginTop: 24 }}
                className="factory-select-btn"
              >
                Pilih Pabrik 1
              </Button>
            </div>
          </Card>
        </Col>

        {/* Factory 2 Card */}
        <Col xs={24} sm={24} md={12} lg={10}>
          <Card 
            className="factory-card factory-2-card"
            hoverable
            cover={
              <div className="factory-card-cover factory-2-gradient">
                <ShopOutlined className="factory-icon" />
                <Title level={3} style={{ margin: 0, color: 'white', fontFamily: 'SF Pro Display, sans-serif' }}>
                  Pabrik 2
                </Title>
              </div>
            }
          >
            <div className="factory-card-content">
              <Row gutter={16}>
                <Col span={12}>
                  <Statistic 
                    title="Material" 
                    value={stats.factory2?.materialCount || 0}
                    prefix={<InboxOutlined />}
                  />
                </Col>
                <Col span={12}>
                  <Statistic 
                    title="Produk" 
                    value={stats.factory2?.productCount || 0}
                    prefix={<ShopOutlined />}
                  />
                </Col>
              </Row>
              <Row gutter={16} style={{ marginTop: 16 }}>
                <Col span={12}>
                  <Statistic 
                    title="PO Aktif" 
                    value={stats.factory2?.activePOCount || 0}
                  />
                </Col>
                <Col span={12}>
                  <Statistic 
                    title="WO Aktif" 
                    value={stats.factory2?.activeWOCount || 0}
                  />
                </Col>
              </Row>
              <Button 
                type="primary" 
                size="large" 
                block 
                icon={<ArrowRightOutlined />}
                onClick={() => handleFactorySelect(2)}
                style={{ marginTop: 24 }}
                className="factory-select-btn"
              >
                Pilih Pabrik 2
              </Button>
            </div>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default AdminFactorySelector;
