const { QueryTypes } = require('sequelize');
const logger = require('../../config/logger');

// GET /api/qc/defect-types - Get predefined defect types by category
exports.getDefectTypes = async (req, res) => {
  try {
    const { item_type } = req.query; // material, semi_finished, or product

    // Defect types for raw materials (bahan baku)
    const materialDefectTypes = {
      physical: [
        { code: 'RAW_PHYS_001', name: 'Material sobek/berlubang', description: 'Material mengalami sobekan atau lubang' },
        { code: 'RAW_PHYS_002', name: 'Permukaan tidak rata', description: 'Permukaan material bergelombang atau tidak rata' },
        { code: 'RAW_PHYS_003', name: 'Tepi tidak rapi', description: 'Potongan tepi material tidak rapi' },
        { code: 'RAW_PHYS_004', name: 'Tekstur kasar', description: 'Tekstur permukaan terlalu kasar' },
        { code: 'RAW_PHYS_005', name: 'Material keras/kaku', description: 'Material terlalu keras atau kaku' },
        { code: 'RAW_PHYS_006', name: 'Material lembek/tipis', description: 'Material terlalu lembek atau tipis' }
      ],
      dimensional: [
        { code: 'RAW_DIM_001', name: 'Ukuran tidak sesuai', description: 'Dimensi material tidak sesuai spesifikasi' },
        { code: 'RAW_DIM_002', name: 'Ketebalan tidak konsisten', description: 'Ketebalan material tidak merata' },
        { code: 'RAW_DIM_003', name: 'Panjang kurang/lebih', description: 'Panjang material tidak sesuai order' },
        { code: 'RAW_DIM_004', name: 'Lebar tidak sesuai', description: 'Lebar material berbeda dari standar' }
      ],
      visual: [
        { code: 'RAW_VIS_001', name: 'Warna tidak sesuai/belang', description: 'Warna tidak match atau tidak merata' },
        { code: 'RAW_VIS_002', name: 'Noda/kotoran', description: 'Terdapat noda atau kotoran pada material' },
        { code: 'RAW_VIS_003', name: 'Goresan/lecet', description: 'Material tergores atau lecet' },
        { code: 'RAW_VIS_004', name: 'Fading/pudar', description: 'Warna pudar atau memudar' },
        { code: 'RAW_VIS_005', name: 'Bercak/spot', description: 'Terdapat bercak atau spot pada material' }
      ],
      quality: [
        { code: 'RAW_QUAL_001', name: 'Material grade rendah', description: 'Kualitas material dibawah standar' },
        { code: 'RAW_QUAL_002', name: 'Bau tidak normal', description: 'Material berbau menyengat atau tidak normal' },
        { code: 'RAW_QUAL_003', name: 'Mudah rusak/rapuh', description: 'Material mudah robek atau rapuh' },
        { code: 'RAW_QUAL_004', name: 'Tidak elastis', description: 'Material kehilangan elastisitas' },
        { code: 'RAW_QUAL_005', name: 'Kontaminasi', description: 'Material terkontaminasi bahan lain' }
      ],
      packaging: [
        { code: 'RAW_PACK_001', name: 'Kemasan rusak', description: 'Kemasan material rusak atau terbuka' },
        { code: 'RAW_PACK_002', name: 'Label tidak sesuai', description: 'Label material tidak match dengan isi' },
        { code: 'RAW_PACK_003', name: 'Quantity kurang', description: 'Jumlah material kurang dari yang tertera' },
        { code: 'RAW_PACK_004', name: 'Penyimpanan tidak baik', description: 'Material disimpan dengan tidak baik' }
      ],
      other: [
        { code: 'RAW_OTHER_001', name: 'Lainnya', description: 'Defect bahan baku diluar kategori standar' }
      ]
    };

    // Defect types for finished products (produk jadi)
    const productDefectTypes = {
      upper: [
        { code: 'UPPER_001', name: 'Material sobek', description: 'Material upper sobek atau berlubang' },
        { code: 'UPPER_002', name: 'Warna belang/pudar', description: 'Warna tidak merata atau pudar' },
        { code: 'UPPER_003', name: 'Strap putus/longgar', description: 'Tali atau strap putus atau kendor' },
        { code: 'UPPER_004', name: 'Logo rusak/hilang', description: 'Logo tidak sempurna atau hilang' },
        { code: 'UPPER_005', name: 'Tekstur kasar', description: 'Permukaan upper tidak halus' },
        { code: 'UPPER_006', name: 'Lipatan tidak rapi', description: 'Lipatan material tidak sempurna' },
        { code: 'UPPER_007', name: 'Ukuran tidak pas', description: 'Upper tidak sesuai pola' }
      ],
      sole: [
        { code: 'SOLE_001', name: 'Sol lepas/mudah copot', description: 'Sol tidak menempel dengan baik' },
        { code: 'SOLE_002', name: 'Lem keluar berlebih', description: 'Lem terlihat di luar area yang seharusnya' },
        { code: 'SOLE_003', name: 'Retak/pecah', description: 'Sol retak atau pecah' },
        { code: 'SOLE_004', name: 'Bentuk tidak simetris', description: 'Bentuk sol kiri-kanan tidak sama' },
        { code: 'SOLE_005', name: 'Permukaan tidak rata', description: 'Permukaan sol tidak rata' },
        { code: 'SOLE_006', name: 'Warna belang', description: 'Warna sol tidak merata' },
        { code: 'SOLE_007', name: 'Bubble/gelembung', description: 'Ada gelembung udara di sol' },
        { code: 'SOLE_008', name: 'Terlalu keras/lembek', description: 'Kepadatan sol tidak sesuai standar' }
      ],
      stitching: [
        { code: 'STITCH_001', name: 'Jahitan putus/longgar', description: 'Jahitan terputus atau kendor' },
        { code: 'STITCH_002', name: 'Jahitan tidak rapi', description: 'Jahitan tidak lurus atau rapi' },
        { code: 'STITCH_003', name: 'Benang keluar', description: 'Benang muncul keluar' },
        { code: 'STITCH_004', name: 'Jarak tidak konsisten', description: 'Jarak antar jahitan tidak sama' },
        { code: 'STITCH_005', name: 'Benang putus', description: 'Benang jahitan putus' },
        { code: 'STITCH_006', name: 'Jahitan berkerut', description: 'Material berkerut akibat jahitan terlalu kencang' }
      ],
      finishing: [
        { code: 'FINISH_001', name: 'Noda/kotoran', description: 'Ada noda atau kotoran yang menempel' },
        { code: 'FINISH_002', name: 'Goresan', description: 'Ada goresan pada permukaan' },
        { code: 'FINISH_003', name: 'Cat mengelupas', description: 'Lapisan cat terkelupas' },
        { code: 'FINISH_004', name: 'Bau menyengat', description: 'Bau lem atau bahan kimia terlalu kuat' },
        { code: 'FINISH_005', name: 'Permukaan kasar', description: 'Finishing tidak halus' },
        { code: 'FINISH_006', name: 'Warna tidak sesuai', description: 'Warna finishing berbeda dari standar' }
      ],
      sizing: [
        { code: 'SIZE_001', name: 'Ukuran tidak sesuai', description: 'Ukuran tidak match dengan standar' },
        { code: 'SIZE_002', name: 'Kiri-kanan beda ukuran', description: 'Ukuran kiri dan kanan berbeda' },
        { code: 'SIZE_003', name: 'Terlalu sempit/longgar', description: 'Pas tidak sesuai dengan size chart' },
        { code: 'SIZE_004', name: 'Panjang tidak sama', description: 'Panjang kiri-kanan tidak sama' }
      ],
      assembly: [
        { code: 'ASM_001', name: 'Pemasangan tidak sempurna', description: 'Komponen tidak terpasang dengan baik' },
        { code: 'ASM_002', name: 'Posisi komponen salah', description: 'Posisi pemasangan tidak tepat' },
        { code: 'ASM_003', name: 'Komponen hilang', description: 'Ada komponen yang tidak terpasang' },
        { code: 'ASM_004', name: 'Komponen rusak saat assembly', description: 'Komponen rusak saat proses perakitan' }
      ],
      packaging: [
        { code: 'PACK_001', name: 'Kemasan rusak', description: 'Box atau kemasan rusak' },
        { code: 'PACK_002', name: 'Label salah', description: 'Label size atau produk tidak sesuai' },
        { code: 'PACK_003', name: 'Aksesoris kurang', description: 'Tag atau aksesoris tidak lengkap' },
        { code: 'PACK_004', name: 'Box kotor', description: 'Kemasan kotor atau bernoda' }
      ],
      functional: [
        { code: 'FUNC_001', name: 'Tidak nyaman dipakai', description: 'Produk tidak nyaman saat digunakan' },
        { code: 'FUNC_002', name: 'Mudah rusak', description: 'Produk mudah rusak saat penggunaan normal' },
        { code: 'FUNC_003', name: 'Tidak tahan lama', description: 'Durabilitas produk tidak sesuai standar' }
      ],
      other: [
        { code: 'OTHER_001', name: 'Lainnya', description: 'Defect diluar kategori standar' }
      ]
    };

    // Return appropriate defect types based on item_type
    let defectTypes;
    if (item_type === 'material') {
      defectTypes = materialDefectTypes;
    } else {
      // For product and semi_finished, use product defect types
      defectTypes = productDefectTypes;
    }

    res.json({
      success: true,
      data: defectTypes
    });
  } catch (error) {
    logger.error('Error getting defect types:', error.message);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil defect types'
    });
  }
};

