'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('qc_inspection_items', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      inspection_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        comment: 'ID inspeksi QC',
        references: {
          model: 'qc_inspections',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      standard_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        comment: 'ID standar QC yang digunakan',
        references: {
          model: 'qc_standards',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      parameter_name: {
        type: Sequelize.STRING(100),
        allowNull: false,
        comment: 'Nama parameter yang diperiksa'
      },
      measured_value: {
        type: Sequelize.DECIMAL(15, 4),
        allowNull: true,
        comment: 'Nilai hasil pengukuran'
      },
      min_value: {
        type: Sequelize.DECIMAL(15, 4),
        allowNull: true,
        comment: 'Nilai minimum (dari standar)'
      },
      max_value: {
        type: Sequelize.DECIMAL(15, 4),
        allowNull: true,
        comment: 'Nilai maksimum (dari standar)'
      },
      target_value: {
        type: Sequelize.DECIMAL(15, 4),
        allowNull: true,
        comment: 'Nilai target (dari standar)'
      },
      unit: {
        type: Sequelize.STRING(20),
        allowNull: true,
        comment: 'Unit pengukuran'
      },
      result: {
        type: Sequelize.ENUM('pass', 'fail', 'na'),
        allowNull: false,
        defaultValue: 'na',
        comment: 'Hasil pemeriksaan parameter'
      },
      remarks: {
        type: Sequelize.TEXT,
        allowNull: true,
        comment: 'Catatan untuk parameter ini'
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
    await queryInterface.addIndex('qc_inspection_items', ['inspection_id'], {
      name: 'idx_qc_inspection_items_inspection'
    });
    await queryInterface.addIndex('qc_inspection_items', ['standard_id'], {
      name: 'idx_qc_inspection_items_standard'
    });
    await queryInterface.addIndex('qc_inspection_items', ['result'], {
      name: 'idx_qc_inspection_items_result'
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('qc_inspection_items');
  }
};
