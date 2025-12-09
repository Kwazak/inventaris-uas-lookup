const mysql = require('mysql2/promise');

const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'Kwazak_290906',
  database: 'factory2_inventory',
  port: process.env.DB_PORT || 3306
};

async function seedQCDashboard() {
  let connection;
  
  try {
    connection = await mysql.createConnection(dbConfig);
    console.log('✓ Connected to factory2_inventory database');

    // 1. Get materials and products
    const [materials] = await connection.query('SELECT id, name FROM raw_materials ORDER BY id LIMIT 5');
    const [products] = await connection.query('SELECT id, name FROM products ORDER BY id LIMIT 5');
    
    console.log(`✓ Found ${materials.length} materials and ${products.length} products`);

    if (materials.length === 0 || products.length === 0) {
      console.log('⚠ Please seed materials and products first!');
      return;
    }

    // 2. Get inspector user (use admin if no inspector found)
    const inspectorId = 1; // Default admin user
    console.log(`✓ Using inspector ID: ${inspectorId}`);

    // 3. Create QC Standards for materials
    console.log('\n--- Creating QC Standards ---');
    let standardCount = 0;
    
    for (const material of materials) {
      // Dimensi standard
      await connection.query(`
        INSERT IGNORE INTO qc_standards 
        (standard_code, item_type, item_id, parameter_name, specification, min_value, max_value, target_value, unit, test_method, sampling_size, is_active, factory_id, created_at, updated_at)
        VALUES (?, 'material', ?, 'Dimensi', 'Pemeriksaan ukuran material', 95.0, 105.0, 100.0, 'cm', 'Pengukuran', 5, 1, 2, NOW(), NOW())
      `, [`MAT-${material.id}-DIM`, material.id]);
      
      // Visual standard
      await connection.query(`
        INSERT IGNORE INTO qc_standards 
        (standard_code, item_type, item_id, parameter_name, specification, unit, test_method, sampling_size, is_active, factory_id, created_at, updated_at)
        VALUES (?, 'material', ?, 'Kondisi Visual', 'Pemeriksaan visual cacat', 'visual', 'Inspeksi visual', 10, 1, 2, NOW(), NOW())
      `, [`MAT-${material.id}-VIS`, material.id]);
      
      standardCount += 2;
    }
    
    // Standards for products
    for (const product of products) {
      await connection.query(`
        INSERT IGNORE INTO qc_standards 
        (standard_code, item_type, item_id, parameter_name, specification, min_value, max_value, target_value, unit, test_method, sampling_size, is_active, factory_id, created_at, updated_at)
        VALUES (?, 'product', ?, 'Dimensi Produk', 'Pemeriksaan dimensi produk jadi', 98.0, 102.0, 100.0, 'cm', 'Pengukuran', 3, 1, 2, NOW(), NOW())
      `, [`PROD-${product.id}-DIM`, product.id]);
      
      await connection.query(`
        INSERT IGNORE INTO qc_standards 
        (standard_code, item_type, item_id, parameter_name, specification, unit, test_method, sampling_size, is_active, factory_id, created_at, updated_at)
        VALUES (?, 'product', ?, 'Finishing', 'Pemeriksaan kualitas finishing', 'visual', 'Inspeksi', 5, 1, 2, NOW(), NOW())
      `, [`PROD-${product.id}-FIN`, product.id]);
      
      standardCount += 2;
    }
    
    console.log(`✓ Created ${standardCount} QC standards`);

    // 4. Create QC Inspections
    console.log('\n--- Creating QC Inspections ---');
    let inspectionCount = 0;
    
    // Material inspections
    for (let i = 0; i < materials.length; i++) {
      const material = materials[i];
      
      // Create 3-5 inspections per material
      const numInspections = 3 + Math.floor(Math.random() * 3);
      
      for (let j = 0; j < numInspections; j++) {
        const daysAgo = Math.floor(Math.random() * 30);
        const inspectionDate = new Date();
        inspectionDate.setDate(inspectionDate.getDate() - daysAgo);
        
        const qtyInspected = 50 + Math.floor(Math.random() * 150); // 50-200 units
        const passRate = 0.75 + (Math.random() * 0.2); // 75-95% pass rate
        const qtyPassed = Math.floor(qtyInspected * passRate);
        const qtyFailed = qtyInspected - qtyPassed;
        
        const status = qtyFailed === 0 ? 'passed' : (qtyFailed > qtyInspected * 0.2 ? 'failed' : 'partial');
        const approvalStatus = status === 'passed' ? 'approved' : (status === 'failed' ? 'rejected' : 'pending');
        
        const inspectionNumber = `INS-MAT-${inspectionDate.getFullYear()}${String(inspectionDate.getMonth()+1).padStart(2,'0')}${String(inspectionCount+1).padStart(4,'0')}`;
        
        const [result] = await connection.query(`
          INSERT INTO qc_inspections 
          (inspection_number, inspection_date, reference_type, reference_number, inspector_id, 
           item_type, item_id, batch_number, quantity_inspected, quantity_passed, quantity_failed, 
           unit, status, approval_status, approved_by, approved_at, notes, factory_id, created_at, updated_at)
          VALUES (?, ?, 'purchase_order', ?, ?, 'material', ?, ?, ?, ?, ?, 'pcs', ?, ?, ?, ?, ?, 2, ?, ?)
        `, [
          inspectionNumber,
          inspectionDate,
          `PO-${Math.floor(Math.random() * 1000) + 1}`,
          inspectorId,
          material.id,
          `BATCH-${inspectionDate.getFullYear()}${String(inspectionDate.getMonth()+1).padStart(2,'0')}-${Math.floor(Math.random() * 100)}`,
          qtyInspected,
          qtyPassed,
          qtyFailed,
          status,
          approvalStatus,
          approvalStatus === 'approved' || approvalStatus === 'rejected' ? inspectorId : null,
          approvalStatus === 'approved' || approvalStatus === 'rejected' ? inspectionDate : null,
          status === 'failed' ? 'Ditemukan cacat pada inspeksi' : 'Inspeksi selesai',
          inspectionDate,
          inspectionDate
        ]);
        
        const inspectionId = result.insertId;
        
        // Add inspection details
        const [standards] = await connection.query(`
          SELECT id, standard_code, parameter_name, min_value, max_value, target_value 
          FROM qc_standards 
          WHERE item_type = 'material' AND item_id = ? AND is_active = 1
        `, [material.id]);
        
        for (const standard of standards) {
          const isPass = Math.random() > 0.2; // 80% pass rate per standard
          
          let measuredValue = null;
          let result = 'pass';
          let remarks = null;
          
          if (standard.min_value && standard.max_value) {
            // Numeric measurement
            if (isPass) {
              const range = standard.max_value - standard.min_value;
              measuredValue = standard.min_value + (Math.random() * range);
            } else {
              // Out of range
              measuredValue = Math.random() > 0.5 
                ? standard.max_value + (Math.random() * 5) 
                : standard.min_value - (Math.random() * 5);
              result = 'fail';
              remarks = 'Nilai di luar toleransi';
            }
          } else {
            // Visual inspection
            result = isPass ? 'pass' : 'fail';
            remarks = isPass ? 'Sesuai standar' : 'Ditemukan cacat visual';
          }
          
          await connection.query(`
            INSERT INTO qc_inspection_items 
            (inspection_id, standard_id, parameter_name, measured_value, min_value, max_value, target_value, unit, result, remarks, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
          `, [inspectionId, standard.id, measuredValue, result, remarks, inspectionDate]);
        }
        
        // Add defects if failed
        if (status === 'failed' || status === 'partial') {
          const [defectTypes] = await connection.query('SELECT id FROM qc_defect_types WHERE is_active = 1 ORDER BY RAND() LIMIT 2');
          
          for (const defectType of defectTypes) {
            await connection.query(`
              INSERT INTO qc_defects 
              (inspection_id, defect_type_id, quantity, description, created_at)
              VALUES (?, ?, ?, 'Cacat ditemukan saat inspeksi', ?)
            `, [inspectionId, defectType.id, Math.floor(Math.random() * qtyFailed) + 1, inspectionDate]);
          }
        }
        
        inspectionCount++;
      }
    }
    
    console.log(`✓ Created ${inspectionCount} material inspections`);

    // Product inspections
    let productInspectionCount = 0;
    
    for (const product of products) {
      const numInspections = 2 + Math.floor(Math.random() * 3);
      
      for (let j = 0; j < numInspections; j++) {
        const daysAgo = Math.floor(Math.random() * 30);
        const inspectionDate = new Date();
        inspectionDate.setDate(inspectionDate.getDate() - daysAgo);
        
        const qtyInspected = 20 + Math.floor(Math.random() * 80); // 20-100 units
        const passRate = 0.8 + (Math.random() * 0.15); // 80-95% pass rate
        const qtyPassed = Math.floor(qtyInspected * passRate);
        const qtyFailed = qtyInspected - qtyPassed;
        
        const status = qtyFailed === 0 ? 'passed' : (qtyFailed > qtyInspected * 0.15 ? 'failed' : 'partial');
        const approvalStatus = status === 'passed' ? 'approved' : (status === 'failed' ? 'rejected' : 'pending');
        
        const inspectionNumber = `INS-PROD-${inspectionDate.getFullYear()}${String(inspectionDate.getMonth()+1).padStart(2,'0')}${String(productInspectionCount+1).padStart(4,'0')}`;
        
        const [result] = await connection.query(`
          INSERT INTO qc_inspections 
          (inspection_number, inspection_date, reference_type, reference_number, inspector_id, 
           item_type, item_id, batch_number, quantity_inspected, quantity_passed, quantity_failed, 
           unit, status, approval_status, approved_by, approved_at, notes, factory_id, created_at, updated_at)
          VALUES (?, ?, 'work_order', ?, ?, 'product', ?, ?, ?, ?, ?, 'pcs', ?, ?, ?, ?, ?, 2, ?, ?)
        `, [
          inspectionNumber,
          inspectionDate,
          `WO-${Math.floor(Math.random() * 500) + 1}`,
          inspectorId,
          product.id,
          `BATCH-${inspectionDate.getFullYear()}${String(inspectionDate.getMonth()+1).padStart(2,'0')}-${Math.floor(Math.random() * 100)}`,
          qtyInspected,
          qtyPassed,
          qtyFailed,
          status,
          approvalStatus,
          approvalStatus === 'approved' || approvalStatus === 'rejected' ? inspectorId : null,
          approvalStatus === 'approved' || approvalStatus === 'rejected' ? inspectionDate : null,
          status === 'failed' ? 'Produk tidak memenuhi standar' : 'Inspeksi produk selesai',
          inspectionDate,
          inspectionDate
        ]);
        
        const inspectionId = result.insertId;
        
        // Add inspection details
        const [standards] = await connection.query(`
          SELECT id, standard_code, parameter_name, min_value, max_value 
          FROM qc_standards 
          WHERE item_type = 'product' AND item_id = ? AND is_active = 1
        `, [product.id]);
        
        for (const standard of standards) {
          const isPass = Math.random() > 0.15;
          
          let measuredValue = null;
          let result = 'pass';
          let remarks = null;
          
          if (standard.min_value && standard.max_value) {
            if (isPass) {
              const range = standard.max_value - standard.min_value;
              measuredValue = standard.min_value + (Math.random() * range);
            } else {
              measuredValue = Math.random() > 0.5 
                ? standard.max_value + (Math.random() * 3) 
                : standard.min_value - (Math.random() * 3);
              result = 'fail';
              remarks = 'Tidak sesuai spesifikasi';
            }
          } else {
            result = isPass ? 'pass' : 'fail';
            remarks = isPass ? 'Sesuai standar' : 'Ditemukan penyimpangan';
          }
          
          await connection.query(`
            INSERT INTO qc_inspection_items 
            (inspection_id, standard_id, parameter_name, measured_value, min_value, max_value, target_value, unit, result, remarks, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
          `, [inspectionId, standard.id, measuredValue, result, remarks, inspectionDate]);
        }
        
        if (status === 'failed' || status === 'partial') {
          const [defectTypes] = await connection.query('SELECT id FROM qc_defect_types WHERE is_active = 1 ORDER BY RAND() LIMIT 1');
          
          for (const defectType of defectTypes) {
            await connection.query(`
              INSERT INTO qc_defects 
              (inspection_id, defect_type_id, quantity, description, created_at)
              VALUES (?, ?, ?, 'Defect pada produk jadi', ?)
            `, [inspectionId, defectType.id, Math.floor(Math.random() * qtyFailed) + 1, inspectionDate]);
          }
        }
        
        productInspectionCount++;
      }
    }
    
    console.log(`✓ Created ${productInspectionCount} product inspections`);

    console.log('\n✅ QC Dashboard sample data created successfully!');
    console.log('\nSummary:');
    console.log(`- ${standardCount} QC Standards`);
    console.log(`- ${inspectionCount} Material Inspections`);
    console.log(`- ${productInspectionCount} Product Inspections`);

  } catch (error) {
    console.error('❌ Error:', error.message);
    throw error;
  } finally {
    if (connection) {
      await connection.end();
      console.log('\n✓ Connection closed');
    }
  }
}

seedQCDashboard()
  .then(() => {
    console.log('\n🎉 Done!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n💥 Failed:', error.message);
    process.exit(1);
  });
