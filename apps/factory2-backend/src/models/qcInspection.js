const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const QCInspection = sequelize.define('QCInspection', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    inspection_number: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,
      comment: 'Nomor inspeksi QC (auto-generated)'
    },
    inspection_date: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
      comment: 'Tanggal inspeksi'
    },
    reference_type: {
      type: DataTypes.ENUM('work_order', 'purchase_order', 'stock', 'other'),
      allowNull: false,
      comment: 'Tipe referensi inspeksi'
    },
    reference_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: 'ID referensi (WO, PO, dll)'
    },
    reference_number: {
      type: DataTypes.STRING(50),
      allowNull: true,
      comment: 'Nomor referensi (untuk display)'
    },
    inspector_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: 'ID user yang melakukan inspeksi'
    },
    item_type: {
      type: DataTypes.ENUM('material', 'product'),
      allowNull: false,
      comment: 'Tipe item yang diinspeksi'
    },
    item_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: 'ID material atau product yang diinspeksi'
    },
    batch_number: {
      type: DataTypes.STRING(50),
      allowNull: true,
      comment: 'Nomor batch/lot'
    },
    quantity_inspected: {
      type: DataTypes.DECIMAL(15, 4),
      allowNull: false,
      defaultValue: 0,
      comment: 'Jumlah total yang diinspeksi'
    },
    quantity_passed: {
      type: DataTypes.DECIMAL(15, 4),
      allowNull: false,
      defaultValue: 0,
      comment: 'Jumlah yang lulus inspeksi'
    },
    quantity_failed: {
      type: DataTypes.DECIMAL(15, 4),
      allowNull: false,
      defaultValue: 0,
      comment: 'Jumlah yang gagal inspeksi'
    },
    unit: {
      type: DataTypes.STRING(20),
      allowNull: true,
      comment: 'Unit pengukuran'
    },
    status: {
      type: DataTypes.ENUM('pending', 'passed', 'failed', 'partial'),
      allowNull: false,
      defaultValue: 'pending',
      comment: 'Status hasil inspeksi'
    },
    approval_status: {
      type: DataTypes.ENUM('pending', 'approved', 'rejected'),
      allowNull: false,
      defaultValue: 'pending',
      comment: 'Status approval dari supervisor'
    },
    approved_by: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: 'ID user yang menyetujui'
    },
    approved_at: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: 'Tanggal approval'
    },
    rejection_reason: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Alasan penolakan (jika rejected)'
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Catatan inspeksi'
    },
    factory_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: 'factories',
        key: 'id'
      },
      comment: 'ID pabrik'
    }
  }, {
    tableName: 'qc_inspections',
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
      {
        fields: ['inspection_number']
      },
      {
        fields: ['reference_type', 'reference_id']
      },
      {
        fields: ['item_type', 'item_id']
      },
      {
        fields: ['status']
      },
      {
        fields: ['approval_status']
      },
      {
        fields: ['inspection_date']
      }
    ]
  });

  QCInspection.associate = (models) => {
    // Relasi dengan User (inspector)
    QCInspection.belongsTo(models.User, {
      foreignKey: 'inspector_id',
      as: 'inspector'
    });

    // Relasi dengan User (approver)
    QCInspection.belongsTo(models.User, {
      foreignKey: 'approved_by',
      as: 'approver'
    });

    // Relasi polymorphic dengan Material atau Product
    QCInspection.belongsTo(models.Material, {
      foreignKey: 'item_id',
      constraints: false,
      as: 'material'
    });

    QCInspection.belongsTo(models.Product, {
      foreignKey: 'item_id',
      constraints: false,
      as: 'product'
    });

    // Relasi dengan WorkOrder
    QCInspection.belongsTo(models.WorkOrder, {
      foreignKey: 'reference_id',
      constraints: false,
      as: 'workOrder'
    });

    // Relasi dengan Purchase Order
    QCInspection.belongsTo(models.PurchaseOrder, {
      foreignKey: 'reference_id',
      constraints: false,
      as: 'purchaseOrder'
    });

    // Relasi dengan QCInspectionItem
    QCInspection.hasMany(models.QCInspectionItem, {
      foreignKey: 'inspection_id',
      as: 'items'
    });

    // Relasi dengan QCDefect
    QCInspection.hasMany(models.QCDefect, {
      foreignKey: 'inspection_id',
      as: 'defects'
    });
  };

  return QCInspection;
};
