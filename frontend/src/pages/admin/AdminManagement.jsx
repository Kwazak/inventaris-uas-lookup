import React, { useState, useEffect } from 'react';
import {
  Tabs,
  Table,
  Card,
  Button,
  Modal,
  Form,
  Input,
  Select,
  Switch,
  Space,
  Tag,
  Popconfirm,
  message,
  Row,
  Col,
  Statistic,
  Typography,
  Checkbox,
  Divider,
  Descriptions,
  Spin
} from 'antd';
import {
  Person as UserOutlined,
  Add as PlusOutlined,
  Edit as EditOutlined,
  Delete as DeleteOutlined,
  Search as SearchOutlined,
  Refresh as ReloadOutlined,
  Key as KeyOutlined,
  Security as SafetyOutlined,
  People as TeamOutlined
} from '@mui/icons-material';
import { userService } from '../../services';
import { storageService } from '../../services/storage';
import api from '../../services/api';
import { ActionTooltip } from '../../components/ui';
import axios from 'axios';

const { Option } = Select;
const { Title } = Typography;
const { TextArea } = Input;

/**
 * Admin Management Dashboard
 * Consolidated page for managing Users, Roles, and Permissions
 */
const AdminManagement = () => {
  // ============ USER MANAGEMENT STATE ============
  const [users, setUsers] = useState([]);
  const [userLoading, setUserLoading] = useState(false);
  const [userModalVisible, setUserModalVisible] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [stats, setStats] = useState(null);
  const [userForm] = Form.useForm();
  const [userPagination, setUserPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0
  });
  const [userFilters, setUserFilters] = useState({
    search: '',
    role: undefined,
    is_active: undefined
  });

  // ============ ROLE MANAGEMENT STATE ============
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState({});
  const [roleLoading, setRoleLoading] = useState(false);
  const [roleModalVisible, setRoleModalVisible] = useState(false);
  const [permissionModalVisible, setPermissionModalVisible] = useState(false);
  const [editingRole, setEditingRole] = useState(null);
  const [selectedRole, setSelectedRole] = useState(null);
  const [selectedPermissions, setSelectedPermissions] = useState([]);
  const [roleForm] = Form.useForm();

  // ============ USER PERMISSION STATE ============
  const [permLoading, setPermLoading] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [userPermissions, setUserPermissions] = useState([]);
  const [userPermModalVisible, setUserPermModalVisible] = useState(false);
  const [customPermissions, setCustomPermissions] = useState({});

  const API_BASE = `http://localhost:5001/api`;

  // ============ LOAD DATA ON MOUNT ============
  useEffect(() => {
    console.log('=== AdminManagement mounted ===');
    loadUsersData();
    loadRolesData();
    loadPermissions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Empty dependency - only run once on mount

  // Reload users when pagination or filters change
  useEffect(() => {
    if (userPagination.current > 1 || Object.keys(userFilters).length > 0) {
      loadUsersData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userPagination.current, userFilters]);

  // ============ USER MANAGEMENT FUNCTIONS ============
  const loadUsersData = async () => {
    console.log('=== loadUsersData called ===');
    setUserLoading(true);
    try {
      const params = {
        page: userPagination.current,
        limit: userPagination.pageSize,
        ...userFilters
      };
      
      console.log('Calling API with params:', params);
      const response = await userService.getUsers(params);
      console.log('Users response:', response);
      console.log('Users response.data:', response.data);
      console.log('First user:', response.data?.users?.[0]);
      
      const usersData = response.data.users || [];
      console.log('Setting users, count:', usersData.length);
      setUsers(usersData);
      setUserPagination({
        ...userPagination,
        total: response.data.total
      });

      // Calculate stats from loaded users
      const total = usersData.length;
      const active = usersData.filter(u => u.is_active === 1 || u.is_active === true).length;
      const inactive = usersData.filter(u => u.is_active === 0 || u.is_active === false).length;
      
      setStats({
        total,
        active,
        inactive
      });
      
      console.log('Stats calculated:', { total, active, inactive });
    } catch (error) {
      message.error('Failed to load users');
      console.error('Error:', error);
    } finally {
      setUserLoading(false);
    }
  };

  const handleUserTableChange = (newPagination) => {
    setUserPagination({
      current: newPagination.current,
      pageSize: newPagination.pageSize,
      total: userPagination.total
    });
  };

  const handleUserSearch = (value) => {
    setUserFilters({ ...userFilters, search: value });
    setUserPagination({ ...userPagination, current: 1 });
  };

  const handleUserRoleFilter = (value) => {
    setUserFilters({ ...userFilters, role: value });
    setUserPagination({ ...userPagination, current: 1 });
  };

  const handleUserStatusFilter = (value) => {
    setUserFilters({ ...userFilters, is_active: value });
    setUserPagination({ ...userPagination, current: 1 });
  };

  const handleCreateUser = () => {
    setEditingUser(null);
    userForm.resetFields();
    userForm.setFieldsValue({ is_active: true });
    setUserModalVisible(true);
  };

  const handleEditUser = (record) => {
    setEditingUser(record);
    const roleIds = record.assigned_roles && record.assigned_roles.length > 0
      ? record.assigned_roles.map(r => r.id)
      : (record.role_id ? [record.role_id] : []);
    
    userForm.setFieldsValue({
      username: record.username,
      full_name: record.full_name,
      email: record.email,
      role_ids: roleIds,
      is_active: record.is_active
    });
    setUserModalVisible(true);
  };

  const handleDeleteUser = async (userId) => {
    try {
      await userService.deleteUser(userId);
      message.success('User deleted successfully');
      loadUsersData();
    } catch (error) {
      message.error(error.response?.data?.message || 'Failed to delete user');
    }
  };

  const handleUserModalOk = async () => {
    try {
      const values = await userForm.validateFields();
      
      if (editingUser) {
        await userService.updateUser(editingUser.id, values);
        message.success('User updated successfully');
      } else {
        await userService.createUser(values);
        message.success('User created successfully');
      }
      
      setUserModalVisible(false);
      userForm.resetFields();
      loadUsersData();
    } catch (error) {
      message.error(error.response?.data?.message || 'Operation failed');
    }
  };

  // ============ ROLE MANAGEMENT FUNCTIONS ============
  const loadRolesData = async () => {
    setRoleLoading(true);
    try {
      const response = await axios.get(`${API_BASE}/rbac/roles`);
      if (response.data.success) {
        setRoles(response.data.data);
      }
    } catch (error) {
      message.error('Failed to fetch roles');
      console.error('Fetch roles error:', error);
    } finally {
      setRoleLoading(false);
    }
  };

  const loadPermissions = async () => {
    try {
      const response = await axios.get(`${API_BASE}/rbac/permissions`);
      if (response.data.success) {
        setPermissions(response.data.data);
      }
    } catch (error) {
      console.error('Fetch permissions error:', error);
    }
  };

  const getFactoryTag = (factoryId) => {
    if (factoryId === null) return <Tag color="gold">All Factories</Tag>;
    if (factoryId === 1) return <Tag color="blue">Factory 1</Tag>;
    if (factoryId === 2) return <Tag color="green">Factory 2</Tag>;
    return null;
  };

  const handleCreateRole = () => {
    setEditingRole(null);
    roleForm.resetFields();
    setRoleModalVisible(true);
  };

  const handleEditRole = (role) => {
    setEditingRole(role);
    roleForm.setFieldsValue({
      display_name: role.display_name,
      description: role.description
    });
    setRoleModalVisible(true);
  };

  const handleDeleteRole = async (roleId) => {
    try {
      const response = await axios.delete(`${API_BASE}/rbac/roles/${roleId}`);
      if (response.data.success) {
        message.success('Role deleted successfully');
        loadRolesData();
      }
    } catch (error) {
      message.error(error.response?.data?.message || 'Failed to delete role');
    }
  };

  const handleRoleModalOk = async () => {
    try {
      const values = await roleForm.validateFields();
      
      if (editingRole) {
        const response = await axios.put(
          `${API_BASE}/rbac/roles/${editingRole.id}`,
          values
        );
        if (response.data.success) {
          message.success('Role updated successfully');
        }
      } else {
        const roleData = {
          name: values.display_name.toLowerCase().replace(/\s+/g, '_'),
          display_name: values.display_name,
          description: values.description
        };
        const response = await axios.post(`${API_BASE}/rbac/roles`, roleData);
        if (response.data.success) {
          message.success('Role created successfully');
        }
      }
      
      setRoleModalVisible(false);
      roleForm.resetFields();
      loadRolesData();
    } catch (error) {
      message.error(error.response?.data?.message || 'Operation failed');
    }
  };

  const handleManageRolePermissions = async (role) => {
    setSelectedRole(role);
    setRoleLoading(true);
    try {
      const response = await axios.get(`${API_BASE}/rbac/roles/${role.id}/permissions`);
      if (response.data.success) {
        setSelectedPermissions(response.data.data.map(p => p.id));
      }
      setPermissionModalVisible(true);
    } catch (error) {
      message.error('Failed to fetch role permissions');
      console.error('Error:', error);
    } finally {
      setRoleLoading(false);
    }
  };

  const handlePermissionToggle = (permissionId) => {
    setSelectedPermissions(prev =>
      prev.includes(permissionId)
        ? prev.filter(id => id !== permissionId)
        : [...prev, permissionId]
    );
  };

  const handleSaveRolePermissions = async () => {
    try {
      const response = await axios.put(
        `${API_BASE}/rbac/roles/${selectedRole.id}/permissions`,
        { permission_ids: selectedPermissions }
      );
      if (response.data.success) {
        message.success('Permissions updated successfully');
        setPermissionModalVisible(false);
        loadRolesData();
      }
    } catch (error) {
      message.error(error.response?.data?.message || 'Failed to update permissions');
    }
  };

  // ============ USER PERMISSION FUNCTIONS ============
  const handleManageUserPermissions = async (user) => {
    setSelectedUser(user);
    setPermLoading(true);
    setUserPermModalVisible(true);
    
    try {
      // Fetch user permissions
      const response = await api.get(`/rbac/users/${user.id}/permissions`);
      console.log('User permissions response:', response);
      
      if (response.data?.success || response.success) {
        // Backend returns: { success: true, data: { user, role_permissions, custom_permissions, effective_permissions } }
        const responseData = response.data?.data || response.data || {};
        console.log('Response data:', responseData);
        
        // Update selected user with full data including role_name
        if (responseData.user) {
          setSelectedUser(prev => ({ ...prev, ...responseData.user }));
        }
        
        // Use effective_permissions which is the merged list
        const permsArray = Array.isArray(responseData.effective_permissions) 
          ? responseData.effective_permissions 
          : [];
        
        console.log('Effective permissions:', permsArray);
        setUserPermissions(permsArray);
        
        // Build custom permissions map from custom_permissions
        const custom = {};
        if (Array.isArray(responseData.custom_permissions)) {
          responseData.custom_permissions.forEach(p => {
            custom[p.id] = p.granted === 1 || p.granted === true;
          });
        }
        setCustomPermissions(custom);
        console.log('Custom permissions:', custom);
      }
    } catch (error) {
      message.error('Failed to fetch user permissions');
      console.error('Error fetching permissions:', error);
      setUserPermissions([]); // Set empty array on error
    } finally {
      setPermLoading(false);
    }
  };

  const handleUserPermissionToggle = async (permissionId, granted) => {
    try {
      console.log('Toggling permission:', { 
        userId: selectedUser.id, 
        permissionId, 
        granted 
      });
      
      const response = await api.put(
        `/rbac/users/${selectedUser.id}/permissions/${permissionId}`,
        { granted }
      );
      
      console.log('Toggle response:', response);
      
      // Check if response has success field (interceptor might unwrap it)
      if (response.success || response.data?.success) {
        message.success(granted ? 'Permission granted' : 'Permission revoked');
        
        // Refresh user permissions to get updated state
        const updatedPerms = await api.get(`/rbac/users/${selectedUser.id}/permissions`);
        console.log('Updated permissions response:', updatedPerms);
        
        if (updatedPerms.success || updatedPerms.data?.success) {
          const responseData = updatedPerms.data?.data || updatedPerms.data || {};
          console.log('Updated response data:', responseData);
          
          // Update selected user with full data including role_name
          if (responseData.user) {
            setSelectedUser(prev => ({ ...prev, ...responseData.user }));
          }
          
          // Use effective_permissions for display
          const effectivePerms = Array.isArray(responseData.effective_permissions) 
            ? responseData.effective_permissions 
            : [];
          setUserPermissions(effectivePerms);
          
          // Rebuild customPermissions from custom_permissions only
          const newCustomPerms = {};
          if (Array.isArray(responseData.custom_permissions)) {
            responseData.custom_permissions.forEach(p => {
              newCustomPerms[p.id] = p.granted === 1 || p.granted === true;
            });
          }
          setCustomPermissions(newCustomPerms);
          console.log('Updated custom permissions:', newCustomPerms);
          console.log('Updated effective permissions count:', effectivePerms.length);
        }
      } else {
        message.error('Failed to update permission - invalid response');
      }
    } catch (error) {
      console.error('Toggle permission error:', error);
      message.error('Failed to update permission: ' + (error.response?.data?.message || error.message));
    }
  };

  // ============ TABLE COLUMNS ============
  const userColumns = [
    {
      title: 'Username',
      dataIndex: 'username',
      key: 'username',
      render: (text) => <strong>{text}</strong>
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
      dataIndex: 'role_names',
      key: 'role_names',
      render: (role_names, record) => {
        const names = record.role_display_names || role_names || [];
        if (!names || names.length === 0) {
          return <Tag color="default">N/A</Tag>;
        }
        return names.map((name, index) => (
          <Tag key={index} color="blue">{name}</Tag>
        ));
      }
    },
    {
      title: 'Status',
      dataIndex: 'is_active',
      key: 'is_active',
      render: (active) => (
        <Tag color={active ? 'green' : 'red'}>
          {active ? 'Active' : 'Inactive'}
        </Tag>
      )
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 150,
      render: (_, record) => (
        <Space>
          <ActionTooltip title="Edit">
            <Button
              size="small"
              icon={<EditOutlined />}
              onClick={() => handleEditUser(record)}
            >
              Edit
            </Button>
          </ActionTooltip>
          <Popconfirm
            title="Delete this user?"
            description="This action cannot be undone"
            onConfirm={() => handleDeleteUser(record.id)}
            okText="Yes"
            cancelText="No"
          >
            <Button size="small" danger icon={<DeleteOutlined />}>
              Delete
            </Button>
          </Popconfirm>
        </Space>
      )
    }
  ];

  const roleColumns = [
    {
      title: 'Role Name',
      dataIndex: 'display_name',
      key: 'display_name',
      render: (text, record) => (
        <Space>
          {text}
          {record.is_system && <Tag color="blue">System</Tag>}
          {!record.is_system && getFactoryTag(record.factory_id)}
        </Space>
      )
    },
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true
    },
    {
      title: 'Permissions',
      dataIndex: 'permission_count',
      key: 'permission_count',
      width: 120,
      align: 'center',
      render: (count) => <Tag color="green">{count || 0}</Tag>
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 250,
      render: (_, record) => (
        <Space>
          <Button
            size="small"
            icon={<KeyOutlined />}
            onClick={() => handleManageRolePermissions(record)}
          >
            Permissions
          </Button>
          <ActionTooltip title="Edit">
            <Button
              size="small"
              icon={<EditOutlined />}
              onClick={() => handleEditRole(record)}
            >
              Edit
            </Button>
          </ActionTooltip>
          {!record.is_system && (
            <Popconfirm
              title="Delete this role?"
              description="This action cannot be undone"
              onConfirm={() => handleDeleteRole(record.id)}
              okText="Yes"
              cancelText="No"
            >
              <Button size="small" danger icon={<DeleteOutlined />}>
                Delete
              </Button>
            </Popconfirm>
          )}
        </Space>
      )
    }
  ];

  // eslint-disable-next-line no-unused-vars
  const userPermColumns = [
    {
      title: 'Username',
      dataIndex: 'username',
      key: 'username',
      render: (text) => <strong>{text}</strong>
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
      dataIndex: 'role_names',
      key: 'role_names',
      render: (role_names, record) => {
        const names = record.role_display_names || role_names || [];
        if (!names || names.length === 0) {
          return <Tag color="default">N/A</Tag>;
        }
        return names.map((name, index) => (
          <Tag key={index} color="blue">{name}</Tag>
        ));
      }
    },
    {
      title: 'Custom Permissions',
      key: 'actions',
      width: 150,
      render: (_, record) => (
        <Space>
          <Button
            type="link"
            size="small"
            icon={<SafetyOutlined />}
            onClick={() => handleManageUserPermissions(record)}
          >
            Manage
          </Button>
        </Space>
      )
    }
  ];

  return (
    <div style={{ padding: '24px' }}>
      <Tabs
        items={[
          {
            key: '1',
            label: (
              <span>
                <UserOutlined style={{ marginRight: '8px' }} />
                Users
              </span>
            ),
            children: (
              <>
                {stats && (
                  <Row gutter={16} style={{ marginBottom: '24px' }}>
                    <Col xs={24} sm={12} md={6}>
                      <Statistic title="Total Users" value={stats.total} />
                    </Col>
                    <Col xs={24} sm={12} md={6}>
                      <Statistic title="Active" value={stats.active} suffix="users" />
                    </Col>
                    <Col xs={24} sm={12} md={6}>
                      <Statistic title="Inactive" value={stats.inactive} suffix="users" />
                    </Col>
                  </Row>
                )}
                <Card
                  title="User Management"
                  extra={
                    <Space>
                      <Button onClick={loadUsersData} icon={<ReloadOutlined />}>
                        Refresh
                      </Button>
                      <Button type="primary" icon={<PlusOutlined />} onClick={handleCreateUser}>
                        Add User
                      </Button>
                    </Space>
                  }
                >
                  <Space direction="vertical" style={{ width: '100%', marginBottom: '16px' }}>
                    <Input.Search
                      placeholder="Search by username, name, or email..."
                      onSearch={handleUserSearch}
                      prefix={<SearchOutlined />}
                    />
                    <Space>
                      <Select
                        placeholder="Filter by role"
                        style={{ width: 200 }}
                        onChange={handleUserRoleFilter}
                        allowClear
                      >
                        {roles.map(role => (
                          <Option key={role.id} value={role.id}>
                            {role.display_name}
                          </Option>
                        ))}
                      </Select>
                      <Select
                        placeholder="Filter by status"
                        style={{ width: 150 }}
                        onChange={handleUserStatusFilter}
                        allowClear
                      >
                        <Option value={true}>Active</Option>
                        <Option value={false}>Inactive</Option>
                      </Select>
                    </Space>
                  </Space>

                  <Table
                    columns={userColumns}
                    dataSource={users}
                    rowKey="id"
                    loading={userLoading}
                    pagination={userPagination}
                    onChange={handleUserTableChange}
                    size="middle"
                  />
                </Card>
              </>
            )
          },
          {
            key: '2',
            label: (
              <span>
                <TeamOutlined style={{ marginRight: '8px' }} />
                Roles
              </span>
            ),
            children: (
              <Card
                title="Role Management"
                extra={
                  <Button type="primary" icon={<PlusOutlined />} onClick={handleCreateRole}>
                    Create Role
                  </Button>
                }
              >
                <Table
                  columns={roleColumns}
                  dataSource={roles}
                  rowKey="id"
                  loading={roleLoading}
                  pagination={{ pageSize: 10 }}
                  size="middle"
                />
              </Card>
            )
          }
        ]}
      />

      {/* Create/Edit User Modal */}
      <Modal
        title={editingUser ? 'Edit User' : 'Create User'}
        open={userModalVisible}
        onOk={handleUserModalOk}
        onCancel={() => {
          setUserModalVisible(false);
          userForm.resetFields();
        }}
        width={600}
      >
        <Form form={userForm} layout="vertical">
          <Form.Item
            label="Username"
            name="username"
            rules={[{ required: true, message: 'Please input username' }]}
          >
            <Input disabled={!!editingUser} placeholder="Username" />
          </Form.Item>
          <Form.Item
            label="Full Name"
            name="full_name"
            rules={[{ required: true, message: 'Please input full name' }]}
          >
            <Input placeholder="Full Name" />
          </Form.Item>
          <Form.Item
            label="Email"
            name="email"
            rules={[
              { required: true, message: 'Please input email' },
              { type: 'email', message: 'Invalid email' }
            ]}
          >
            <Input type="email" placeholder="Email" />
          </Form.Item>
          <Form.Item
            label="Role"
            name="role_ids"
            rules={[{ required: true, message: 'Please select role' }]}
            extra={editingUser && editingUser.id === storageService.getUser()?.id ? 'You cannot change your own role' : null}
          >
            <Select 
              mode="multiple" 
              placeholder="Select role(s)"
              disabled={editingUser && editingUser.id === storageService.getUser()?.id}
            >
              {roles.map(role => (
                <Option key={role.id} value={role.id}>
                  {role.display_name}
                </Option>
              ))}
            </Select>
          </Form.Item>
          {!editingUser && (
            <Form.Item
              label="Password"
              name="password"
              rules={[{ required: true, message: 'Please input password' }]}
            >
              <Input.Password placeholder="Password" />
            </Form.Item>
          )}
          <Form.Item
            label="Status"
            name="is_active"
            valuePropName="checked"
          >
            <Switch checkedChildren="Active" unCheckedChildren="Inactive" />
          </Form.Item>
        </Form>
      </Modal>

      {/* Create/Edit Role Modal */}
      <Modal
        title={editingRole ? 'Edit Role' : 'Create Role'}
        open={roleModalVisible}
        onOk={handleRoleModalOk}
        onCancel={() => {
          setRoleModalVisible(false);
          roleForm.resetFields();
        }}
        width={600}
      >
        <Form form={roleForm} layout="vertical">
          <Form.Item
            label="Role Name"
            name="display_name"
            rules={[{ required: true, message: 'Please input role name' }]}
          >
            <Input placeholder="e.g. Sales Manager" />
          </Form.Item>
          <Form.Item
            label="Description"
            name="description"
          >
            <TextArea rows={3} placeholder="Describe this role's responsibilities" />
          </Form.Item>
        </Form>
      </Modal>

      {/* Manage Role Permissions Modal */}
      <Modal
        title={`Manage Permissions - ${selectedRole?.display_name}`}
        open={permissionModalVisible}
        onOk={handleSaveRolePermissions}
        onCancel={() => setPermissionModalVisible(false)}
        width={800}
        okText="Save Permissions"
        loading={roleLoading}
      >
        <div style={{ maxHeight: '500px', overflowY: 'auto' }}>
          {Object.entries(permissions).map(([resource, perms]) => (
            <div key={resource} style={{ marginBottom: '24px' }}>
              <Title level={5} style={{ textTransform: 'capitalize', marginBottom: '12px' }}>
                {resource.replace(/_/g, ' ')}
              </Title>
              <Space direction="vertical" style={{ width: '100%' }}>
                {perms.map(perm => (
                  <Checkbox
                    key={perm.id}
                    checked={selectedPermissions.includes(perm.id)}
                    onChange={() => handlePermissionToggle(perm.id)}
                  >
                    <Space>
                      <strong>{perm.display_name}</strong>
                      <span style={{ color: '#666' }}>({perm.action})</span>
                    </Space>
                  </Checkbox>
                ))}
              </Space>
              <Divider />
            </div>
          ))}
        </div>
      </Modal>

      {/* Manage User Permissions Modal */}
      <Modal
        title={`User Permissions - ${selectedUser?.username}`}
        open={userPermModalVisible}
        onCancel={() => setUserPermModalVisible(false)}
        footer={null}
        width={900}
      >
        <Spin spinning={permLoading}>
          <Descriptions bordered size="small" style={{ marginBottom: '24px' }}>
            <Descriptions.Item label="Username" span={3}>
              {selectedUser?.username}
            </Descriptions.Item>
            <Descriptions.Item label="Full Name" span={3}>
              {selectedUser?.full_name}
            </Descriptions.Item>
            <Descriptions.Item label="Role" span={3}>
              {(selectedUser?.role_display_names || selectedUser?.role_names || []).length > 0 
                ? (selectedUser?.role_display_names || selectedUser?.role_names).map((name, idx) => (
                    <Tag key={idx} color="blue">{name}</Tag>
                  ))
                : <Tag color="default">N/A</Tag>
              }
            </Descriptions.Item>
          </Descriptions>

          <div style={{ maxHeight: '500px', overflowY: 'auto' }}>
            {Object.entries(permissions).map(([resource, perms]) => (
              <div key={resource} style={{ marginBottom: '24px' }}>
                <Title level={5} style={{ textTransform: 'capitalize', marginBottom: '12px' }}>
                  {resource.replace(/_/g, ' ')}
                </Title>
                <Space direction="vertical" style={{ width: '100%' }}>
                  {perms.map(perm => {
                    // Ensure userPermissions is an array before calling .find()
                    const userPermsArray = Array.isArray(userPermissions) ? userPermissions : [];
                    const userPerm = userPermsArray.find(p => p.id === perm.id);
                    // Check granted status properly - it can be 0, 1, true, false
                    const hasPermission = userPerm ? (userPerm.granted === 1 || userPerm.granted === true) : false;
                    // Check if this is a custom permission (from customPermissions state)
                    const isCustom = customPermissions.hasOwnProperty(perm.id);

                    console.log('Rendering permission:', perm.display_name, 'userPerm:', userPerm, 'hasPermission:', hasPermission, 'isCustom:', isCustom);

                    return (
                      <div
                        key={perm.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '8px',
                          backgroundColor: isCustom ? '#fff7e6' : 'transparent',
                          borderRadius: '4px'
                        }}
                      >
                        <span>
                          <strong>{perm.display_name}</strong>
                          <span style={{ color: '#666', marginLeft: '8px' }}>({perm.action})</span>
                        </span>
                        <Switch
                          checked={hasPermission}
                          onChange={(checked) => handleUserPermissionToggle(perm.id, checked)}
                        />
                      </div>
                    );
                  })}
                </Space>
                <Divider />
              </div>
            ))}
          </div>
        </Spin>
      </Modal>
    </div>
  );
};

export default AdminManagement;
