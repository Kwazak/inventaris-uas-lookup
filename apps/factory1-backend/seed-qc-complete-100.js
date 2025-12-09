/**
 * SEED 100 COMPLETE QC DATA FOR FACTORY 1
 * 
 * Creates:
 * - 50 Material QC Inspections (from Purchase Orders)
 * - 50 Product QC Inspections (from Work Orders)
 * - Auto-creates defects for failed inspections
 * - Verifies data appears in QC Dashboard
 */

const mysql = require('mysql2/promise');

// Database configuration
const DB_CONFIG = {
  host: 'localhost',
  user: 'root',
  password: 'Kwazak_290906',
  database: 'factory1_inventory'
};

const log = {
  success: (msg) => console.log(`\x1b[32m✅ ${msg}\x1b[0m`),
  error: (msg) => console.log(`\x1b[31m❌ ${msg}\x1b[0m`),
  info: (msg) => console.log(`\x1b[34mℹ️  ${msg}\x1b[0m`),
  warning: (msg) => console.log(`\x1b[33m⚠️  ${msg}\x1b[0m`),
  section: (msg) => console.log(`\n\x1b[36m${'='.repeat(70)}\n${msg}\n${'='.repeat(70)}\x1b[0m`)
};

// Track created data
const createdData = {
  inspections: [],
  defects: [],
  materials: [],
  products: []
};

/**
 * Generate random number between min and max
 */
