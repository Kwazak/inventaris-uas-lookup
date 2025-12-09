const { DataTypes } = require('sequelize');
const { sequelize } = require('../utils/database');

const User = sequelize.define('User', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  username: {
    type: DataTypes.STRING(50),
    allowNull: false,
    unique: true
  },
  password: {
    type: DataTypes.STRING(255),
    allowNull: false
  },
  full_name: {
    type: DataTypes.STRING(100),
    allowNull: false
  },
  role: {
    type: DataTypes.ENUM('admin', 'viewer', 'staff'),
    defaultValue: 'staff'
  },
  email: {
    type: DataTypes.STRING(100)
  },
  is_active: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  },
  // RBAC fields
  role_id: {
    type: DataTypes.INTEGER,
    allowNull: true,
    comment: 'Foreign key to roles table'
  },
  primary_facility_id: {
    type: DataTypes.INTEGER,
    allowNull: true,
    comment: 'Primary facility where user works'
  },
  factory_id: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: 'factories',
      key: 'id'
    },
    comment: 'Factory assignment for multi-factory support'
  }
}, {
  tableName: 'users',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false
});

module.exports = User;