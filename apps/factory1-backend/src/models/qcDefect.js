const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const QCDefect = sequelize.define('QCDefect', {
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
    inspection_item_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: 'ID item inspeksi terkait (opsional)'
    },
    defect_type: {
      type: DataTypes.STRING(100),
      allowNull: false,
      comment: 'Tipe defect/cacat'
    },
    defect_category: {
      type: DataTypes.ENUM('critical', 'major', 'minor'),
      allowNull: false,
      defaultValue: 'minor',
      comment: 'Kategori severity defect'
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: false,
      comment: 'Deskripsi defect'
    },
    quantity: {
      type: DataTypes.DECIMAL(15, 4),
      allowNull: false,
      defaultValue: 1,
      comment: 'Jumlah defect yang ditemukan'
    },
    location: {
      type: DataTypes.STRING(200),
      allowNull: true,
      comment: 'Lokasi defect pada item'
    },
    image_url: {
      type: DataTypes.STRING(500),
      allowNull: true,
      comment: 'URL gambar dokumentasi defect'
    },
    corrective_action: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Tindakan korektif yang dilakukan'
    },
    action_taken_by: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: 'ID user yang melakukan tindakan korektif'
    },
    action_taken_at: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: 'Tanggal tindakan korektif'
    },
    status: {
      type: DataTypes.ENUM('open', 'in_progress', 'resolved', 'closed'),
      allowNull: false,
      defaultValue: 'open',
      comment: 'Status penanganan defect'
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Catatan tambahan'
    }
  }, {
    tableName: 'qc_defects',
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
      {
        fields: ['inspection_id']
      },
      {
        fields: ['defect_category']
      },
      {
        fields: ['status']
      }
    ]
  });

  QCDefect.associate = (models) => {
    // Relasi dengan QCInspection
    QCDefect.belongsTo(models.QCInspection, {
      foreignKey: 'inspection_id',
      as: 'inspection'
    });

    // Relasi dengan QCInspectionItem
    QCDefect.belongsTo(models.QCInspectionItem, {
      foreignKey: 'inspection_item_id',
      as: 'inspectionItem'
    });

    // Relasi dengan User (action taker)
    QCDefect.belongsTo(models.User, {
      foreignKey: 'action_taken_by',
      as: 'actionTaker'
    });
  };

  return QCDefect;
};