function random(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Generate random date in the last 30 days
 */
function randomDate(daysAgo = 30) {
  const date = new Date();
  date.setDate(date.getDate() - random(0, daysAgo));
  return date.toISOString().split('T')[0];
}

/**
 * Generate inspection number
 */
function generateInspectionNumber(type, index) {
  const typeCode = type === 'material' ? 'MAT' : 'PROD';
  const timestamp = Date.now();
  return `INS-F1-${typeCode}-${timestamp}-${String(index).padStart(3, '0')}`;
}

/**
 * Get materials from database
 */
async function getMaterials(conn) {
  const [materials] = await conn.query(
    'SELECT id, sku, name FROM raw_materials WHERE factory_id = 1 LIMIT 10'
  );
  return materials.map(m => ({ ...m, unit: 'kg' }));
}

/**
 * Get products from database
 */
async function getProducts(conn) {
  const [products] = await conn.query(
    'SELECT id, sku, name FROM products WHERE factory_id = 1 LIMIT 10'
  );
  return products.map(p => ({ ...p, unit: 'pcs' }));
}

/**
 * Create QC Standard for item
 */
async function createQCStandard(conn, itemType, itemId, index) {
  const criteria = [
    { name: 'Ukuran', min: 95, max: 105, target: 100, unit: 'mm' },
    { name: 'Warna', min: 80, max: 100, target: 95, unit: 'score' },
    { name: 'Kekuatan', min: 90, max: 110, target: 100, unit: 'kg' }
  ];
  
  const criterion = criteria[index % criteria.length];
  const standardCode = `STD-${itemType.toUpperCase()}-${itemId}-${Date.now()}-${index}`;
  
  const [result] = await conn.query(`
    INSERT INTO qc_standards 
    (standard_code, item_type, item_id, parameter_name, min_value, max_value, 
     target_value, unit, is_active, factory_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1, NOW())
    ON DUPLICATE KEY UPDATE id=LAST_INSERT_ID(id)
  `, [standardCode, itemType, itemId, criterion.name, criterion.min, criterion.max, 
      criterion.target, criterion.unit]);
  
  return result.insertId;
}

/**
 * Create Material QC Inspection
 */
async function createMaterialInspection(conn, material, index) {
  const inspectionNumber = generateInspectionNumber('material', index);
  const inspectionDate = randomDate();
  const quantityInspected = random(500, 2000);
  
  // Random pass/fail ratio
  const passRate = random(60, 95) / 100;
  const quantityPassed = Math.floor(quantityInspected * passRate);
  const quantityFailed = quantityInspected - quantityPassed;
  
  // Determine status
  let status = 'passed';
  if (quantityFailed > 0 && quantityPassed > 0) {
    status = 'partial';
  } else if (quantityFailed > 0 && quantityPassed === 0) {
    status = 'failed';
  }
  
  const approvalStatus = random(0, 10) > 2 ? 'approved' : 'pending';
  
  // Insert inspection
  const [result] = await conn.query(`
    INSERT INTO qc_inspections
    (inspection_number, inspection_date, reference_type, reference_number,
     inspector_id, item_type, item_id, batch_number, quantity_inspected,
     quantity_passed, quantity_failed, unit, status, approval_status,
     notes, factory_id, created_at)
    VALUES (?, ?, 'purchase_order', ?, 1, 'material', ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, NOW())
  `, [
    inspectionNumber,
    inspectionDate,
    `PO-F1-${Date.now()}-${index}`,
    material.id,
    `BATCH-MAT-${Date.now()}-${index}`,
    quantityInspected,
    quantityPassed,
    quantityFailed,
    material.unit || 'kg',
    status,
    approvalStatus,
    `Material QC for ${material.name}`
  ]);
  
  const inspectionId = result.insertId;
  
  // Create inspection items
  const criterionTypes = ['dimensional', 'visual', 'functional'];
  
  for (let i = 0; i < random(2, 4); i++) {
    const criterionType = criterionTypes[i % criterionTypes.length];
    const standardId = await createQCStandard(conn, 'material', material.id, i);
    const targetValue = random(90, 110);
    const measuredValue = random(70, 115);
    const result = measuredValue >= 90 && measuredValue <= 110 ? 'pass' : 'fail';
    
    await conn.query(`
      INSERT INTO qc_inspection_items
      (inspection_id, standard_id, parameter_name, measured_value,
       min_value, max_value, target_value, unit, result, remarks, created_at)
      VALUES (?, ?, ?, ?, 85, 115, ?, 'unit', ?, ?, NOW())
    `, [
      inspectionId,
      standardId,
      `Check ${criterionType}`,
      measuredValue,
      targetValue,
      result,
      `${criterionType} check: ${result}`
    ]);
    
    // Create defect if failed
    if (result === 'fail' && quantityFailed > 0) {
      const defectCategories = {
        dimensional: 'major',
        visual: 'minor',
        functional: 'critical'
      };
      
      const defectTypes = {
        dimensional: 'Dimensi Tidak Sesuai',
        visual: 'Cacat Permukaan',
        functional: 'Komponen Hilang'
      };
      
      const locations = [
        'QC Inspection Area - Line 1',
        'QC Inspection Area - Line 2',
        'Receiving Dock - Gate A',
        'Warehouse Section B',
        'Production Floor - Station 3'
      ];
      
      const rootCauses = {
        dimensional: 'Toleransi mesin produksi tidak dikalibrasi dengan benar',
        visual: 'Proses finishing kurang optimal, kontaminasi material',
        functional: 'Kesalahan assembly, komponen tidak terpasang sempurna'
      };
      
      const correctiveActions = {
        dimensional: 'Kalibrasi ulang mesin, inspeksi dimensi lebih ketat',
        visual: 'Perbaikan proses finishing, kontrol kebersihan area produksi',
        functional: 'Pelatihan operator assembly, checklist komponen lengkap'
      };
      
      const defectQty = Math.ceil(quantityFailed / random(2, 4));
      const defectCode = `DEF-MAT-${Date.now()}-${i}-${index}`;
      const reworkCost = (defectQty * random(5000, 25000)).toFixed(2);
      
      const [defectResult] = await conn.query(`
        INSERT INTO qc_defects
        (inspection_id, defect_type, defect_category, description,
         quantity, location, corrective_action, status, notes, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?, NOW())
      `, [
        inspectionId,
        defectTypes[criterionType],
        defectCategories[criterionType],
        `${material.name} - ${defectTypes[criterionType]} | Root Cause: ${rootCauses[criterionType]} | Defect Code: ${defectCode} | Rework Cost: Rp ${reworkCost} | Created By: QC Inspector (ID: 1)`,
        defectQty,
        locations[random(0, locations.length - 1)],
        correctiveActions[criterionType],
        `Auto-created from inspection ${inspectionNumber} | Severity: ${defectCategories[criterionType]}`
      ]);
      
      createdData.defects.push(defectResult.insertId);
    }
  }
  
  createdData.inspections.push(inspectionId);
  
  return {
    id: inspectionId,
    number: inspectionNumber,
    material: material.name,
    status,
    defects: quantityFailed > 0 ? 1 : 0
  };
}

/**
 * Create Product QC Inspection
 */
async function createProductInspection(conn, product, index) {
  const inspectionNumber = generateInspectionNumber('product', index);
  const inspectionDate = randomDate();
  const quantityInspected = random(100, 500);
  
  // Products usually have better pass rate
  const passRate = random(80, 98) / 100;
  const quantityPassed = Math.floor(quantityInspected * passRate);
  const quantityFailed = quantityInspected - quantityPassed;
  
  let status = 'passed';
  if (quantityFailed > 0 && quantityPassed > 0) {
    status = 'partial';
  } else if (quantityFailed > 0 && quantityPassed === 0) {
    status = 'failed';
  }
  
  const approvalStatus = random(0, 10) > 1 ? 'approved' : 'pending';
  
  const [result] = await conn.query(`
    INSERT INTO qc_inspections
    (inspection_number, inspection_date, reference_type, reference_number,
     inspector_id, item_type, item_id, batch_number, quantity_inspected,
     quantity_passed, quantity_failed, unit, status, approval_status,
     notes, factory_id, created_at)
    VALUES (?, ?, 'work_order', ?, 1, 'product', ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, NOW())
  `, [
    inspectionNumber,
    inspectionDate,
    `WO-F1-${Date.now()}-${index}`,
    product.id,
    `BATCH-PROD-${Date.now()}-${index}`,
    quantityInspected,
    quantityPassed,
    quantityFailed,
    product.unit || 'pcs',
    status,
    approvalStatus,
    `Product QC for ${product.name}`
  ]);
  
  const inspectionId = result.insertId;
  
  // Create inspection items
  const criterionTypes = ['dimensional', 'visual', 'functional'];
  
  for (let i = 0; i < random(2, 4); i++) {
    const criterionType = criterionTypes[i % criterionTypes.length];
    const standardId = await createQCStandard(conn, 'product', product.id, i);
    const targetValue = random(95, 105);
    const measuredValue = random(85, 110);
    const result = measuredValue >= 92 && measuredValue <= 108 ? 'pass' : 'fail';
    
    await conn.query(`
      INSERT INTO qc_inspection_items
      (inspection_id, standard_id, parameter_name, measured_value,
       min_value, max_value, target_value, unit, result, remarks, created_at)
      VALUES (?, ?, ?, ?, 90, 110, ?, 'unit', ?, ?, NOW())
    `, [
      inspectionId,
      standardId,
      `Check ${criterionType}`,
      measuredValue,
      targetValue,
      result,
      `${criterionType} check: ${result}`
    ]);
    
    // Create defect if failed
    if (result === 'fail' && quantityFailed > 0) {
      const defectCategories = {
        dimensional: 'major',
        visual: 'minor',
        functional: 'critical'
      };
      
      const defectTypes = {
        dimensional: 'Dimensi Tidak Sesuai',
        visual: 'Cacat Permukaan',
        functional: 'Komponen Hilang'
      };
      
      const locations = [
        'Production Line A - Station 5',
        'Production Line B - Station 8',
        'Final Assembly - Gate 2',
        'Packaging Area - Zone 3',
        'Quality Lab - Testing Room'
      ];
      
      const rootCauses = {
        dimensional: 'Setup mesin CNC tidak presisi, tool wear berlebihan',
        visual: 'Kualitas cat kurang baik, proses curing tidak optimal',
        functional: 'Human error saat assembly, missing parts dari supplier'
      };
      
      const correctiveActions = {
        dimensional: 'Setup ulang mesin CNC, ganti tool, training operator',
        visual: 'Ganti supplier cat, optimasi parameter curing, kontrol suhu',
        functional: 'Implementasi poka-yoke, checklist assembly, audit supplier'
      };
      
      const defectQty = Math.ceil(quantityFailed / random(2, 4));
      const defectCode = `DEF-PROD-${Date.now()}-${i}-${index}`;
      const reworkCost = (defectQty * random(10000, 50000)).toFixed(2);
      
      const [defectResult] = await conn.query(`
        INSERT INTO qc_defects
        (inspection_id, defect_type, defect_category, description,
         quantity, location, corrective_action, status, notes, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?, NOW())
      `, [
        inspectionId,
        defectTypes[criterionType],
        defectCategories[criterionType],
        `${product.name} - ${defectTypes[criterionType]} | Root Cause: ${rootCauses[criterionType]} | Defect Code: ${defectCode} | Rework Cost: Rp ${reworkCost} | Created By: QC Supervisor (ID: 1)`,
        defectQty,
        locations[random(0, locations.length - 1)],
        correctiveActions[criterionType],
        `Auto-created from inspection ${inspectionNumber} | Severity: ${defectCategories[criterionType]} | Priority: High`
      ]);
      
      createdData.defects.push(defectResult.insertId);
    }
  }
  
  createdData.inspections.push(inspectionId);
  
  return {
    id: inspectionId,
    number: inspectionNumber,
    product: product.name,
    status,
    defects: quantityFailed > 0 ? 1 : 0
  };
}

/**
 * Get QC Dashboard Stats
 */
async function getDashboardStats(conn) {
  const [stats] = await conn.query(`
    SELECT 
      COUNT(*) as total_inspections,
      SUM(CASE WHEN status = 'passed' THEN 1 ELSE 0 END) as total_passed,
      SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as total_failed,
      SUM(CASE WHEN status = 'partial' THEN 1 ELSE 0 END) as total_partial,
      SUM(CASE WHEN approval_status = 'pending' THEN 1 ELSE 0 END) as pending_approvals
    FROM qc_inspections
    WHERE factory_id = 1
  `);
  
  const [defectStats] = await conn.query(`
    SELECT 
      defect_category,
      COUNT(*) as count,
      SUM(quantity) as total_quantity
    FROM qc_defects d
    INNER JOIN qc_inspections i ON d.inspection_id = i.id
    WHERE i.factory_id = 1
    GROUP BY defect_category
  `);
  
  return {
    inspections: stats[0],
    defects: defectStats
  };
}

/**
 * Main seeding function
 */
async function seedQCData() {
  let conn;
  
  try {
    log.section('🌱 SEEDING 100 QC DATA FOR FACTORY 1');
    
    // Connect to database
    log.info('Connecting to database...');
    conn = await mysql.createConnection(DB_CONFIG);
    log.success('Database connected');
    
    // Get materials and products
    log.info('\nGetting materials and products...');
    const materials = await getMaterials(conn);
    const products = await getProducts(conn);
    
    if (materials.length === 0) {
      log.error('No materials found in Factory 1');
      return;
    }
    
    if (products.length === 0) {
      log.error('No products found in Factory 1');
      return;
    }
    
    log.success(`Found ${materials.length} materials and ${products.length} products`);
    createdData.materials = materials.map(m => m.id);
    createdData.products = products.map(p => p.id);
    
    // Create 50 Material Inspections
    log.section('CREATING 50 MATERIAL QC INSPECTIONS');
    
    for (let i = 0; i < 50; i++) {
      const material = materials[i % materials.length];
      const inspection = await createMaterialInspection(conn, material, i + 1);
      
      if ((i + 1) % 10 === 0) {
        log.info(`Created ${i + 1}/50 material inspections...`);
      }
    }
    
    log.success('✅ 50 Material inspections created');
    
    // Create 50 Product Inspections
    log.section('CREATING 50 PRODUCT QC INSPECTIONS');
    
    for (let i = 0; i < 50; i++) {
      const product = products[i % products.length];
      const inspection = await createProductInspection(conn, product, i + 1);
      
      if ((i + 1) % 10 === 0) {
        log.info(`Created ${i + 1}/50 product inspections...`);
      }
    }
    
    log.success('✅ 50 Product inspections created');
    
    // Get dashboard stats
    log.section('📊 QC DASHBOARD STATISTICS - FACTORY 1');
    
    const stats = await getDashboardStats(conn);
    
    log.info('\n📈 Inspection Summary:');
    console.log(`  Total Inspections: ${stats.inspections.total_inspections}`);
    console.log(`  Passed: ${stats.inspections.total_passed}`);
    console.log(`  Failed: ${stats.inspections.total_failed}`);
    console.log(`  Partial: ${stats.inspections.total_partial}`);
    console.log(`  Pending Approvals: ${stats.inspections.pending_approvals}`);
    
    const passRate = stats.inspections.total_inspections > 0 
      ? ((stats.inspections.total_passed / stats.inspections.total_inspections) * 100).toFixed(2)
      : 0;
    console.log(`  Pass Rate: ${passRate}%`);
    
    log.info('\n🔴 Defect Summary:');
    if (stats.defects.length > 0) {
      stats.defects.forEach(defect => {
        console.log(`  ${defect.defect_category}: ${defect.count} defects (${defect.total_quantity} units)`);
      });
    } else {
      console.log('  No defects found');
    }
    
    // Summary
    log.section('✅ SEEDING COMPLETE');
    
    console.log('\n📝 Created Data Summary:');
    console.log(`  Materials Used: ${materials.length}`);
    console.log(`  Products Used: ${products.length}`);
    console.log(`  Total Inspections: ${createdData.inspections.length}`);
    console.log(`  Total Defects: ${createdData.defects.length}`);
    
    log.success('\n🎉 100 QC data successfully seeded to Factory 1!');
    log.info('Check QC Dashboard at Factory 1 to see the data\n');
    
  } catch (error) {
    log.error(`Seeding failed: ${error.message}`);
    console.error(error);
  } finally {
    if (conn) {
      await conn.end();
      log.info('Database connection closed');
    }
  }
}

// Run seeding
seedQCData().catch(console.error);
