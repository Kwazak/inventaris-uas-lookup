import React, { useState, useEffect } from 'react';
import {
  Card, Table, Button, Modal, Transfer, message, Tag, Space, Tabs,
  Descriptions, Switch, Divider, Alert, Spin, Select, Checkbox
} from 'antd';
import {
  Person as UserOutlined, Security as SafetyOutlined, Key as KeyOutlined, CheckCircle as CheckCircleOutlined,
  Cancel as CloseCircleOutlined, Edit as EditOutlined
} from '@mui/icons-material';
import api from '../../services/api';

const { TabPane } = Tabs;
const { Option } = Select;

const UserPermissions = () => {
  const [users, setUsers] = useState([]);
  const [permissions, setPermissions] = useState({});
  const [roles, setRoles] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [userPermissions, setUserPermissions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [customPermissions, setCustomPermissions] = useState({});

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [usersRes, permissionsRes, rolesRes] = await Promise.all([
        api.get('/rbac/users'),
        api.get('/rbac/permissions'),
        api.get('/rbac/roles')
      ]);

      setUsers(usersRes.data || []);
      setPermissions(permissionsRes.data || {});
      setRoles(rolesRes.data || []);
    } catch (error) {
      console.error('Error fetching data:', error);
      message.error('Gagal memuat data');
    } finally {
      setLoading(false);
    }
  };

  const handleManagePermissions = async (user) => {
    setLoading(true);
    try {
      const response = await api.get(`/rbac/users/${user.id}/permissions`);
      setSelectedUser(user);
      
      const data = response.data || {};
      setUserPermissions(data);
      
      // Build custom permissions map
      const customMap = {};
      data.custom_permissions?.forEach(cp => {
        customMap[cp.id] = cp.granted === 1 || cp.granted === true;
      });
      setCustomPermissions(customMap);
      
      setModalVisible(true);
    } catch (error) {
      console.error('Error fetching user permissions:', error);
      message.error('Gagal memuat permissions user');
    } finally {
      setLoading(false);
    }
  };

  const handlePermissionToggle = (permissionId, granted) => {
    setCustomPermissions(prev => ({
      ...prev,
      [permissionId]: granted
    }));
  };

  const handleSavePermissions = async () => {
    try {
      const permissionsArray = Object.entries(customPermissions).map(([permId, granted]) => ({
        permission_id: parseInt(permId),
        granted
      }));

      await api.put(`/rbac/users/${selectedUser.id}/permissions`, {
        permissions: permissionsArray
      });

      message.success('Permissions berhasil disimpan');
      setModalVisible(false);
      fetchData();
    } catch (error) {
      console.error('Error saving permissions:', error);
      message.error('Gagal menyimpan permissions');
    }
  };

  const columns = [
    {
      title: 'Username',
      dataIndex: 'username',
      key: 'username',
      render: (text, record) => (
        <Space>
          <UserOutlined />
          <strong>{text}</strong>
          {!record.is_active && <Tag color="red">Inactive</Tag>}
        </Space>
      )
    },
    {
      title: 'Full Name',
      dataIndex: 'full_name',
      key: 'full_name'
    },
    {
      title: 'Email',
      dataIndex: 'email',
      key: 'email'
    },
    {
      title: 'Role',
      dataIndex: 'role_display_name',
      key: 'role',
      render: (text, record) => (
        <Tag color="blue" icon={<SafetyOutlined />}>
          {text || record.role}
        </Tag>
      )
    },
    {
      title: 'Factory',
      dataIndex: 'role_factory_id',
      key: 'role_factory_id',
      render: (factoryId) => {
        if (factoryId === null) {
          return <Tag color="gold">All Factories</Tag>;
        } else if (factoryId === 1) {
          return <Tag color="blue">Factory 1</Tag>;
        } else if (factoryId === 2) {
          return <Tag color="green">Factory 2</Tag>;
        }
        return <Tag>Factory {factoryId}</Tag>;
      }
    },
    {
      title: 'Role Permissions',
      dataIndex: 'role_permissions_count',
      key: 'role_permissions',
      align: 'center',
      render: (count) => <Tag>{count || 0} permissions</Tag>
    },
    {
      title: 'Custom Permissions',
      dataIndex: 'custom_permissions_count',
      key: 'custom_permissions',
      align: 'center',
      render: (count) => (
        <Tag color={count > 0 ? 'orange' : 'default'}>
          {count > 0 ? `${count} custom` : 'None'}
        </Tag>
      )
    },
    {
      title: 'Action',
      key: 'action',
      align: 'center',
      render: (_, record) => (
        <Button
          type="primary"
          icon={<KeyOutlined />}
          onClick={() => handleManagePermissions(record)}
        >
          Manage Permissions
        </Button>
      )
    }
  ];

  const renderPermissionGroup = (resource, perms) => {
    return (
      <Card
        key={resource}
        size="small"
        title={
          <Space>
            <SafetyOutlined />
            <strong>{resource.replace(/_/g, ' ').toUpperCase()}</strong>
          </Space>
        }
        style={{ marginBottom: 12 }}
      >
        <Space direction="vertical" style={{ width: '100%' }}>
          {perms.map(perm => {
            const isRolePermission = userPermissions.role_permissions?.some(
              up => up.id === perm.id
            );
            const customValue = customPermissions[perm.id];
            const isCustom = customValue !== undefined;
            const isGranted = isCustom ? customValue : isRolePermission;

            return (
              <div
                key={perm.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '8px 12px',
                  background: isCustom ? '#fff7e6' : '#f5f5f5',
                  borderRadius: 4,
                  border: isCustom ? '1px solid #ffa940' : '1px solid #d9d9d9'
                }}
              >
                <Space>
                  {isGranted ? (
                    <CheckCircleOutlined style={{ color: '#52c41a' }} />
                  ) : (
                    <CloseCircleOutlined style={{ color: '#ff4d4f' }} />
                  )}
                  <div>
                    <div><strong>{perm.display_name}</strong></div>
                    <div style={{ fontSize: 12, color: '#666' }}>
                      {perm.description}
                    </div>
                  </div>
                </Space>
                <Space>
                  {isRolePermission && !isCustom && (
                    <Tag color="blue">From Role</Tag>
                  )}
                  {isCustom && (
                    <Tag color="orange">Custom Override</Tag>
                  )}
                  <Switch
                    checked={isGranted}
                    onChange={(checked) => handlePermissionToggle(perm.id, checked)}
                    checkedChildren="Granted"
                    unCheckedChildren="Denied"
                  />
                  {isCustom && (
                    <Button
                      size="small"
                      type="link"
                      danger
                      onClick={() => {
                        const newCustom = { ...customPermissions };
                        delete newCustom[perm.id];
                        setCustomPermissions(newCustom);
                      }}
                    >
                      Reset
                    </Button>
                  )}
                </Space>
              </div>
            );
          })}
        </Space>
      </Card>
    );
  };

  return (
    <div style={{ padding: 24 }}>
      <Card
        title={
          <Space>
            <KeyOutlined style={{ fontSize: 24 }} />
            <span>User Permission Management</span>
          </Space>
        }
        extra={
          <Button onClick={fetchData} loading={loading}>
            Refresh
          </Button>
        }
      >
        <Alert
          message="Custom RBAC System"
          description="Manage user permissions individually. You can grant or revoke specific permissions for each user, overriding their role's default permissions."
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
        />

        <Table
          dataSource={users}
          columns={columns}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10 }}
        />
      </Card>

      {/* Permission Management Modal */}
      <Modal
        title={
          <Space>
            <UserOutlined />
            <span>
              Manage Permissions: <strong>{selectedUser?.username}</strong>
            </span>
          </Space>
        }
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        onOk={handleSavePermissions}
        width={900}
        okText="Save Changes"
        cancelText="Cancel"
      >
        {selectedUser && (
          <>
            <Descriptions bordered size="small" column={2} style={{ marginBottom: 16 }}>
              <Descriptions.Item label="Username">{selectedUser.username}</Descriptions.Item>
              <Descriptions.Item label="Full Name">{selectedUser.full_name}</Descriptions.Item>
              <Descriptions.Item label="Email">{selectedUser.email}</Descriptions.Item>
              <Descriptions.Item label="Role">
                <Tag color="blue">{selectedUser.role_display_name || selectedUser.role}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Role Permissions">
                {selectedUser.role_permissions_count} permissions
              </Descriptions.Item>
              <Descriptions.Item label="Custom Overrides">
                <Tag color="orange">
                  {Object.keys(customPermissions).length} custom permissions
                </Tag>
              </Descriptions.Item>
            </Descriptions>

            <Alert
              message="Permission Override Rules"
              description={
                <ul style={{ marginBottom: 0, paddingLeft: 20 }}>
                  <li><strong>Role Permissions</strong>: Default permissions from user's role</li>
                  <li><strong>Custom Overrides</strong>: Grant or revoke specific permissions for this user only</li>
                  <li>Custom permissions will <strong>override</strong> role permissions</li>
                  <li>Click "Reset" to remove custom override and use role default</li>
                </ul>
              }
              type="warning"
              showIcon
              style={{ marginBottom: 16 }}
            />

            <Divider>Permissions by Resource</Divider>

            <div style={{ maxHeight: 500, overflowY: 'auto' }}>
              {permissions && Object.entries(permissions).map(([resource, perms]) =>
                renderPermissionGroup(resource, perms)
              )}
            </div>
          </>
        )}
      </Modal>
    </div>
  );
};

export default UserPermissions;
