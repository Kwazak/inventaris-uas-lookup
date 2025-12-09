const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const QCInspectionItem = sequelize.define('QCInspectionItem', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    inspection_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: 'ID inspeksi QC'
    },
    standard_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: 'ID standar QC yang digunakan'
    },
    parameter_name: {
      type: DataTypes.STRING(100),
      allowNull: false,
      comment: 'Nama parameter yang diperiksa'
    },
    measured_value: {
      type: DataTypes.DECIMAL(15, 4),
      allowNull: true,
      comment: 'Nilai hasil pengukuran'
    },
    min_value: {
      type: DataTypes.DECIMAL(15, 4),
      allowNull: true,
      comment: 'Nilai minimum (dari standar)'
    },
    max_value: {
      type: DataTypes.DECIMAL(15, 4),
      allowNull: true,
      comment: 'Nilai maksimum (dari standar)'
    },
    target_value: {
      type: DataTypes.DECIMAL(15, 4),
      allowNull: true,
      comment: 'Nilai target (dari standar)'
    },
    unit: {
      type: DataTypes.STRING(20),
      allowNull: true,
      comment: 'Unit pengukuran'
    },
    result: {
      type: DataTypes.ENUM('pass', 'fail', 'na'),
      allowNull: false,
      defaultValue: 'na',
      comment: 'Hasil pemeriksaan parameter'
    },
    remarks: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Catatan untuk parameter ini'
    }
  }, {
    tableName: 'qc_inspection_items',
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
      {
        fields: ['inspection_id']
      },
      {
        fields: ['standard_id']
      },
      {
        fields: ['result']
      }
    ]
  });

  QCInspectionItem.associate = (models) => {
    // Relasi dengan QCInspection
    QCInspectionItem.belongsTo(models.QCInspection, {
      foreignKey: 'inspection_id',
      as: 'inspection'
    });

    // Relasi dengan QCStandard
    QCInspectionItem.belongsTo(models.QCStandard, {
      foreignKey: 'standard_id',
      as: 'standard'
    });

    // Relasi dengan QCDefect
    QCInspectionItem.hasMany(models.QCDefect, {
      foreignKey: 'inspection_item_id',
      as: 'defects'
    });
  };

  return QCInspectionItem;
};
