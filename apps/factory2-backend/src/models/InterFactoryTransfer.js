// models/InterFactoryTransfer.js
const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const InterFactoryTransfer = sequelize.define('InterFactoryTransfer', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    transfer_number: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,
      comment: 'IFT-YYYYMMDD-####'
    },
    from_factory_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'factories',
        key: 'id'
      }
    },
    to_factory_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'factories',
        key: 'id'
      }
    },
    item_type: {
      type: DataTypes.ENUM('material', 'product'),
      allowNull: false,
      comment: 'Type of item being transferred'
    },
    item_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: 'ID of material or product'
    },
    quantity: {
      type: DataTypes.DECIMAL(15, 4),
      allowNull: false,
      comment: 'Quantity to transfer'
    },
    unit: {
      type: DataTypes.STRING(20),
      allowNull: false
    },
    status: {
      type: DataTypes.ENUM('pending', 'approved', 'rejected', 'in_transit', 'completed', 'cancelled'),
      allowNull: false,
      defaultValue: 'pending'
    },
    requested_by: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id'
      }
    },
    requested_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW
    },
    approved_by: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: 'users',
        key: 'id'
      }
    },
    approved_at: {
      type: DataTypes.DATE,
      allowNull: true
    },
    completed_at: {
      type: DataTypes.DATE,
      allowNull: true
    },
    request_notes: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Notes from requester (Factory 2)'
    },
    approval_notes: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Notes from approver (Factory 1)'
    }
  }, {
    tableName: 'inter_factory_transfers',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
      { fields: ['from_factory_id'] },
      { fields: ['to_factory_id'] },
      { fields: ['status'] },
      { fields: ['item_type', 'item_id'] },
      { fields: ['requested_at'] }
    ]
  });

  InterFactoryTransfer.associate = (models) => {
    // Belongs to from factory
    if (models.Factory) {
      InterFactoryTransfer.belongsTo(models.Factory, {
        foreignKey: 'from_factory_id',
        as: 'fromFactory'
      });

      // Belongs to to factory
      InterFactoryTransfer.belongsTo(models.Factory, {
        foreignKey: 'to_factory_id',
        as: 'toFactory'
      });
    }

    // Belongs to requester
    if (models.User) {
      InterFactoryTransfer.belongsTo(models.User, {
        foreignKey: 'requested_by',
        as: 'requester'
      });

      // Belongs to approver
      InterFactoryTransfer.belongsTo(models.User, {
        foreignKey: 'approved_by',
        as: 'approver'
      });
    }
  };

  return InterFactoryTransfer;
};
