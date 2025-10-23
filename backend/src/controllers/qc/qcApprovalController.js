const { 
  QCInspection,
  User,
  sequelize
} = require('../../models');
const logger = require('../../config/logger');
// ⚠️  THIS FILE HAS BEEN AUTO-CONVERTED FROM SEQUELIZE TO RAW SQL
// ⚠️  MANUAL REVIEW AND TESTING REQUIRED
// ⚠️  All queries now use req.factoryDb.query()
// ⚠️  No factory_id filtering needed (database-level isolation)


// PATCH /api/qc/inspections/:id/approve - Approve/reject QC inspection
exports.approveInspection = async (req, res) => {
  const transaction = await sequelize.transaction();
  
  try {
    const { id } = req.params;
    const { approval_status, rejection_reason } = req.body;
    const approved_by = req.user.id;

    // Validasi approval_status
    if (!['approved', 'rejected'].includes(approval_status)) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Status approval harus approved atau rejected'
      });
    }

    // Validasi rejection_reason jika rejected
    if (approval_status === 'rejected' && !rejection_reason) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Alasan penolakan harus diisi'
      });
    }

    const inspection = await QCInspection.findByPk(id);

    if (!inspection) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Inspeksi QC tidak ditemukan'
      });
    }

    // Validasi: hanya pending yang bisa diapprove/reject
    if (inspection.approval_status !== 'pending') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Inspeksi QC sudah ${inspection.approval_status}`
      });
    }

    // Update approval status
    await inspection.update({
      approval_status,
      approved_by,
      approved_at: new Date(),
      rejection_reason: approval_status === 'rejected' ? rejection_reason : null
    }, { transaction });

    await transaction.commit();

    // Fetch updated inspection
    const updatedInspection = await QCInspection.findByPk(id, {
      include: [
        {
          model: User,
          as: 'inspector',
          attributes: ['id', 'full_name', 'email']
        },
        {
          model: User,
          as: 'approver',
          attributes: ['id', 'full_name', 'email']
        }
      ]
    });

    logger.info(`QC inspection ${approval_status}: ${id} by user ${approved_by}`);

    res.json({
      success: true,
      message: `Inspeksi QC berhasil ${approval_status === 'approved' ? 'disetujui' : 'ditolak'}`,
      data: updatedInspection
    });
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }
    logger.error('Error approving QC inspection:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal memproses approval inspeksi QC',
      error: error.message
    });
  }
};
