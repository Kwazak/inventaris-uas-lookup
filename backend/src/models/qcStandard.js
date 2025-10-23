const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const QCStandard = sequelize.define('QCStandard', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    standard_code: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,
      comment: 'Kode unik standar QC'
    },
    item_type: {
      type: DataTypes.ENUM('material', 'product'),
      allowNull: false,
      comment: 'Tipe item: material atau product'
    },
    item_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: 'ID material atau product'
    },
    parameter_name: {
      type: DataTypes.STRING(100),
      allowNull: false,
      comment: 'Nama parameter yang diperiksa'
    },
    specification: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Spesifikasi detail parameter'
    },
    min_value: {
      type: DataTypes.DECIMAL(15, 4),
      allowNull: true,
      comment: 'Nilai minimum yang diperbolehkan'
    },
    max_value: {
      type: DataTypes.DECIMAL(15, 4),
      allowNull: true,
      comment: 'Nilai maksimum yang diperbolehkan'
    },
    target_value: {
      type: DataTypes.DECIMAL(15, 4),
      allowNull: true,
      comment: 'Nilai target ideal'
    },
    unit: {
      type: DataTypes.STRING(20),
      allowNull: true,
      comment: 'Unit pengukuran (kg, mm, %, dll)'
    },
    test_method: {
      type: DataTypes.STRING(200),
      allowNull: true,
      comment: 'Metode pengujian yang digunakan'
    },
    sampling_size: {
      type: DataTypes.INTEGER,
      allowNull: true,
      defaultValue: 1,
      comment: 'Ukuran sampel untuk pengujian'
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
      comment: 'Status aktif standar'
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Catatan tambahan'
    }
  }, {
    tableName: 'qc_standards',
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
      {
        fields: ['item_type', 'item_id']
      },
      {
        fields: ['standard_code']
      },
      {
        fields: ['is_active']
      }
    ]
  });

  QCStandard.associate = (models) => {
    // Relasi polymorphic dengan Material atau Product
    QCStandard.belongsTo(models.Material, {
      foreignKey: 'item_id',
      constraints: false,
      as: 'material'
    });

    QCStandard.belongsTo(models.Product, {
      foreignKey: 'item_id',
      constraints: false,
      as: 'product'
    });

    // Relasi dengan QCInspectionItem
    QCStandard.hasMany(models.QCInspectionItem, {
      foreignKey: 'standard_id',
      as: 'inspectionItems'
    });
  };

  return QCStandard;
};
