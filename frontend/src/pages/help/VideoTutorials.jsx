import React, { useState } from 'react';
import {
  Card,
  Row,
  Col,
  Typography,
  Input,
  Select,
  Space,
  Tag,
  Modal,
  Divider,
  Empty
} from 'antd';
import {
  PlayCircle as PlayCircleFill,
  AccessTime as ClockFill,
  Person as PersonFill,
  FilterList as FunnelFill
} from '@mui/icons-material';

const { Title, Paragraph, Text } = Typography;
const { Search } = Input;
const { Option } = Select;

const VideoTutorials = () => {
  const [searchText, setSearchText] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);

  // Video tutorials data
  const videos = [
    {
      id: 1,
      title: 'Getting Started - Sistem Overview',
      description: 'Pengenalan sistem PROS, navigasi dasar, dan fitur-fitur utama',
      category: 'getting-started',
      duration: '10:30',
      level: 'Beginner',
      thumbnail: '/assets/thumbnails/getting-started.jpg',
      videoUrl: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
      instructor: 'Admin',
      tags: ['overview', 'dasar', 'navigasi']
    },
    {
      id: 2,
      title: 'Manajemen Bahan Baku',
      description: 'Cara mengelola bahan baku, menambah material, dan mengatur stok minimum',
      category: 'inventory',
      duration: '15:45',
      level: 'Beginner',
      thumbnail: '/assets/thumbnails/materials.jpg',
      videoUrl: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
      instructor: 'Admin',
      tags: ['inventory', 'materials', 'stock']
    },
    {
      id: 3,
      title: 'Manajemen Produk dan BOM',
      description: 'Membuat produk baru dan mengatur Bill of Materials (BOM)',
      category: 'inventory',
      duration: '20:15',
      level: 'Intermediate',
      thumbnail: '/assets/thumbnails/bom.jpg',
      videoUrl: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
      instructor: 'Admin',
      tags: ['products', 'bom', 'production']
    },
    {
      id: 4,
      title: 'Purchase Order - Pemesanan Bahan Baku',
      description: 'Cara membuat Purchase Order dan melacak status pemesanan',
      category: 'transaction',
      duration: '18:20',
      level: 'Beginner',
      thumbnail: '/assets/thumbnails/po.jpg',
      videoUrl: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
      instructor: 'Admin',
      tags: ['purchase', 'order', 'supplier']
    },
    {
      id: 5,
      title: 'Work Order - Pesanan Produksi',
      description: 'Membuat work order, memulai produksi, dan menyelesaikan pesanan',
      category: 'transaction',
      duration: '22:30',
      level: 'Intermediate',
      thumbnail: '/assets/thumbnails/wo.jpg',
      videoUrl: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
      instructor: 'Admin',
      tags: ['work order', 'production', 'manufacturing']
    },
    {
      id: 6,
      title: 'QC Inspection - Quality Control',
      description: 'Melakukan inspeksi kualitas, mencatat defect, dan mengelola standar QC',
      category: 'qc',
      duration: '25:10',
      level: 'Intermediate',
      thumbnail: '/assets/thumbnails/qc.jpg',
      videoUrl: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
      instructor: 'Admin',
      tags: ['qc', 'quality', 'inspection']
    },
    {
      id: 7,
      title: 'Inter-Factory Transfer',
      description: 'Transfer barang antar factory dan proses approve/receive',
      category: 'transaction',
      duration: '16:40',
      level: 'Intermediate',
      thumbnail: '/assets/thumbnails/transfer.jpg',
      videoUrl: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
      instructor: 'Admin',
      tags: ['transfer', 'factory', 'inventory']
    },
    {
      id: 8,
      title: 'Returns Management',
      description: 'Mengelola return dari factory 2 dan return ke supplier',
      category: 'transaction',
      duration: '19:25',
      level: 'Advanced',
      thumbnail: '/assets/thumbnails/returns.jpg',
      videoUrl: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
      instructor: 'Admin',
      tags: ['returns', 'defects', 'supplier']
    },
    {
      id: 9,
      title: 'User Management & Permissions',
      description: 'Mengelola user, roles, dan permissions dalam sistem',
      category: 'admin',
      duration: '14:50',
      level: 'Advanced',
      thumbnail: '/assets/thumbnails/users.jpg',
      videoUrl: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
      instructor: 'Admin',
      tags: ['admin', 'users', 'permissions']
    },
    {
      id: 10,
      title: 'Reports & Export Data',
      description: 'Cara menggunakan fitur export CSV dan PDF untuk semua laporan',
      category: 'reports',
      duration: '12:15',
      level: 'Beginner',
      thumbnail: '/assets/thumbnails/export.jpg',
      videoUrl: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
      instructor: 'Admin',
      tags: ['export', 'reports', 'csv', 'pdf']
    },
    {
      id: 11,
      title: 'Database Backup & Restore',
      description: 'Melakukan backup database dan restore dari backup file',
      category: 'admin',
      duration: '17:30',
      level: 'Advanced',
      thumbnail: '/assets/thumbnails/backup.jpg',
      videoUrl: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
      instructor: 'Admin',
      tags: ['backup', 'restore', 'database']
    },
    {
      id: 12,
      title: 'Troubleshooting & Tips',
      description: 'Solusi masalah umum dan tips menggunakan sistem dengan efektif',
      category: 'troubleshooting',
      duration: '21:45',
      level: 'All Levels',
      thumbnail: '/assets/thumbnails/tips.jpg',
      videoUrl: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
      instructor: 'Admin',
      tags: ['troubleshooting', 'tips', 'help']
    }
  ];

  const categories = [
    { value: 'all', label: 'All Categories' },
    { value: 'getting-started', label: 'Getting Started' },
    { value: 'inventory', label: 'Inventory Management' },
    { value: 'transaction', label: 'Transactions' },
    { value: 'qc', label: 'Quality Control' },
    { value: 'admin', label: 'Administration' },
    { value: 'reports', label: 'Reports' },
    { value: 'troubleshooting', label: 'Troubleshooting' }
  ];

  // Filter videos
  const filteredVideos = videos.filter(video => {
    const matchesSearch = video.title.toLowerCase().includes(searchText.toLowerCase()) ||
                         video.description.toLowerCase().includes(searchText.toLowerCase()) ||
                         video.tags.some(tag => tag.toLowerCase().includes(searchText.toLowerCase()));
    
    const matchesCategory = selectedCategory === 'all' || video.category === selectedCategory;
    
    return matchesSearch && matchesCategory;
  });

  const handleVideoClick = (video) => {
    setSelectedVideo(video);
    setModalVisible(true);
  };

  const getLevelColor = (level) => {
    switch(level) {
      case 'Beginner': return 'green';
      case 'Intermediate': return 'blue';
      case 'Advanced': return 'orange';
      default: return 'default';
    }
  };

  return (
    <div style={{ padding: '24px' }}>
      <Card>
        <Title level={2} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <PlayCircleFill style={{ fontSize: 28 }} /> Video Tutorials
        </Title>
        <Paragraph style={{ color: '#8c8c8c', marginBottom: 24 }}>
          Pelajari cara menggunakan sistem PROS melalui video tutorial yang mudah diikuti
        </Paragraph>

        {/* Search and Filter */}
        <Row gutter={16} style={{ marginBottom: 24 }}>
          <Col xs={24} sm={24} md={16}>
            <Search
              placeholder="Cari tutorial..."
              allowClear
              enterButton={<Search />}
              size="large"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
            />
          </Col>
          <Col xs={24} sm={24} md={8}>
            <Select
              size="large"
              style={{ width: '100%' }}
              placeholder="Filter by category"
              value={selectedCategory}
              onChange={setSelectedCategory}
              suffixIcon={<FunnelFill />}
            >
              {categories.map(cat => (
                <Option key={cat.value} value={cat.value}>
                  {cat.label}
                </Option>
              ))}
            </Select>
          </Col>
        </Row>

        <Divider />

        {/* Video Grid */}
        {filteredVideos.length === 0 ? (
          <Empty description="No tutorials found" />
        ) : (
          <Row gutter={[16, 16]}>
            {filteredVideos.map(video => (
              <Col xs={24} sm={12} md={8} lg={6} key={video.id}>
                <Card
                  hoverable
                  cover={
                    <div style={{ 
                      position: 'relative', 
                      paddingTop: '56.25%', 
                      background: '#f0f0f0',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      <PlayCircleFill 
                        style={{ 
                          fontSize: 48, 
                          color: '#1890ff',
                          position: 'absolute',
                          top: '50%',
                          left: '50%',
                          transform: 'translate(-50%, -50%)'
                        }} 
                      />
                    </div>
                  }
                  onClick={() => handleVideoClick(video)}
                >
                  <Card.Meta
                    title={
                      <div style={{ height: 48, overflow: 'hidden' }}>
                        {video.title}
                      </div>
                    }
                    description={
                      <div>
                        <Paragraph 
                          ellipsis={{ rows: 2 }} 
                          style={{ minHeight: 44, marginBottom: 8, fontSize: 12 }}
                        >
                          {video.description}
                        </Paragraph>
                        <Space direction="vertical" size={4} style={{ width: '100%' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <Text type="secondary" style={{ fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <ClockFill style={{ fontSize: 14 }} /> {video.duration}
                            </Text>
                            <Tag color={getLevelColor(video.level)} style={{ fontSize: 11 }}>
                              {video.level}
                            </Tag>
                          </div>
                        </Space>
                      </div>
                    }
                  />
                </Card>
              </Col>
            ))}
          </Row>
        )}
      </Card>

      {/* Video Modal */}
      <Modal
        title={selectedVideo?.title}
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={null}
        width={900}
        centered
      >
        {selectedVideo && (
          <div>
            <div style={{ position: 'relative', paddingBottom: '56.25%', height: 0, marginBottom: 16 }}>
              <iframe
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: '100%',
                  border: 'none'
                }}
                src={selectedVideo.videoUrl}
                title={selectedVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
            
            <Space style={{ marginBottom: 16, alignItems: 'center' }}>
              <Tag color={getLevelColor(selectedVideo.level)}>{selectedVideo.level}</Tag>
              <Text type="secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <ClockFill style={{ fontSize: 16 }} /> {selectedVideo.duration}
              </Text>
              <Text type="secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <PersonFill style={{ fontSize: 16 }} /> {selectedVideo.instructor}
              </Text>
            </Space>

            <Paragraph>{selectedVideo.description}</Paragraph>

            <Divider />

            <div>
              <Text strong>Tags: </Text>
              <Space wrap>
                {selectedVideo.tags.map(tag => (
                  <Tag key={tag}>{tag}</Tag>
                ))}
              </Space>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default VideoTutorials;
