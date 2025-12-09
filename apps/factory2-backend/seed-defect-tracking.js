const mysql = require('mysql2/promise');

const dbConfig = {
  host: 'localhost',
  user: 'root',
  password: 'Kwazak_290906',
  database: 'factory2_inventory',
  port: 3306
};

async function seedDefects() {
  let conn;
  
  try {
    conn = await mysql.createConnection(dbConfig);
    console.log('✓ Connected to factory2_inventory');

    // Get all inspections
    const [inspections] = await conn.query(`
      SELECT i.id, i.inspection_number, i.item_type, i.item_id, i.status, i.quantity_failed,
             CASE 
               WHEN i.item_type = 'material' THEN m.name
               WHEN i.item_type = 'product' THEN p.name
             END as item_name
      FROM qc_inspections i
      LEFT JOIN raw_materials m ON i.item_type = 'material' AND i.item_id = m.id
      LEFT JOIN products p ON i.item_type = 'product' AND i.item_id = p.id
      WHERE i.factory_id = 2
      ORDER BY i.inspection_date DESC
    `);

    console.log(`\n✓ Found ${inspections.length} inspections`);

    // Defect types for materials
    const materialDefectTypes = [
      { type: 'Dimensi Tidak Sesuai', category: 'major', desc: 'Ukuran material tidak sesuai spesifikasi' },
      { type: 'Cacat Permukaan', category: 'minor', desc: 'Goresan atau noda pada permukaan material' },
      { type: 'Retak/Pecah', category: 'critical', desc: 'Material mengalami keretakan atau pecah' },
      { type: 'Warna Tidak Sesuai', category: 'minor', desc: 'Warna material tidak sesuai standar' },
      { type: 'Kotoran/Kontaminasi', category: 'major', desc: 'Terdapat kotoran atau kontaminasi pada material' },
      { type: 'Bau Tidak Normal', category: 'minor', desc: 'Material mengeluarkan bau yang tidak normal' }
    ];

    // Defect types for products
    const productDefectTypes = [
      { type: 'Jahitan Tidak Rapi', category: 'major', desc: 'Jahitan produk tidak rapi atau putus' },
      { type: 'Lem Berlebih', category: 'minor', desc: 'Lem meluber keluar dari area yang seharusnya' },
      { type: 'Bentuk Asimetris', category: 'major', desc: 'Bentuk produk tidak simetris' },
      { type: 'Warna Belang', category: 'minor', desc: 'Warna produk tidak merata' },
      { type: 'Komponen Hilang', category: 'critical', desc: 'Ada komponen produk yang hilang' },
      { type: 'Finishing Buruk', category: 'minor', desc: 'Kualitas finishing produk kurang baik' },
      { type: 'Sol Lepas', category: 'critical', desc: 'Sol sepatu lepas atau tidak menempel kuat' }
    ];

    let defectCount = 0;
    
    console.log('\n--- Creating Defect Records ---');

    for (const inspection of inspections) {
      // Skip inspections with status 'passed' or no failed quantity
      if (inspection.status === 'passed' || inspection.quantity_failed <= 0) {
        continue;
      }

      const qtyFailed = parseFloat(inspection.quantity_failed);
      const defectTypes = inspection.item_type === 'material' ? materialDefectTypes : productDefectTypes;
      
      // Randomly select 1-3 defect types for this inspection
      const numDefects = Math.min(1 + Math.floor(Math.random() * 3), Math.ceil(qtyFailed / 2));
      const selectedDefects = [];
      
      for (let i = 0; i < numDefects; i++) {
        const defect = defectTypes[Math.floor(Math.random() * defectTypes.length)];
        if (!selectedDefects.find(d => d.type === defect.type)) {
          selectedDefects.push(defect);
        }
      }

      // Get inspection items for this inspection
      const [inspectionItems] = await conn.query(`
        SELECT id FROM qc_inspection_items 
        WHERE inspection_id = ? AND result = 'fail'
        LIMIT 1
      `, [inspection.id]);

      const inspectionItemId = inspectionItems.length > 0 ? inspectionItems[0].id : null;

      // Create defect records
      for (const defect of selectedDefects) {
        // Calculate defect quantity (distribute failed quantity among defects)
        const defectQty = Math.max(1, Math.floor(qtyFailed / selectedDefects.length));
        
        // Random location
        const locations = [
          'Area depan',
          'Area belakang',
          'Sisi kiri',
          'Sisi kanan',
          'Bagian atas',
          'Bagian bawah',
          'Bagian tengah'
        ];
        const location = locations[Math.floor(Math.random() * locations.length)];

        // Random status
        const statuses = ['open', 'open', 'in_progress', 'resolved']; // Higher chance for 'open'
        const status = statuses[Math.floor(Math.random() * statuses.length)];

        // Corrective action
        const correctiveActions = {
          'critical': 'Material/produk dipisahkan dan akan dikembalikan ke supplier/dibuang',
          'major': 'Dilakukan rework atau perbaikan jika memungkinkan',
          'minor': 'Dicatat dan diinformasikan untuk perbaikan batch berikutnya'
        };

        const correctiveAction = status !== 'open' ? correctiveActions[defect.category] : null;
        const actionTakenBy = status !== 'open' ? 1 : null; // User ID 1 (admin)
        const actionTakenAt = status !== 'open' ? new Date() : null;

        // Insert defect
        await conn.query(`
          INSERT INTO qc_defects 
          (inspection_id, inspection_item_id, defect_type, defect_category, description, 
           quantity, location, corrective_action, action_taken_by, action_taken_at, status, notes, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
        `, [
          inspection.id,
          inspectionItemId,
          defect.type,
          defect.category,
          defect.desc,
          defectQty,
          location,
          correctiveAction,
          actionTakenBy,
          actionTakenAt,
          status,
          `Defect ditemukan pada ${inspection.item_name} - ${inspection.inspection_number}`
        ]);

        defectCount++;
        console.log(`  ✓ ${defect.type} (${defect.category}) - Qty: ${defectQty} - ${inspection.item_name}`);
      }
    }

    console.log(`\n✅ Created ${defectCount} defect records`);

    // Summary by category
    const [summary] = await conn.query(`
      SELECT 
        defect_category,
        COUNT(*) as count,
        SUM(quantity) as total_qty
      FROM qc_defects
      GROUP BY defect_category
      ORDER BY 
        CASE defect_category
          WHEN 'critical' THEN 1
          WHEN 'major' THEN 2
          WHEN 'minor' THEN 3
        END
    `);

    console.log('\n--- Defect Summary ---');
    for (const row of summary) {
      console.log(`${row.defect_category.toUpperCase().padEnd(10)} : ${row.count} defects (${row.total_qty} units)`);
    }

    // Summary by type
    const [typesSummary] = await conn.query(`
      SELECT 
        defect_type,
        defect_category,
        COUNT(*) as occurrences,
        SUM(quantity) as total_qty
      FROM qc_defects
      GROUP BY defect_type, defect_category
      ORDER BY total_qty DESC
      LIMIT 10
    `);

    console.log('\n--- Top 10 Defect Types ---');
    for (const row of typesSummary) {
      console.log(`${row.defect_type.padEnd(25)} (${row.defect_category}): ${row.occurrences} times, ${row.total_qty} units`);
    }

    // Summary by status
    const [statusSummary] = await conn.query(`
      SELECT 
        status,
        COUNT(*) as count
      FROM qc_defects
      GROUP BY status
    `);

    console.log('\n--- Defect Status ---');
    for (const row of statusSummary) {
      console.log(`${row.status.toUpperCase().padEnd(15)} : ${row.count} defects`);
    }

  } catch (error) {
    console.error('❌ Error:', error.message);
    throw error;
  } finally {
    if (conn) await conn.end();
    console.log('\n✓ Connection closed');
  }
}

seedDefects()
  .then(() => {
    console.log('\n🎉 Defect tracking data seeded successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n💥 Failed:', error.message);
    process.exit(1);
  });
