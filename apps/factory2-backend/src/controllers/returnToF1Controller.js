const { QueryTypes } = require('sequelize');
const logger = require('../config/logger');
const axios = require('axios');

const F1_URL = process.env.FACTORY1_URL || 'http://localhost:3001/api';

/**
 * Generate nomor request return to F1
 * Format: RTN-YYYYMMDD-XXXX
 */
const generateRequestNumber = async (factoryDb) => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const prefix = `RTN-${year}${month}${day}`;

  const lastRequests = await factoryDb.query(
    `SELECT request_number FROM return_to_f1_requests 
     WHERE request_number LIKE ? 
     ORDER BY request_number DESC LIMIT 1`,
    { replacements: [`${prefix}%`], type: QueryTypes.SELECT }
  );

  let sequence = 1;
  if (lastRequests && lastRequests.length > 0) {
    const lastNumber = lastRequests[0].request_number.split('-')[2];
    sequence = parseInt(lastNumber) + 1;
  }

  return `${prefix}-${String(sequence).padStart(4, '0')}`;
};

/**
 * POST /api/qc/inspections/:id/return-to-f1
 * Create return to F1 request for failed QC items
 */
exports.createReturnRequest = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { id } = req.params;
    const { reason, notes } = req.body;
    const requested_by = req.user ? req.user.id : 1;

    // Get QC inspection
    const inspections = await req.factoryDb.query(
      `SELECT * FROM qc_inspections WHERE id = ?`,
      { replacements: [id], type: QueryTypes.SELECT, transaction }
    );

    if (!inspections || inspections.length === 0) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Inspeksi QC tidak ditemukan'
      });
    }

    const inspection = inspections[0];

    // Validate inspection is approved and has failed items
    if (inspection.approval_status !== 'approved') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Inspeksi QC harus sudah disetujui terlebih dahulu'
      });
    }

    const qtyFailed = parseFloat(inspection.quantity_failed || 0);
    if (qtyFailed <= 0) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Tidak ada item yang gagal QC untuk dikembalikan'
      });
    }

    // Check if return request already exists
    const existingRequests = await req.factoryDb.query(
      `SELECT * FROM return_to_f1_requests WHERE qc_inspection_id = ?`,
      { replacements: [id], type: QueryTypes.SELECT, transaction }
    );

    if (existingRequests && existingRequests.length > 0) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Request return sudah dibuat untuk inspeksi QC ini',
        data: existingRequests[0]
      });
    }

    // Get item details
    let item_name = '';
    if (inspection.item_type === 'material') {
      const materials = await req.factoryDb.query(
        `SELECT name FROM raw_materials WHERE id = ?`,
        { replacements: [inspection.item_id], type: QueryTypes.SELECT, transaction }
      );
      item_name = materials[0] ? materials[0].name : 'Unknown Material';
    } else {
      const products = await req.factoryDb.query(
        `SELECT name FROM products WHERE id = ?`,
        { replacements: [inspection.item_id], type: QueryTypes.SELECT, transaction }
      );
      item_name = products[0] ? products[0].name : 'Unknown Product';
    }

    // Generate request number
    const request_number = await generateRequestNumber(req.factoryDb);
    
    logger.info(`Generated request number: ${request_number}`);
    logger.info(`QC inspection ID: ${id}, item_type: ${inspection.item_type}, item_id: ${inspection.item_id}`);
    logger.info(`Item name: ${item_name}, quantity failed: ${qtyFailed}`);

    // Create return request
    const [result] = await req.factoryDb.query(
      `INSERT INTO return_to_f1_requests (
        request_number,
        qc_inspection_id,
        transfer_reference,
        item_type,
        item_id,
        item_name,
        quantity,
        reason,
        request_status,
        requested_by,
        notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
      {
        replacements: [
          request_number,
          id,
          inspection.reference_id || null,
          inspection.item_type,
          inspection.item_id,
          item_name,
          qtyFailed,
          reason || 'Failed QC inspection - items need rework',
          requested_by,
          notes || null
        ],
        type: QueryTypes.INSERT,
        transaction
      }
    );

    await transaction.commit();

    // Fetch created request
    const returnRequests = await req.factoryDb.query(
      `SELECT 
        r.*,
        u.full_name as requester_name,
        u.email as requester_email
       FROM return_to_f1_requests r
       LEFT JOIN users u ON r.requested_by = u.id
       WHERE r.id = ?`,
      { replacements: [result.insertId], type: QueryTypes.SELECT }
    );

    logger.info(`Return to F1 request created: ${request_number} for QC ${inspection.inspection_number}`);

    res.status(201).json({
      success: true,
      message: 'Request return to F1 berhasil dibuat',
      data: returnRequests[0]
    });
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }
    logger.error('Error creating return to F1 request:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal membuat request return to F1',
      error: error.message
    });
  }
};

/**
 * GET /api/return-to-f1/requests
 * Get all return to F1 requests
 */
exports.getAllRequests = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      status,
      item_type,
      start_date,
      end_date,
      search
    } = req.query;

    const offset = (page - 1) * limit;
    const conditions = [];
    const params = [];

    if (status) {
      conditions.push('r.request_status = ?');
      params.push(status);
    }

    if (item_type) {
      conditions.push('r.item_type = ?');
      params.push(item_type);
    }

    if (start_date) {
      conditions.push('DATE(r.requested_at) >= ?');
      params.push(start_date);
    }

    if (end_date) {
      conditions.push('DATE(r.requested_at) <= ?');
      params.push(end_date);
    }

    if (search) {
      conditions.push('(r.request_number LIKE ? OR r.item_name LIKE ? OR r.transfer_reference LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Get total count
    const [countResult] = await req.factoryDb.query(
      `SELECT COUNT(*) as total FROM return_to_f1_requests r ${whereClause}`,
      { replacements: params, type: QueryTypes.SELECT }
    );

    // Get requests
    const requests = await req.factoryDb.query(
      `SELECT 
        r.*,
        qc.inspection_number,
        qc.status as qc_status,
        req_user.full_name as requester_name,
        req_user.email as requester_email,
        app_user.full_name as approver_name,
        app_user.email as approver_email
       FROM return_to_f1_requests r
       LEFT JOIN qc_inspections qc ON r.qc_inspection_id = qc.id
       LEFT JOIN users req_user ON r.requested_by = req_user.id
       LEFT JOIN users app_user ON r.approved_by = app_user.id
       ${whereClause}
       ORDER BY r.requested_at DESC
       LIMIT ? OFFSET ?`,
      {
        replacements: [...params, parseInt(limit), parseInt(offset)],
        type: QueryTypes.SELECT
      }
    );

    res.json({
      success: true,
      data: requests,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: countResult.total,
        totalPages: Math.ceil(countResult.total / limit)
      }
    });
  } catch (error) {
    logger.error('Error getting return to F1 requests:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil data return to F1 requests',
      error: error.message
    });
  }
};

/**
 * GET /api/return-to-f1/requests/:id
 * Get return to F1 request by ID
 */
exports.getRequestById = async (req, res) => {
  try {
    const { id } = req.params;

    const requests = await req.factoryDb.query(
      `SELECT 
        r.*,
        qc.inspection_number,
        qc.status as qc_status,
        qc.reference_type,
        qc.reference_number,
        req_user.full_name as requester_name,
        req_user.email as requester_email,
        app_user.full_name as approver_name,
        app_user.email as approver_email
       FROM return_to_f1_requests r
       LEFT JOIN qc_inspections qc ON r.qc_inspection_id = qc.id
       LEFT JOIN users req_user ON r.requested_by = req_user.id
       LEFT JOIN users app_user ON r.approved_by = app_user.id
       WHERE r.id = ?`,
      { replacements: [id], type: QueryTypes.SELECT }
    );

    if (!requests || requests.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Return to F1 request tidak ditemukan'
      });
    }

    res.json({
      success: true,
      data: requests[0]
    });
  } catch (error) {
    logger.error('Error getting return to F1 request:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil data return to F1 request',
      error: error.message
    });
  }
};

/**
 * PUT /api/return-to-f1/requests/:id/approve
 * Approve or reject return to F1 request
 */
exports.approveRequest = async (req, res) => {
  // Write to file for debugging
  const fs = require('fs');
  fs.appendFileSync('c:/prototype/pros/debug-approve.log', `\n========== ${new Date().toISOString()} CODE_VERSION_20251102_1607 ==========\n`);
  fs.appendFileSync('c:/prototype/pros/debug-approve.log', `req.params: ${JSON.stringify(req.params)}\n`);
  fs.appendFileSync('c:/prototype/pros/debug-approve.log', `req.body: ${JSON.stringify(req.body)}\n`);
  
  let transaction;
  try {
    fs.appendFileSync('c:/prototype/pros/debug-approve.log', `About to create transaction...\n`);
    transaction = await req.factoryDb.transaction();
    fs.appendFileSync('c:/prototype/pros/debug-approve.log', `Transaction created successfully\n`);
  } catch (txError) {
    fs.appendFileSync('c:/prototype/pros/debug-approve.log', `Transaction creation FAILED: ${txError.message}\n`);
    fs.appendFileSync('c:/prototype/pros/debug-approve.log', `Error stack: ${txError.stack}\n`);
    return res.status(500).json({
      success: false,
      message: 'Gagal membuat database transaction',
      error: txError.message
    });
  }
  
  logger.info(`========== approveRequest CALLED ==========`);
  logger.info(`req.params:`, req.params);
  logger.info(`req.body:`, req.body);
  logger.info(`Transaction created successfully`);
  
  try {
    fs.appendFileSync('c:/prototype/pros/debug-approve.log', `Extracting params and body...\n`);
    const { id } = req.params;
    fs.appendFileSync('c:/prototype/pros/debug-approve.log', `id: ${id}\n`);
    
    const { approval_status, rejection_reason } = req.body;
    fs.appendFileSync('c:/prototype/pros/debug-approve.log', `approval_status: ${approval_status}, rejection_reason: ${rejection_reason}\n`);
    
    const approved_by = req.user ? req.user.id : 1;
    fs.appendFileSync('c:/prototype/pros/debug-approve.log', `approved_by: ${approved_by}\n`);
    fs.appendFileSync('c:/prototype/pros/debug-approve.log', `Before logger calls...\n`);

    try {
      logger.info(`Extracted id from params: ${id}`);
      logger.info(`Extracted from body - approval_status: ${approval_status}, rejection_reason: ${rejection_reason}`);
      logger.info(`approved_by: ${approved_by}`);
      logger.info(`Approve request - ID: ${id}, approval_status: ${approval_status}, rejection_reason: ${rejection_reason}, approved_by: ${approved_by}`);
    } catch (logError) {
      fs.appendFileSync('c:/prototype/pros/debug-approve.log', `Logger error: ${logError.message}\n`);
    }
    
    fs.appendFileSync('c:/prototype/pros/debug-approve.log', `After logger calls...\n`);

    // Validate approval_status
    fs.appendFileSync('c:/prototype/pros/debug-approve.log', `Validating approval_status...\n`);
    if (!['approved', 'rejected'].includes(approval_status)) {
      await transaction.rollback();
      fs.appendFileSync('c:/prototype/pros/debug-approve.log', `Validation FAILED: invalid approval_status\n`);
      return res.status(400).json({
        success: false,
        message: 'Status approval harus approved atau rejected'
      });
    }
    fs.appendFileSync('c:/prototype/pros/debug-approve.log', `Validation passed\n`);

    // Get request
    fs.appendFileSync('c:/prototype/pros/debug-approve.log', `About to SELECT request WHERE id = ${id}\n`);
    logger.info(`About to SELECT request WHERE id = ${id}`);
    
    let requests;
    try {
      fs.appendFileSync('c:/prototype/pros/debug-approve.log', `Executing SELECT query...\n`);
      requests = await req.factoryDb.query(
        `SELECT * FROM return_to_f1_requests WHERE id = ?`,
        { replacements: [id], type: QueryTypes.SELECT, transaction }
      );
      fs.appendFileSync('c:/prototype/pros/debug-approve.log', `SELECT completed - found ${requests ? requests.length : 0} row(s)\n`);
      logger.info(`SELECT completed - found ${requests ? requests.length : 0} row(s)`);
      logger.info(`Query result type: ${typeof requests}, is array: ${Array.isArray(requests)}`);
      if (requests && requests.length > 0) {
        logger.info(`First result: ${JSON.stringify(requests[0])}`);
      }
    } catch (selectError) {
      fs.appendFileSync('c:/prototype/pros/debug-approve.log', `SELECT FAILED: ${selectError.message}\n`);
      fs.appendFileSync('c:/prototype/pros/debug-approve.log', `Error stack: ${selectError.stack}\n`);
      logger.error(`SELECT request failed:`, selectError);
      throw selectError;
    }

    fs.appendFileSync('c:/prototype/pros/debug-approve.log', `After SELECT - processing results...\n`);
    logger.info(`Found ${requests.length} request(s)`);

    if (!requests || requests.length === 0) {
      await transaction.rollback();
      fs.appendFileSync('c:/prototype/pros/debug-approve.log', `Request not found - returning 404\n`);
      return res.status(404).json({
        success: false,
        message: 'Return to F1 request tidak ditemukan'
      });
    }

    fs.appendFileSync('c:/prototype/pros/debug-approve.log', `Extracting request from results...\n`);
    const request = requests[0];
    fs.appendFileSync('c:/prototype/pros/debug-approve.log', `Request status: ${request.request_status}\n`);

    // Validate request is still pending
    if (request.request_status !== 'pending') {
      await transaction.rollback();
      fs.appendFileSync('c:/prototype/pros/debug-approve.log', `Request already ${request.request_status} - returning 400\n`);
      return res.status(400).json({
        success: false,
        message: `Request sudah ${request.request_status}`
      });
    }

    fs.appendFileSync('c:/prototype/pros/debug-approve.log', `Request is pending - proceeding to UPDATE\n`);
    // Update request status
    logger.info(`About to UPDATE request - approval_status: ${approval_status}, approved_by: ${approved_by}, id: ${id}`);
    
    fs.appendFileSync('c:/prototype/pros/debug-approve.log', `Preparing UPDATE replacements array...\n`);
    const updateReplacements = [
      approval_status,
      approved_by,
      (approval_status === 'rejected' && rejection_reason) ? rejection_reason : null,
      id
    ];
    fs.appendFileSync('c:/prototype/pros/debug-approve.log', `Replacements: ${JSON.stringify(updateReplacements)}\n`);
    
    try {
      fs.appendFileSync('c:/prototype/pros/debug-approve.log', `Executing UPDATE query...\n`);
      await req.factoryDb.query(
        `UPDATE return_to_f1_requests 
         SET request_status = ?,
             approved_by = ?,
             approved_at = NOW(),
             rejection_reason = ?
         WHERE id = ?`,
        {
          replacements: updateReplacements,
          type: QueryTypes.UPDATE,
          transaction
        }
      );
      fs.appendFileSync('c:/prototype/pros/debug-approve.log', `UPDATE completed successfully\n`);
      logger.info(`UPDATE request completed successfully`);
    } catch (updateError) {
      fs.appendFileSync('c:/prototype/pros/debug-approve.log', `UPDATE FAILED: ${updateError.message}\n`);
      fs.appendFileSync('c:/prototype/pros/debug-approve.log', `Error stack: ${updateError.stack}\n`);
      logger.error(`UPDATE request failed:`, updateError);
      throw updateError;
    }

    fs.appendFileSync('c:/prototype/pros/debug-approve.log', `After UPDATE - approval_status: ${approval_status}\n`);
    let transferResult = null;

    // If approved, create transfer back to F1
    if (approval_status === 'approved') {
      fs.appendFileSync('c:/prototype/pros/debug-approve.log', `Status is approved - creating transfer...\n`);
      // Generate transfer number
      const date = new Date();
      const timestamp = Date.now();
      const transferNumber = `RTN-${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}-${timestamp}`;
      fs.appendFileSync('c:/prototype/pros/debug-approve.log', `Transfer number: ${transferNumber}\n`);
      
      // Create transfer in F2 database
      fs.appendFileSync('c:/prototype/pros/debug-approve.log', `Executing transfer INSERT...\n`);
      const transferInsertResult = await req.factoryDb.query(
        `INSERT INTO inter_factory_transfers (
          transfer_number,
          from_factory_id,
          to_factory_id,
          item_type,
          item_id,
          quantity,
          unit,
          status,
          request_notes,
          requested_by,
          reference_type
        ) VALUES (?, 2, 1, ?, ?, ?, 'pcs', 'completed', ?, ?, 'defect_return')`,
        {
          replacements: [
            transferNumber,
            request.item_type,
            request.item_id,
            request.quantity,
            `Return failed QC items - ${request.reason}`,
            approved_by
          ],
          type: QueryTypes.INSERT,
          transaction
        }
      );
      
      fs.appendFileSync('c:/prototype/pros/debug-approve.log', `Transfer INSERT result type: ${typeof transferInsertResult}, is array: ${Array.isArray(transferInsertResult)}\n`);
      const transferInsertId = transferInsertResult[0];
      fs.appendFileSync('c:/prototype/pros/debug-approve.log', `Transfer insert ID: ${transferInsertId}\n`);

      // Update return request with transfer_id
      fs.appendFileSync('c:/prototype/pros/debug-approve.log', `Updating return request with transfer_id: ${transferInsertId}\n`);
      await req.factoryDb.query(
        `UPDATE return_to_f1_requests SET transfer_id = ? WHERE id = ?`,
        {
          replacements: [transferInsertId, id],
          type: QueryTypes.UPDATE,
          transaction
        }
      );
      fs.appendFileSync('c:/prototype/pros/debug-approve.log', `Transfer_id UPDATE completed\n`);

      transferResult = {
        transfer_id: transferInsertId,
        transfer_number: transferNumber
      };

      logger.info(`Transfer created for return to F1: ${transferNumber}, ID: ${transferInsertId}`);
      fs.appendFileSync('c:/prototype/pros/debug-approve.log', `Transfer creation complete - ID: ${transferInsertId}\n`);
    }

    fs.appendFileSync('c:/prototype/pros/debug-approve.log', `Committing transaction...\n`);
    await transaction.commit();
    fs.appendFileSync('c:/prototype/pros/debug-approve.log', `Transaction committed successfully\n`);

    // Fetch updated request
    const updatedRequests = await req.factoryDb.query(
      `SELECT 
        r.*,
        qc.inspection_number,
        req_user.full_name as requester_name,
        app_user.full_name as approver_name
       FROM return_to_f1_requests r
       LEFT JOIN qc_inspections qc ON r.qc_inspection_id = qc.id
       LEFT JOIN users req_user ON r.requested_by = req_user.id
       LEFT JOIN users app_user ON r.approved_by = app_user.id
       WHERE r.id = ?`,
      { replacements: [id], type: QueryTypes.SELECT }
    );

    logger.info(`Return to F1 request ${approval_status}: ${request.request_number} by user ${approved_by}`);

    res.json({
      success: true,
      message: `Request return to F1 berhasil ${approval_status === 'approved' ? 'disetujui' : 'ditolak'}`,
      data: updatedRequests[0],
      transfer: transferResult
    });
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }
    logger.error('Error approving return to F1 request:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal memproses approval return to F1 request',
      error: error.message
    });
  }
};

/**
 * DELETE /api/return-to-f1/requests/:id
 * Cancel/delete return to F1 request
 */
exports.cancelRequest = async (req, res) => {
  const transaction = await req.factoryDb.transaction();
  
  try {
    const { id } = req.params;

    const requests = await req.factoryDb.query(
      `SELECT * FROM return_to_f1_requests WHERE id = ?`,
      { replacements: [id], type: QueryTypes.SELECT, transaction }
    );

    if (!requests || requests.length === 0) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Return to F1 request tidak ditemukan'
      });
    }

    const request = requests[0];

    // Can only cancel pending requests
    if (request.request_status !== 'pending') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Request yang sudah ${request.request_status} tidak dapat dibatalkan`
      });
    }

    await req.factoryDb.query(
      `DELETE FROM return_to_f1_requests WHERE id = ?`,
      { replacements: [id], type: QueryTypes.DELETE, transaction }
    );

    await transaction.commit();

    logger.info(`Return to F1 request cancelled: ${request.request_number}`);

    res.json({
      success: true,
      message: 'Request return to F1 berhasil dibatalkan'
    });
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }
    logger.error('Error cancelling return to F1 request:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal membatalkan return to F1 request',
      error: error.message
    });
  }
};
