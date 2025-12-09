// models/Factory.js
const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Factory = sequelize.define('Factory', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    code: {
      type: DataTypes.STRING(20),
      allowNull: false,
      unique: true,
      comment: 'Factory code: F1, F2'
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
      comment: 'Factory name'
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    address: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    phone: {
      type: DataTypes.STRING(20),
      allowNull: true
    },
    email: {
      type: DataTypes.STRING(100),
      allowNull: true
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      defaultValue: true
    }
  }, {
    tableName: 'factories',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
      { fields: ['code'] },
      { fields: ['is_active'] }
    ]
  });

  Factory.associate = (models) => {
    // Factory has many users
    if (models.User) {
      Factory.hasMany(models.User, {
        foreignKey: 'factory_id',
        as: 'users'
      });
    }
    
    // Note: RawMaterial and Product associations will be added when those models support factory_id
  };

  return Factory;
};
