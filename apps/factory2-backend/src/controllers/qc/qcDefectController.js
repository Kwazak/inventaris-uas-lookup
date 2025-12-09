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

    // 🔧 DELETE existing defects for this inspection first to prevent duplicates
    const deleteResult = await req.factoryDb.query(`
      DELETE FROM qc_defects WHERE inspection_id = ?
    `, {
      replacements: [inspection_id],
      type: QueryTypes.DELETE
    });
    
    logger.info(`🧹 Deleted existing defects for inspection ${inspection_id}: ${deleteResult ? 'success' : 'no rows deleted'}`);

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

    logger.info(`✅ Batch defects created: ${values.length} new defects for Inspection ID ${inspection_id}`);

    res.json({
      success: true,
      message: `${values.length} defect berhasil disimpan`,
      data: { count: values.length }
    });

  } catch (error) {
    logger.error('Error creating batch defects:', error.message);
    res.status(500).json({
      success: false,
      message: 'Gagal membuat batch defects'
    });
  }
};

// POST /api/qc/defects - Create new defect (single)
exports.createDefect = async (req, res) => {
  try {
    const {
      inspection_id,
      inspection_item_id,
      defect_type,
      defect_category,
      description,
      quantity,
      location,
      notes
    } = req.body;

    // Validate required fields
    if (!inspection_id || !defect_type || !defect_category || !quantity) {
      return res.status(400).json({
        success: false,
        message: 'inspection_id, defect_type, defect_category, dan quantity harus diisi'
      });
    }

    // Insert defect
    const [result] = await req.factoryDb.query(`
      INSERT INTO qc_defects 
      (inspection_id, inspection_item_id, defect_type, defect_category, description, 
       quantity, location, status, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?, NOW())
    `, {
      replacements: [
        inspection_id,
        inspection_item_id || null,
        defect_type,
        defect_category,
        description || '',
        quantity,
        location || '',
        notes || ''
      ],
      type: QueryTypes.INSERT
    });

    logger.info(`Defect created: ID ${result}, Type: ${defect_type}, Inspection: ${inspection_id}`);

    res.json({
      success: true,
      message: 'Defect berhasil dibuat',
      data: {
        id: result,
        inspection_id,
        defect_type,
        defect_category,
        quantity
      }
    });

  } catch (error) {
    logger.error('Error creating defect:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal membuat defect',
      error: error.message
    });
  }
};

// GET /api/qc/defects - Get all defects with filters
exports.getAllDefects = async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      inspection_id,
      item_type, 
      product_type,
      severity, 
      status,
      defect_type,
      corrective_action,
      search 
    } = req.query;

    const offset = (page - 1) * limit;
    const conditions = [];
    const params = [];

    // Filter by inspection_id - PENTING untuk memfilter defect berdasarkan inspection
    if (inspection_id) {
      conditions.push('d.inspection_id = ?');
      params.push(inspection_id);
    }

    // Add filters
    if (item_type) {
      conditions.push('i.item_type = ?');
      params.push(item_type);
    }
    
    if (product_type && item_type === 'product') {
      conditions.push('p.product_type = ?');
      params.push(product_type);
    }

    if (severity) {
      conditions.push('d.defect_category = ?');
      params.push(severity);
    }

    if (status) {
      conditions.push('d.status = ?');
      params.push(status);
    }

    if (defect_type) {
      conditions.push('d.defect_type = ?');
      params.push(defect_type);
    }

    if (corrective_action) {
      conditions.push('d.corrective_action LIKE ?');
      params.push(`%${corrective_action}%`);
    }

    if (search) {
      conditions.push('(d.defect_type LIKE ? OR d.description LIKE ? OR i.inspection_number LIKE ?)');
      const searchPattern = `%${search}%`;
      params.push(searchPattern, searchPattern, searchPattern);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Count total - MUST have same JOINs as main query for WHERE conditions to work
    const countQuery = `
      SELECT COUNT(*) as total
      FROM qc_defects d
      INNER JOIN qc_inspections i ON d.inspection_id = i.id
      LEFT JOIN raw_materials m ON i.item_type = 'material' AND i.item_id = m.id
      LEFT JOIN products p ON i.item_type = 'product' AND i.item_id = p.id
      ${whereClause}
    `;
    
    const [countResult] = await req.factoryDb.query(countQuery, {
      replacements: params,
      type: QueryTypes.SELECT
    });

    const total = countResult.total;

    // Get defects
    const defectsQuery = `
      SELECT 
        d.id,
        d.inspection_id,
        d.defect_type,
        d.defect_category as severity,
        d.description,
        d.quantity,
        d.location,
        d.corrective_action,
        d.status,
        d.notes,
        d.created_at,
        i.inspection_number,
        i.item_type,
        i.item_id,
        i.batch_number,
        i.inspection_date,
        CASE 
          WHEN i.item_type = 'material' THEN m.name
          WHEN i.item_type = 'product' THEN p.name
        END as item_name,
        CASE 
          WHEN i.item_type = 'material' THEN m.sku
          WHEN i.item_type = 'product' THEN p.sku
        END as item_sku,
        u.full_name as action_taken_by_name
      FROM qc_defects d
      INNER JOIN qc_inspections i ON d.inspection_id = i.id
      LEFT JOIN raw_materials m ON i.item_type = 'material' AND i.item_id = m.id
      LEFT JOIN products p ON i.item_type = 'product' AND i.item_id = p.id
      LEFT JOIN factory_auth.users u ON d.action_taken_by = u.id
      ${whereClause}
      ORDER BY d.created_at DESC
      LIMIT ? OFFSET ?
    `;

    const defects = await req.factoryDb.query(defectsQuery, {
      replacements: [...params, parseInt(limit), parseInt(offset)],
      type: QueryTypes.SELECT
    });

    res.json({
      success: true,
      data: {
        defects: defects,
        pagination: {
          total: total,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(total / limit)
        }
      }
    });

  } catch (error) {
    logger.error('Error getting defects:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil data defect',
      error: error.message
    });
  }
};