// POST /api/qc/defects/batch - Create multiple defects at once
exports.createDefectsBatch = async (req, res) => {
  try {
    const { inspection_id, defects, notes } = req.body;

    // Validate
    if (!inspection_id || !Array.isArray(defects) || defects.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'inspection_id dan defects array harus diisi'
      });
    }

    // Build batch insert query
    const values = [];
    const replacements = [];

    for (const defect of defects) {
      if (!defect.defect_type || !defect.defect_category || !defect.quantity || defect.quantity <= 0) {
        continue; // Skip invalid entries
      }

      values.push('(?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())');
      replacements.push(
        inspection_id,
        defect.inspection_item_id || null,
        defect.defect_type,
        defect.defect_category,
        defect.description || '',
        defect.quantity,
        defect.location || '',
        defect.image_urls || '', // Add image URLs
        notes || ''
      );
    }

    if (values.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Tidak ada defect yang valid untuk disimpan'
      });
    }

    // Execute batch insert
    await req.factoryDb.query(`
      INSERT INTO qc_defects 
      (inspection_id, inspection_item_id, defect_type, defect_category, 
       description, quantity, location, image_url, notes, created_at)
      VALUES ${values.join(', ')}
    `, {
      replacements,
      type: QueryTypes.INSERT
    });

    logger.info(`Batch defects created: ${defects.length} defects for Inspection ID ${inspection_id}`);

    res.json({
      success: true,
      message: `${defects.length} defect berhasil disimpan`,
      data: { count: defects.length }
    });

  } catch (error) {
    logger.error('Error creating batch defects:', error.message);
    res.status(500).json({
      success: false,
      message: 'Gagal membuat batch defects'
    });
  }
};

