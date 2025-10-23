'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('qc_defects', {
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
      inspection_item_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        comment: 'ID item inspeksi terkait (opsional)',
        references: {
          model: 'qc_inspection_items',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      defect_type: {
        type: Sequelize.STRING(100),
        allowNull: false,
        comment: 'Tipe defect/cacat'
      },
      defect_category: {
        type: Sequelize.ENUM('critical', 'major', 'minor'),
        allowNull: false,
        defaultValue: 'minor',
        comment: 'Kategori severity defect'
      },
      description: {
        type: Sequelize.TEXT,
        allowNull: false,
        comment: 'Deskripsi defect'
      },
      quantity: {
        type: Sequelize.DECIMAL(15, 4),
        allowNull: false,
        defaultValue: 1,
        comment: 'Jumlah defect yang ditemukan'
      },
      location: {
        type: Sequelize.STRING(200),
        allowNull: true,
        comment: 'Lokasi defect pada item'
      },
      image_url: {
        type: Sequelize.STRING(500),
        allowNull: true,
        comment: 'URL gambar dokumentasi defect'
      },
      corrective_action: {
        type: Sequelize.TEXT,
        allowNull: true,
        comment: 'Tindakan korektif yang dilakukan'
      },
      action_taken_by: {
        type: Sequelize.INTEGER,
        allowNull: true,
        comment: 'ID user yang melakukan tindakan korektif',
        references: {
          model: 'users',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      action_taken_at: {
        type: Sequelize.DATE,
        allowNull: true,
        comment: 'Tanggal tindakan korektif'
      },
      status: {
        type: Sequelize.ENUM('open', 'in_progress', 'resolved', 'closed'),
        allowNull: false,
        defaultValue: 'open',
        comment: 'Status penanganan defect'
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
    }, {
      // Table options
      charset: 'utf8mb4',
      collate: 'utf8mb4_unicode_ci'
    });

    // Add indexes
    try {
      await queryInterface.addIndex('qc_defects', ['inspection_id'], {
        name: 'idx_qc_defects_inspection'
      });
    } catch (e) {
      console.log('Index idx_qc_defects_inspection may already exist');
    }

    try {
      await queryInterface.addIndex('qc_defects', ['defect_category'], {
        name: 'idx_qc_defects_category'
      });
    } catch (e) {
      console.log('Index idx_qc_defects_category may already exist');
    }

    try {
      await queryInterface.addIndex('qc_defects', ['status'], {
        name: 'idx_qc_defects_status'
      });
    } catch (e) {
      console.log('Index idx_qc_defects_status may already exist');
    }
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('qc_defects');
  }
};