// GET /api/qc/defects/:id - Get defect by ID
exports.getDefectById = async (req, res) => {
  try {
    const { id } = req.params;

    const [defect] = await req.factoryDb.query(`
      SELECT 
        d.*,
        i.inspection_number,
        i.item_type,
        i.batch_number,
        CASE 
          WHEN i.item_type = 'material' THEN m.name
          WHEN i.item_type = 'product' THEN p.name
        END as item_name,
        u.full_name as action_taken_by_name
      FROM qc_defects d
      INNER JOIN qc_inspections i ON d.inspection_id = i.id
      LEFT JOIN raw_materials m ON i.item_type = 'material' AND i.item_id = m.id
      LEFT JOIN products p ON i.item_type = 'product' AND i.item_id = p.id
      LEFT JOIN factory_auth.users u ON d.action_taken_by = u.id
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
    logger.error('Error getting defect by ID:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil data defect',
      error: error.message
    });
  }
};

// PUT /api/qc/defects/:id - Update defect
exports.updateDefect = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      defect_type,
      defect_category,
      description,
      quantity,
      location,
      corrective_action,
      status,
      notes
    } = req.body;

    const updateFields = [];
    const updateParams = [];

    // Allow updating defect details
    if (defect_type !== undefined) {
      updateFields.push('defect_type = ?');
      updateParams.push(defect_type);
    }

    if (defect_category !== undefined) {
      updateFields.push('defect_category = ?');
      updateParams.push(defect_category);
    }

    if (description !== undefined) {
      updateFields.push('description = ?');
      updateParams.push(description);
    }

    if (quantity !== undefined) {
      updateFields.push('quantity = ?');
      updateParams.push(quantity);
    }

    if (location !== undefined) {
      updateFields.push('location = ?');
      updateParams.push(location);
    }

    if (corrective_action !== undefined) {
      updateFields.push('corrective_action = ?');
      updateParams.push(corrective_action);
    }

    if (status !== undefined) {
      updateFields.push('status = ?');
      updateParams.push(status);
      
      if (status !== 'open') {
        updateFields.push('action_taken_by = ?');
        updateFields.push('action_taken_at = NOW()');
        updateParams.push(req.user?.id || 1); // Use authenticated user ID
      }
    }

    if (notes !== undefined) {
      updateFields.push('notes = ?');
      updateParams.push(notes);
    }

    if (updateFields.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Tidak ada data yang diupdate'
      });
    }

    updateFields.push('updated_at = NOW()');
    updateParams.push(id);

    await req.factoryDb.query(`
      UPDATE qc_defects 
      SET ${updateFields.join(', ')}
      WHERE id = ?
    `, {
      replacements: updateParams,
      type: QueryTypes.UPDATE
    });

    logger.info(`Defect ${id} updated successfully`);

    res.json({
      success: true,
      message: 'Defect berhasil diupdate'
    });

  } catch (error) {
    logger.error('Error updating defect:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengupdate defect',
      error: error.message
    });
  }
};