/**
 * Get all defects with filters
 */
exports.getAllDefects = async (req, res) => {
  try {
    const factoryId = req.user?.factory_id || 1;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    
    const { severity, status, defect_type, item_type, product_type, corrective_action } = req.query;
    
    // Build WHERE clause
    let whereClauses = ['i.factory_id = ?'];
    let params = [factoryId];
    
    if (severity) {
      whereClauses.push('d.defect_category = ?');
      params.push(severity);
    }
    
    if (status) {
      whereClauses.push('d.status = ?');
      params.push(status);
    }
    
    if (defect_type) {
      whereClauses.push('d.defect_type = ?');
      params.push(defect_type);
    }
    
    if (item_type) {
      whereClauses.push('i.item_type = ?');
      params.push(item_type);
    }
    
    if (product_type) {
      whereClauses.push('i.product_type = ?');
      params.push(product_type);
    }
    
    if (corrective_action) {
      whereClauses.push('d.corrective_action LIKE ?');
      params.push(`%${corrective_action}%`);
    }
    
    const whereClause = whereClauses.join(' AND ');
    
    // Get total count
    const [countResult] = await req.factoryDb.query(`
      SELECT COUNT(*) as total
      FROM qc_defects d
      INNER JOIN qc_inspections i ON d.inspection_id = i.id
      WHERE ${whereClause}
    `, { replacements: params, type: QueryTypes.SELECT });
    
    const total = countResult.total;
    
    // Get defects
    const defects = await req.factoryDb.query(`
      SELECT 
        d.*,
        i.inspection_number,
        i.inspection_date,
        i.item_type,
        i.item_id,
        i.batch_number,
        CASE 
          WHEN i.item_type = 'material' THEN m.name
          WHEN i.item_type = 'product' THEN p.name
          WHEN i.item_type = 'semi_finished' THEN p.name
          ELSE NULL
        END as item_name,
        CASE 
          WHEN i.item_type = 'material' THEN m.sku
          WHEN i.item_type = 'product' THEN p.sku
          WHEN i.item_type = 'semi_finished' THEN p.sku
          ELSE NULL
        END as item_sku
      FROM qc_defects d
      INNER JOIN qc_inspections i ON d.inspection_id = i.id
      LEFT JOIN raw_materials m ON i.item_type = 'material' AND i.item_id = m.id
      LEFT JOIN products p ON (i.item_type = 'product' OR i.item_type = 'semi_finished') AND i.item_id = p.id
      WHERE ${whereClause}
      ORDER BY d.created_at DESC
      LIMIT ? OFFSET ?
    `, { 
      replacements: [...params, limit, offset], 
      type: QueryTypes.SELECT 
    });
    
    res.json({
      success: true,
      data: {
        defects,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    console.error('Get defects error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil data defect',
      error: error.message
    });
  }
};

/**
 * Get defect by ID
 */
exports.getDefectById = async (req, res) => {
  try {
    const { id } = req.params;
    
    const [defect] = await req.factoryDb.query(`
      SELECT 
        d.*,
        i.inspection_number,
        i.inspection_date,
        i.item_type,
        i.item_id,
        i.batch_number,
        i.reference_type,
        i.reference_number,
        CASE 
          WHEN i.item_type = 'material' THEN m.name
          WHEN i.item_type = 'product' THEN p.name
          WHEN i.item_type = 'semi_finished' THEN p.name
          ELSE NULL
        END as item_name,
        CASE 
          WHEN i.item_type = 'material' THEN m.sku
          WHEN i.item_type = 'product' THEN p.sku
          WHEN i.item_type = 'semi_finished' THEN p.sku
          ELSE NULL
        END as item_sku
      FROM qc_defects d
      INNER JOIN qc_inspections i ON d.inspection_id = i.id
      LEFT JOIN raw_materials m ON i.item_type = 'material' AND i.item_id = m.id
      LEFT JOIN products p ON (i.item_type = 'product' OR i.item_type = 'semi_finished') AND i.item_id = p.id
      WHERE d.id = ?
    `, { 
      replacements: [id], 
      type: QueryTypes.SELECT 
    });
    
    if (!defect) {
      return res.status(404).json({
        success: false,
        message: 'Defect tidak ditemukan'
      });
    }
    
    res.json({
      success: true,
      data: defect
    });
  } catch (error) {
    console.error('Get defect by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil data defect',
      error: error.message
    });
  }
};

/**
 * Create new defect
 */
exports.createDefect = async (req, res) => {
  try {
    const {
      inspection_id,
      defect_type,
      defect_category,
      description,
      quantity,
      unit,
      location,
      root_cause,
      corrective_action,
      rework_cost,
      responsible_party
    } = req.body;
    
    const userId = req.user?.id || 1;
    
    // Validate inspection exists
    const [inspection] = await req.factoryDb.query(`
      SELECT id, item_type FROM qc_inspections WHERE id = ?
    `, { 
      replacements: [inspection_id], 
      type: QueryTypes.SELECT 
    });
    
    if (!inspection) {
      return res.status(404).json({
        success: false,
        message: 'Inspeksi tidak ditemukan'
      });
    }
    
    // ✅ Auto-generate defect code
    const { generateDefectCode } = require('./qcHelpers');
    const defectCode = await generateDefectCode();
    
    // ✅ For material defects: default action to "Return to supplier"
    let finalCorrectiveAction = corrective_action;
    if (inspection.item_type === 'material' && !corrective_action) {
      finalCorrectiveAction = 'Return to supplier for replacement';
    }
    
    // Insert defect
    const [result] = await req.factoryDb.query(`
      INSERT INTO qc_defects (
        defect_code,
        inspection_id,
        defect_type,
        defect_category,
        description,
        quantity,
        unit,
        location,
        root_cause,
        corrective_action,
        rework_cost,
        responsible_party,
        status,
        reported_by,
        reported_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, NOW())
    `, {
      replacements: [
        defectCode,  // ✅ Auto-generated
        inspection_id,
        defect_type,
        defect_category,
        description,
        quantity,
        unit,
        location,
        root_cause,
        finalCorrectiveAction,  // ✅ Default to "Return to supplier" for materials
        inspection.item_type === 'material' ? null : rework_cost, // No rework cost for materials
        responsible_party,
        userId
      ],
      type: QueryTypes.INSERT
    });
    
    res.json({
      success: true,
      message: 'Defect berhasil dibuat',
      data: {
        id: result
      }
    });
  } catch (error) {
    console.error('Create defect error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal membuat defect',
      error: error.message
    });
  }
};

