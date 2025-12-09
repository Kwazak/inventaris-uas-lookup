const mysql = require('mysql2/promise');

const dbConfig = {
  host: 'localhost',
  user: 'root',
  password: 'Kwazak_290906',
  database: 'factory2_inventory',
  port: 3306
};

async function seed() {
  let conn;
  
  try {
    conn = await mysql.createConnection(dbConfig);
    console.log('✓ Connected');

    // Get data
    const [materials] = await conn.query('SELECT id, name FROM raw_materials LIMIT 5');
    const [products] = await conn.query('SELECT id, name FROM products LIMIT 5');
    
    console.log(`✓ Found ${materials.length} materials, ${products.length} products`);

    // Create standards
    console.log('\n--- QC Standards ---');
    let stdCount = 0;
    
    for (const mat of materials) {
      await conn.query(`
        INSERT IGNORE INTO qc_standards 
        (standard_code, item_type, item_id, parameter_name, specification, min_value, max_value, target_value, unit, test_method, sampling_size, is_active, factory_id)
        VALUES (?, 'material', ?, 'Dimensi', 'Ukuran material', 95, 105, 100, 'cm', 'Pengukuran', 5, 1, 2)
      `, [`MAT-${mat.id}-DIM`, mat.id]);
      stdCount++;
    }
    
    for (const prod of products) {
      await conn.query(`
        INSERT IGNORE INTO qc_standards 
        (standard_code, item_type, item_id, parameter_name, specification, min_value, max_value, target_value, unit, test_method, sampling_size, is_active, factory_id)
        VALUES (?, 'product', ?, 'Dimensi', 'Ukuran produk', 98, 102, 100, 'cm', 'Pengukuran', 3, 1, 2)
      `, [`PROD-${prod.id}-DIM`, prod.id]);
      stdCount++;
    }
    
    console.log(`✓ ${stdCount} standards`);

    // Create inspections
    console.log('\n--- Inspections ---');
    let inspCount = 0;
    
    for (const mat of materials) {
      for (let i = 0; i < 3; i++) {
        const date = new Date();
        date.setDate(date.getDate() - Math.floor(Math.random() * 30));
        
        const qty = 100;
        const passed = 80 + Math.floor(Math.random() * 20);
        const failed = qty - passed;
        const status = failed === 0 ? 'passed' : (failed > 10 ? 'failed' : 'partial');
        
        const [res] = await conn.query(`
          INSERT INTO qc_inspections 
          (inspection_number, inspection_date, reference_type, reference_number, inspector_id, item_type, item_id, 
           batch_number, quantity_inspected, quantity_passed, quantity_failed, unit, status, approval_status, factory_id)
          VALUES (?, ?, 'purchase_order', ?, 1, 'material', ?, ?, ?, ?, ?, 'pcs', ?, 'approved', 2)
        `, [
          `INS-MAT-${date.getFullYear()}${String(date.getMonth()+1).padStart(2,'0')}${String(Date.now()).slice(-6)}`,
          date,
          `PO-${Math.floor(Math.random() * 1000)}`,
          mat.id,
          `BATCH-${Math.floor(Math.random() * 1000)}`,
          qty,
          passed,
          failed,
          status
        ]);
        
        const inspId = res.insertId;
        
        // Add inspection items
        const [stds] = await conn.query('SELECT * FROM qc_standards WHERE item_type="material" AND item_id=? LIMIT 1', [mat.id]);
        
        if (stds.length > 0) {
          const std = stds[0];
          const minVal = parseFloat(std.min_value);
          const maxVal = parseFloat(std.max_value);
          const targetVal = parseFloat(std.target_value);
          const measured = parseFloat((minVal + (Math.random() * (maxVal - minVal))).toFixed(2));
          const result = 'pass';
          
          await conn.query(`
            INSERT INTO qc_inspection_items 
            (inspection_id, standard_id, parameter_name, measured_value, min_value, max_value, target_value, unit, result, remarks)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'OK')
          `, [inspId, std.id, std.parameter_name, measured, minVal, maxVal, targetVal, std.unit, result]);
        }
        
        inspCount++;
      }
    }
    
    for (const prod of products) {
      for (let i = 0; i < 2; i++) {
        const date = new Date();
        date.setDate(date.getDate() - Math.floor(Math.random() * 30));
        
        const qty = 50;
        const passed = 45 + Math.floor(Math.random() * 5);
        const failed = qty - passed;
        const status = failed === 0 ? 'passed' : 'partial';
        
        const [res] = await conn.query(`
          INSERT INTO qc_inspections 
          (inspection_number, inspection_date, reference_type, reference_number, inspector_id, item_type, item_id, 
           batch_number, quantity_inspected, quantity_passed, quantity_failed, unit, status, approval_status, factory_id)
          VALUES (?, ?, 'work_order', ?, 1, 'product', ?, ?, ?, ?, ?, 'pcs', ?, 'approved', 2)
        `, [
          `INS-PROD-${date.getFullYear()}${String(date.getMonth()+1).padStart(2,'0')}${String(Date.now()).slice(-6)}`,
          date,
          `WO-${Math.floor(Math.random() * 500)}`,
          prod.id,
          `BATCH-${Math.floor(Math.random() * 1000)}`,
          qty,
          passed,
          failed,
          status
        ]);
        
        const inspId = res.insertId;
        
        const [stds] = await conn.query('SELECT * FROM qc_standards WHERE item_type="product" AND item_id=? LIMIT 1', [prod.id]);
        
        if (stds.length > 0) {
          const std = stds[0];
          const minVal = parseFloat(std.min_value);
          const maxVal = parseFloat(std.max_value);
          const targetVal = parseFloat(std.target_value);
          const measured = parseFloat((minVal + (Math.random() * (maxVal - minVal))).toFixed(2));
          const result = 'pass';
          
          await conn.query(`
            INSERT INTO qc_inspection_items 
            (inspection_id, standard_id, parameter_name, measured_value, min_value, max_value, target_value, unit, result, remarks)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'OK')
          `, [inspId, std.id, std.parameter_name, measured, minVal, maxVal, targetVal, std.unit, result]);
        }
        
        inspCount++;
      }
    }
    
    console.log(`✓ ${inspCount} inspections`);

    console.log('\n✅ Done!');
    console.log(`Summary: ${stdCount} standards, ${inspCount} inspections`);

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    if (conn) await conn.end();
  }
}

seed().then(() => process.exit(0)).catch(() => process.exit(1));
