'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('qc_standards', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      standard_code: {
        type: Sequelize.STRING(50),
        allowNull: false,
        unique: true,
        comment: 'Kode unik standar QC'
      },
      item_type: {
        type: Sequelize.ENUM('material', 'product'),
        allowNull: false,
        comment: 'Tipe item: material atau product'
      },
      item_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        comment: 'ID material atau product'
      },
      parameter_name: {
        type: Sequelize.STRING(100),
        allowNull: false,
        comment: 'Nama parameter yang diperiksa'
      },
      specification: {
        type: Sequelize.TEXT,
        allowNull: true,
        comment: 'Spesifikasi detail parameter'
      },
      min_value: {
        type: Sequelize.DECIMAL(15, 4),
        allowNull: true,
        comment: 'Nilai minimum yang diperbolehkan'
      },
      max_value: {
        type: Sequelize.DECIMAL(15, 4),
        allowNull: true,
        comment: 'Nilai maksimum yang diperbolehkan'
      },
      target_value: {
        type: Sequelize.DECIMAL(15, 4),
        allowNull: true,
        comment: 'Nilai target ideal'
      },
      unit: {
        type: Sequelize.STRING(20),
        allowNull: true,
        comment: 'Unit pengukuran (kg, mm, %, dll)'
      },
      test_method: {
        type: Sequelize.STRING(200),
        allowNull: true,
        comment: 'Metode pengujian yang digunakan'
      },
      sampling_size: {
        type: Sequelize.INTEGER,
        allowNull: true,
        defaultValue: 1,
        comment: 'Ukuran sampel untuk pengujian'
      },
      is_active: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
        comment: 'Status aktif standar'
      },
      notes: {
        type: Sequelize.TEXT,
        allowNull: true,
        comment: 'Catatan tambahan'
      },
      created_at: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      },
      updated_at: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP')
      }
    });

    // Add indexes
    await queryInterface.addIndex('qc_standards', ['item_type', 'item_id'], {
      name: 'idx_qc_standards_item'
    });
    await queryInterface.addIndex('qc_standards', ['standard_code'], {
      name: 'idx_qc_standards_code'
    });
    await queryInterface.addIndex('qc_standards', ['is_active'], {
      name: 'idx_qc_standards_active'
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('qc_standards');
  }
};
