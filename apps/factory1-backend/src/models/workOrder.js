const { DataTypes } = require('sequelize');
const { sequelize } = require('../utils/database');

const WorkOrder = sequelize.define('WorkOrder', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  wo_number: {
    type: DataTypes.STRING(50),
    allowNull: false,
    unique: true
  },
  product_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'products',
      key: 'id'
    }
  },
  quantity_to_produce: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'quantity_to_produce'  // Match actual database column name
  },
  quantity_produced: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  status: {
    type: DataTypes.ENUM('pending', 'in_progress', 'completed', 'cancelled'),
    defaultValue: 'pending'
  },
  start_date: {
    type: DataTypes.DATEONLY
  },
  end_date: {
    type: DataTypes.DATEONLY,
    field: 'end_date'
  },
  actual_start_date: {
    type: DataTypes.DATE,
    field: 'actual_start_date'
  },
  actual_end_date: {
    type: DataTypes.DATE,
    field: 'actual_end_date'
  },
  priority: {
    type: DataTypes.ENUM('low', 'medium', 'high', 'urgent'),
    defaultValue: 'medium'
  },
  notes: {
    type: DataTypes.TEXT
  },
  created_by: {
    type: DataTypes.INTEGER,
    references: {
      model: 'users',
      key: 'id'
    }
  },
  approved_by: {
    type: DataTypes.INTEGER,
    references: {
      model: 'users',
      key: 'id'
    }
  },
  completed_by: {
    type: DataTypes.INTEGER,
    references: {
      model: 'users',
      key: 'id'
    }
  },
  created_at: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
    field: 'created_at'
  },
  updated_at: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
    field: 'updated_at'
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
  tableName: 'work_orders',
  timestamps: false
});

module.exports = WorkOrder;