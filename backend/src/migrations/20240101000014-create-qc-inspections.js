'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('qc_inspections', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      inspection_number: {
        type: Sequelize.STRING(50),
        allowNull: false,
        unique: true,
        comment: 'Nomor inspeksi QC (auto-generated)'
      },
      inspection_date: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        comment: 'Tanggal inspeksi'
      },
      reference_type: {
        type: Sequelize.ENUM('work_order', 'purchase_order', 'stock', 'other'),
        allowNull: false,
        comment: 'Tipe referensi inspeksi'
      },
      reference_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        comment: 'ID referensi (WO, PO, dll)'
      },
      reference_number: {
        type: Sequelize.STRING(50),
        allowNull: true,
        comment: 'Nomor referensi (untuk display)'
      },
      inspector_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        comment: 'ID user yang melakukan inspeksi',
        references: {
          model: 'users',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      item_type: {
        type: Sequelize.ENUM('material', 'product'),
        allowNull: false,
        comment: 'Tipe item yang diinspeksi'
      },
      item_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        comment: 'ID material atau product yang diinspeksi'
      },
      batch_number: {
        type: Sequelize.STRING(50),
        allowNull: true,
        comment: 'Nomor batch/lot'
      },
      quantity_inspected: {
        type: Sequelize.DECIMAL(15, 4),
        allowNull: false,
        defaultValue: 0,
        comment: 'Jumlah total yang diinspeksi'
      },
      quantity_passed: {
        type: Sequelize.DECIMAL(15, 4),
        allowNull: false,
        defaultValue: 0,
        comment: 'Jumlah yang lulus inspeksi'
      },
      quantity_failed: {
        type: Sequelize.DECIMAL(15, 4),
        allowNull: false,
        defaultValue: 0,
        comment: 'Jumlah yang gagal inspeksi'
      },
      unit: {
        type: Sequelize.STRING(20),
        allowNull: true,
        comment: 'Unit pengukuran'
      },
      status: {
        type: Sequelize.ENUM('pending', 'passed', 'failed', 'partial'),
        allowNull: false,
        defaultValue: 'pending',
        comment: 'Status hasil inspeksi'
      },
      approval_status: {
        type: Sequelize.ENUM('pending', 'approved', 'rejected'),
        allowNull: false,
        defaultValue: 'pending',
        comment: 'Status approval dari supervisor'
      },
      approved_by: {
        type: Sequelize.INTEGER,
        allowNull: true,
        comment: 'ID user yang menyetujui',
        references: {
          model: 'users',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      approved_at: {
        type: Sequelize.DATE,
        allowNull: true,
        comment: 'Tanggal approval'
      },
      rejection_reason: {
        type: Sequelize.TEXT,
        allowNull: true,
        comment: 'Alasan penolakan (jika rejected)'
      },
      notes: {
        type: Sequelize.TEXT,
        allowNull: true,
        comment: 'Catatan inspeksi'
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
    }, {
      // Table options
      charset: 'utf8mb4',
      collate: 'utf8mb4_unicode_ci'
    });

    // Add indexes - using separate statements
    try {
      await queryInterface.addIndex('qc_inspections', ['reference_type', 'reference_id'], {
        name: 'idx_qc_inspections_reference'
      });
    } catch (e) {
      console.log('Index idx_qc_inspections_reference may already exist');
    }

    try {
      await queryInterface.addIndex('qc_inspections', ['item_type', 'item_id'], {
        name: 'idx_qc_inspections_item'
      });
    } catch (e) {
      console.log('Index idx_qc_inspections_item may already exist');
    }

    try {
      await queryInterface.addIndex('qc_inspections', ['status'], {
        name: 'idx_qc_inspections_status'
      });
    } catch (e) {
      console.log('Index idx_qc_inspections_status may already exist');
    }

    try {
      await queryInterface.addIndex('qc_inspections', ['approval_status'], {
        name: 'idx_qc_inspections_approval'
      });
    } catch (e) {
      console.log('Index idx_qc_inspections_approval may already exist');
    }

    try {
      await queryInterface.addIndex('qc_inspections', ['inspection_date'], {
        name: 'idx_qc_inspections_date'
      });
    } catch (e) {
      console.log('Index idx_qc_inspections_date may already exist');
    }
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('qc_inspections');
  }
};