/**
 * Update defect
 */
exports.updateDefect = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      defect_name,
      defect_type,
      defect_category,
      severity,
      description,
      quantity,
      unit,
      location,
      defect_location,
      root_cause,
      root_cause_detail,
      corrective_action,
      rework_cost,
      responsible_party,
      status,
      resolution_notes
    } = req.body;
    
    // Check if defect exists
    const [existing] = await req.factoryDb.query(`
      SELECT d.id, d.defect_code, i.item_type 
      FROM qc_defects d
      INNER JOIN qc_inspections i ON d.inspection_id = i.id
      WHERE d.id = ?
    `, { 
      replacements: [id], 
      type: QueryTypes.SELECT 
    });
    
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Defect tidak ditemukan'
      });
    }
    
    // Build update query
    const updates = [];
    const params = [];
    
    // ✅ Auto-generate defect_code if NULL (for old defects created before this feature)
    if (!existing.defect_code) {
      const { generateDefectCode } = require('./qcHelpers');
      const newDefectCode = await generateDefectCode();
      updates.push('defect_code = ?');
      params.push(newDefectCode);
    }
    
    if (defect_name !== undefined) {
      updates.push('defect_name = ?');
      params.push(defect_name);
    }
    if (defect_type !== undefined) {
      updates.push('defect_type = ?');
      params.push(defect_type);
    }
    if (defect_category !== undefined) {
      updates.push('defect_category = ?');
      params.push(defect_category);
    }
    if (severity !== undefined) {
      updates.push('severity = ?');
      params.push(severity);
    }
    if (description !== undefined) {
      updates.push('description = ?');
      params.push(description);
    }
    if (quantity !== undefined) {
      updates.push('quantity = ?');
      params.push(quantity);
    }
    if (unit !== undefined) {
      updates.push('unit = ?');
      params.push(unit);
    }
    if (location !== undefined) {
      updates.push('location = ?');
      params.push(location);
    }
    if (defect_location !== undefined) {
      updates.push('defect_location = ?');
      params.push(defect_location);
    }
    if (root_cause !== undefined) {
      updates.push('root_cause = ?');
      params.push(root_cause);
    }
    if (root_cause_detail !== undefined) {
      updates.push('root_cause_detail = ?');
      params.push(root_cause_detail);
    }
    if (corrective_action !== undefined) {
      updates.push('corrective_action = ?');
      params.push(corrective_action);
    }
    if (rework_cost !== undefined && existing.item_type !== 'material') {
      updates.push('rework_cost = ?');
      params.push(rework_cost);
    }
    if (responsible_party !== undefined) {
      updates.push('responsible_party = ?');
      params.push(responsible_party);
    }
    if (status !== undefined) {
      updates.push('status = ?');
      params.push(status);
    }
    if (resolution_notes !== undefined) {
      updates.push('resolution_notes = ?');
      params.push(resolution_notes);
    }
    
    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Tidak ada data yang diupdate'
      });
    }
    
    params.push(id);
    
    await req.factoryDb.query(`
      UPDATE qc_defects 
      SET ${updates.join(', ')}, updated_at = NOW()
      WHERE id = ?
    `, {
      replacements: params,
      type: QueryTypes.UPDATE
    });
    
    // Fetch updated defect to return with defect_code
    const [updatedDefect] = await req.factoryDb.query(`
      SELECT d.*, i.item_type, i.batch_number, i.reference_number,
             u1.full_name as reported_by_name,
             u2.full_name as action_taken_by_name
      FROM qc_defects d
      INNER JOIN qc_inspections i ON d.inspection_id = i.id
      LEFT JOIN factory_auth.users u1 ON d.reported_by = u1.id
      LEFT JOIN factory_auth.users u2 ON d.action_taken_by = u2.id
      WHERE d.id = ?
    `, {
      replacements: [id],
      type: QueryTypes.SELECT
    });
    
    res.json({
      success: true,
      message: 'Defect berhasil diupdate',
      data: updatedDefect
    });
  } catch (error) {
    console.error('Update defect error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal update defect',
      error: error.message
    });
  }
};

/**
 * Delete defect
 */
exports.deleteDefect = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if defect exists
    const [existing] = await req.factoryDb.query(`
      SELECT id FROM qc_defects WHERE id = ?
    `, { 
      replacements: [id], 
      type: QueryTypes.SELECT 
    });
    
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Defect tidak ditemukan'
      });
    }
    
    await req.factoryDb.query(`
      DELETE FROM qc_defects WHERE id = ?
    `, {
      replacements: [id],
      type: QueryTypes.DELETE
    });
    
    res.json({
      success: true,
      message: 'Defect berhasil dihapus'
    });
  } catch (error) {
    console.error('Delete defect error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal menghapus defect',
      error: error.message
    });
  }
};
