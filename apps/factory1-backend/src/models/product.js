const { DataTypes } = require('sequelize');
const { sequelize } = require('../utils/database');

const Product = sequelize.define('Product', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  sku: {
    type: DataTypes.STRING(50),
    allowNull: false,
    unique: true
  },
  name: {
    type: DataTypes.STRING(200),
    allowNull: false
  },
  category: {
    type: DataTypes.STRING(100)
  },
  type: {
    type: DataTypes.ENUM('sendal', 'boot'),
    allowNull: false
  },
  product_type: {
    type: DataTypes.ENUM('finished', 'semi_finished'),
    defaultValue: 'finished',
    comment: 'finished = ready to sell, semi_finished = component for assembly'
  },
  size: {
    type: DataTypes.STRING(20)
  },
  color: {
    type: DataTypes.STRING(50)
  },
  unit_price: {
    type: DataTypes.DECIMAL(15, 2),
    defaultValue: 0
  },
  wholesale_price: {
    type: DataTypes.DECIMAL(15, 2),
    allowNull: true,
    defaultValue: null
  },
  wholesale_min_qty: {
    type: DataTypes.INTEGER,
    allowNull: true,
    defaultValue: null
  },
  stock: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  min_stock: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  status: {
    type: DataTypes.ENUM('active', 'inactive'),
    defaultValue: 'active'
  },
  factory_id: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: 'factories',
      key: 'id'
    }
  }
}, {
  tableName: 'products',
  timestamps: false
});

module.exports = Product;