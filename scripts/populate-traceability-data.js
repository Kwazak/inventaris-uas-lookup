/**
 * Populate Traceability & Flow Analysis Data
 * Creates comprehensive batch genealogy data for both factories
 * Database: MySQL (factory1_inventory, factory2_inventory)
 */

const mysql = require('mysql2/promise');

const DB_CONFIG = {
  factory1: {
    host: 'localhost',
    port: 3306,
    user: 'root',
    password: 'Kwazak_290906',
    database: 'factory1_inventory'
  },
  factory2: {
    host: 'localhost',
    port: 3306,
    user: 'root',
    password: 'Kwazak_290906',
    database: 'factory2_inventory'
  }
};

async function populateFactory1() {
  console.log('\n🏭 FACTORY 1 - Manufacturing Hub\n');
  console.log('Creating comprehensive traceability data...\n');
  
  const connection = await mysql.createConnection(DB_CONFIG.factory1);
  
  try {
    await connection.beginTransaction();
    
    // 1. Get existing materials and products
    const [materials] = await connection.query('SELECT id, name, sku FROM raw_materials WHERE status = "active" LIMIT 5');
    const [semiProducts] = await connection.query('SELECT id, name, sku FROM products WHERE type = "semi_finished" AND status = "active" LIMIT 3');
    const [finishedProducts] = await connection.query('SELECT id, name, sku FROM products WHERE type = "finished" AND status = "active" LIMIT 2');
    
    console.log(`✓ Found ${materials.length} raw materials`);
    console.log(`✓ Found ${semiProducts.length} semi-finished products`);
    console.log(`✓ Found ${finishedProducts.length} finished products\n`);
    
    if (materials.length === 0) {
      console.log('⚠️  No raw materials found. Creating samples...\n');
      await connection.query(`
        INSERT INTO raw_materials (name, sku, description, category, unit, unit_price, min_stock, status, created_by)
        VALUES 
        ('Besi Plat Tebal', 'RM-BESI-001', 'Besi plat tebal 5mm', 'Logam', 'kg', 25000, 500, 'active', 1),
        ('Aluminium Bar', 'RM-ALU-001', 'Aluminium bar 50mm', 'Logam', 'pcs', 35000, 200, 'active', 1),
        ('Plastik ABS Grade A', 'RM-PLAS-001', 'Plastik ABS grade A', 'Plastik', 'kg', 45000, 300, 'active', 1),
        ('Kabel Listrik 2.5mm', 'RM-CABLE-001', 'Kabel listrik NYM 2.5mm', 'Elektronik', 'meter', 8500, 1000, 'active', 1),
        ('Komponen PCB Board', 'RM-PCB-001', 'PCB board standar', 'Elektronik', 'pcs', 125000, 100, 'active', 1)
      `);
      [materials.length] = await connection.query('SELECT id, name, sku FROM raw_materials WHERE status = "active" LIMIT 5');
    }
    
    if (semiProducts.length === 0) {
      console.log('⚠️  No semi-finished products found. Creating samples...\n');
      await connection.query(`
        INSERT INTO products (name, sku, description, type, category, unit, unit_price, min_stock, status, created_by)
        VALUES 
        ('Rangka Mesin Type A', 'SEMI-RANGKA-A', 'Rangka mesin semi jadi tipe A', 'semi_finished', 'Komponen Utama', 'pcs', 350000, 50, 'active', 1),
        ('Panel Kontrol Digital', 'SEMI-PANEL-X', 'Panel kontrol digital semi jadi', 'semi_finished', 'Elektronik', 'pcs', 280000, 30, 'active', 1),
        ('Housing Unit Premium', 'SEMI-HOUSING-B', 'Housing unit semi jadi premium', 'semi_finished', 'Komponen', 'pcs', 220000, 40, 'active', 1)
      `);
      [semiProducts.length] = await connection.query('SELECT id, name, sku FROM products WHERE type = "semi_finished" AND status = "active" LIMIT 3');
    }
    
    if (finishedProducts.length === 0) {
      console.log('⚠️  No finished products found. Creating samples...\n');
      await connection.query(`
        INSERT INTO products (name, sku, description, type, category, unit, unit_price, min_stock, status, created_by)
        VALUES 
        ('Mesin Produksi Alpha Series', 'FG-MESIN-ALPHA', 'Mesin produksi lengkap Alpha Series', 'finished', 'Mesin Produksi', 'unit', 18500000, 5, 'active', 1),
        ('Mesin Produksi Beta Series', 'FG-MESIN-BETA', 'Mesin produksi lengkap Beta Series', 'finished', 'Mesin Produksi', 'unit', 22000000, 3, 'active', 1)
      `);
      [finishedProducts.length] = await connection.query('SELECT id, name, sku FROM products WHERE type = "finished" AND status = "active" LIMIT 2');
    }
    
    // Re-fetch after inserts
    const [allMaterials] = await connection.query('SELECT id, name, sku FROM raw_materials WHERE status = "active" LIMIT 5');
    const [allSemiProducts] = await connection.query('SELECT id, name, sku FROM products WHERE type = "semi_finished" AND status = "active" LIMIT 3');
    const [allFinishedProducts] = await connection.query('SELECT id, name, sku FROM products WHERE type = "finished" AND status = "active" LIMIT 2');
    
    const rmBatches = [];
    const semiBatches = [];
    const fgBatches = [];
    
    // 2. Create Raw Material Batches
    console.log('📦 Creating Raw Material Batches...');
    for (let i = 0; i < allMaterials.length; i++) {
      const material = allMaterials[i];
      const batchNumber = `BATCH-RM-F1-${material.sku}-${Date.now()}-${i}`;
      
      const [result] = await connection.query(`
        INSERT INTO batches (
          batch_number, material_id, item_type, initial_quantity, current_quantity,
          manufactured_date, expiry_date, factory_id, status, created_by
        ) VALUES (?, ?, 'raw_material', 2000, 1800, DATE_SUB(NOW(), INTERVAL 45 DAY), 
                  DATE_ADD(NOW(), INTERVAL 320 DAY), 1, 'available', 1)
      `, [batchNumber, material.id]);
      
      rmBatches.push({
        id: result.insertId,
        batch_number: batchNumber,
        material_id: material.id,
        material_name: material.name
      });
      
      console.log(`  ✓ ${batchNumber} - ${material.name} (${material.sku})`);
    }
    
    // 3. Create Semi-Finished Batches with genealogy
    console.log('\n📦 Creating Semi-Finished Product Batches...');
    for (let i = 0; i < allSemiProducts.length; i++) {
      const product = allSemiProducts[i];
      const batchNumber = `BATCH-SEMI-F1-${product.sku}-${Date.now()}-${i}`;
      
      const [result] = await connection.query(`
        INSERT INTO batches (
          batch_number, product_id, item_type, initial_quantity, current_quantity,
          manufactured_date, factory_id, status, created_by
        ) VALUES (?, ?, 'semi_finished', 800, 720, DATE_SUB(NOW(), INTERVAL 20 DAY), 
                  1, 'available', 1)
      `, [batchNumber, product.id]);
      
      semiBatches.push({
        id: result.insertId,
        batch_number: batchNumber,
        product_id: product.id,
        product_name: product.name
      });
      
      console.log(`  ✓ ${batchNumber} - ${product.name}`);
      
      // Link with 2-3 raw material batches
      const linkedRM = [
        rmBatches[i % rmBatches.length],
        rmBatches[(i + 1) % rmBatches.length],
        rmBatches[(i + 2) % rmBatches.length]
      ];
      
      for (const rm of linkedRM.slice(0, 2 + Math.floor(Math.random() * 2))) {
        await connection.query(`
          INSERT INTO product_genealogy (
            parent_batch_id, child_batch_id, parent_batch_number, child_batch_number,
            child_product_id, child_item_type, quantity_used, assembly_date, assembled_by, factory_id
          ) VALUES (?, ?, ?, ?, ?, 'semi_finished', ?, DATE_SUB(NOW(), INTERVAL 20 DAY), 1, 1)
        `, [result.insertId, rm.id, batchNumber, rm.batch_number, product.id, 
            120 + Math.floor(Math.random() * 80)]);
      }
      
      console.log(`    → Linked to ${linkedRM.length} raw material batches`);
    }
    
    // 4. Create Finished Product Batches with genealogy
    console.log('\n📦 Creating Finished Product Batches...');
    for (let i = 0; i < allFinishedProducts.length; i++) {
      const product = allFinishedProducts[i];
      const batchNumber = `BATCH-FG-F1-${product.sku}-${Date.now()}-${i}`;
      
      const [result] = await connection.query(`
        INSERT INTO batches (
          batch_number, product_id, item_type, initial_quantity, current_quantity,
          manufactured_date, factory_id, status, created_by
        ) VALUES (?, ?, 'finished_goods', 150, 130, DATE_SUB(NOW(), INTERVAL 10 DAY), 
                  1, 'available', 1)
      `, [batchNumber, product.id]);
      
      fgBatches.push({
        id: result.insertId,
        batch_number: batchNumber,
        product_id: product.id,
        product_name: product.name
      });
      
      console.log(`  ✓ ${batchNumber} - ${product.name}`);
      
      // Link with 2-3 semi-finished batches
      const linkedSemi = [
        semiBatches[i % semiBatches.length],
        semiBatches[(i + 1) % semiBatches.length],
        semiBatches[(i + 2) % semiBatches.length]
      ];
      
      for (const semi of linkedSemi.slice(0, 2 + Math.floor(Math.random() * 2))) {
        await connection.query(`
          INSERT INTO product_genealogy (
            parent_batch_id, child_batch_id, parent_batch_number, child_batch_number,
            child_product_id, child_item_type, quantity_used, assembly_date, assembled_by, factory_id
          ) VALUES (?, ?, ?, ?, ?, 'finished_goods', ?, DATE_SUB(NOW(), INTERVAL 10 DAY), 1, 1)
        `, [result.insertId, semi.id, batchNumber, semi.batch_number, product.id, 
            60 + Math.floor(Math.random() * 40)]);
      }
      
      console.log(`    → Linked to ${linkedSemi.length} semi-finished batches`);
    }
    
    await connection.commit();
    
    // Show summary
    const [stats] = await connection.query(`
      SELECT 
        (SELECT COUNT(*) FROM batches WHERE batch_number LIKE 'BATCH-%') as total_batches,
        (SELECT COUNT(*) FROM batches WHERE item_type = 'raw_material') as rm_batches,
        (SELECT COUNT(*) FROM batches WHERE item_type = 'semi_finished') as semi_batches,
        (SELECT COUNT(*) FROM batches WHERE item_type = 'finished') as fg_batches,
        (SELECT COUNT(*) FROM product_genealogy) as genealogy_links
    `);
    
    console.log('\n✅ Factory 1 Data Population Complete!\n');
    console.log('📊 Summary:');
    console.log(`   Total Batches: ${stats[0].total_batches}`);
    console.log(`   ├─ Raw Material: ${stats[0].rm_batches}`);
    console.log(`   ├─ Semi-Finished: ${stats[0].semi_batches}`);
    console.log(`   └─ Finished: ${stats[0].fg_batches}`);
    console.log(`   Genealogy Links: ${stats[0].genealogy_links}\n`);
    
    return { rmBatches, semiBatches, fgBatches };
    
  } catch (error) {
    await connection.rollback();
    console.error('❌ Error:', error.message);
    throw error;
  } finally {
    await connection.end();
  }
}

async function populateFactory2(f1Batches) {
  console.log('\n🏭 FACTORY 2 - Retail Hub (Assembly)\n');
  console.log('Creating assembly traceability data...\n');
  
  const connection = await mysql.createConnection(DB_CONFIG.factory2);
  
  try {
    await connection.beginTransaction();
    
    // Get or create assembly products
    let [assemblyProducts] = await connection.query(`
      SELECT id, name, sku FROM products WHERE status = 'active' LIMIT 3
    `);
    
    if (assemblyProducts.length === 0) {
      console.log('⚠️  No products found. Creating assembly products...\n');
      await connection.query(`
        INSERT INTO products (name, sku, description, category, unit, unit_price, min_stock, status, created_by)
        VALUES 
        ('Mesin Rakitan Premium X-Series', 'ASSY-PREMIUM-X', 'Mesin rakitan premium X-Series dengan kontrol digital', 'Mesin Rakitan', 'unit', 28500000, 3, 'active', 1),
        ('Mesin Rakitan Deluxe Y-Series', 'ASSY-DELUXE-Y', 'Mesin rakitan deluxe Y-Series full automation', 'Mesin Rakitan', 'unit', 35000000, 2, 'active', 1),
        ('Industrial Machine Z-Series', 'ASSY-INDUSTRIAL-Z', 'Industrial machine Z-Series heavy duty', 'Mesin Industri', 'unit', 42000000, 2, 'active', 1)
      `);
      [assemblyProducts] = await connection.query(`
        SELECT id, name, sku FROM products WHERE status = 'active' LIMIT 3
      `);
    }
    
    console.log(`✓ Found ${assemblyProducts.length} assembly products\n`);
    
    // Create assembly batches for each product
    console.log('📦 Creating Assembly Operations...');
    
    for (let i = 0; i < Math.min(assemblyProducts.length, 3); i++) {
      const product = assemblyProducts[i];
      
      // Simulate receiving inputs from Factory 1
      const inputBatches = [];
      const numInputs = 2 + Math.floor(Math.random() * 2); // 2-3 inputs
      
      for (let j = 0; j < numInputs; j++) {
        const inputBatchNumber = `BATCH-F1-INPUT-${product.sku}-${Date.now()}-${i}-${j}`;
        
        const [inputResult] = await connection.query(`
          INSERT INTO batches (
            batch_number, product_id, item_type, initial_quantity, current_quantity,
            manufactured_date, factory_id, status, source_type, created_by
          ) VALUES (?, ?, 'semi_finished', 200, 180, DATE_SUB(NOW(), INTERVAL 12 DAY), 
                    2, 'available', 'transfer', 1)
        `, [inputBatchNumber, product.id]);
        
        inputBatches.push({
          id: inputResult.insertId,
          batch_number: inputBatchNumber
        });
      }
      
      // Create output batch (assembled product)
      const outputBatchNumber = `BATCH-F2-ASSY-${product.sku}-${Date.now()}-${i}`;
      
      const [outputResult] = await connection.query(`
        INSERT INTO batches (
          batch_number, product_id, item_type, initial_quantity, current_quantity,
          manufactured_date, factory_id, status, source_type, created_by
        ) VALUES (?, ?, 'finished_goods', 120, 110, DATE_SUB(NOW(), INTERVAL 5 DAY), 
                  2, 'available', 'assembly', 1)
      `, [outputBatchNumber, product.id]);
      
      console.log(`  ✓ ${outputBatchNumber} - ${product.name}`);
      console.log(`    Inputs: ${inputBatches.map(b => b.batch_number.split('-').slice(-2).join('-')).join(', ')}`);
      
      // Link genealogy
      for (const input of inputBatches) {
        await connection.query(`
          INSERT INTO product_genealogy (
            parent_batch_id, child_batch_id, parent_batch_number, child_batch_number,
            child_product_id, child_item_type, quantity_used, assembly_date, assembled_by, factory_id
          ) VALUES (?, ?, ?, ?, ?, 'finished_goods', ?, DATE_SUB(NOW(), INTERVAL 5 DAY), 1, 2)
        `, [outputResult.insertId, input.id, outputBatchNumber, input.batch_number, 
            product.id, 80 + Math.floor(Math.random() * 40)]);
      }
      
      console.log(`    → Linked ${inputBatches.length} input batches to output\n`);
    }
    
    await connection.commit();
    
    // Show summary
    const [stats] = await connection.query(`
      SELECT 
        (SELECT COUNT(*) FROM batches) as total_batches,
        (SELECT COUNT(*) FROM batches WHERE source_type = 'transfer') as f1_inputs,
        (SELECT COUNT(*) FROM batches WHERE item_type = 'finished_goods') as assemblies,
        (SELECT COUNT(*) FROM product_genealogy) as genealogy_links
    `);
    
    console.log('✅ Factory 2 Data Population Complete!\n');
    console.log('📊 Summary:');
    console.log(`   Total Batches: ${stats[0].total_batches}`);
    console.log(`   ├─ F1 Inputs: ${stats[0].f1_inputs}`);
    console.log(`   └─ Assemblies: ${stats[0].assemblies}`);
    console.log(`   Genealogy Links: ${stats[0].genealogy_links}\n`);
    
  } catch (error) {
    await connection.rollback();
    console.error('❌ Error:', error.message);
    throw error;
  } finally {
    await connection.end();
  }
}

async function main() {
  console.log('═══════════════════════════════════════════════════════════');
  console.log('     POPULATE TRACEABILITY & FLOW ANALYSIS DATA');
  console.log('     MySQL Databases: factory1_inventory, factory2_inventory');
  console.log('═══════════════════════════════════════════════════════════');
  
  try {
    const f1Data = await populateFactory1();
    await populateFactory2(f1Data);
    
    console.log('═══════════════════════════════════════════════════════════');
    console.log('✅ ALL DATA POPULATED SUCCESSFULLY!');
    console.log('═══════════════════════════════════════════════════════════\n');
    
    console.log('🔍 You can now test in the application:');
    console.log('   1. Login and select Factory 1 or Factory 2');
    console.log('   2. Go to Dashboard');
    console.log('   3. Click "Search Batch" in Product Traceability');
    console.log('   4. Search for: BATCH-FG, BATCH-SEMI, BATCH-RM, or BATCH-F2-ASSY');
    console.log('   5. View the genealogy tree\n');
    
    console.log('📈 Flow Analysis should now display:');
    console.log('   - Material flow from RM → SEMI → FG (Factory 1)');
    console.log('   - Assembly flow F1 inputs → F2 output (Factory 2)');
    console.log('   - Proportional bars based on actual quantities\n');
    
  } catch (error) {
    console.error('\n❌ Failed to populate data:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  main();
}

module.exports = { populateFactory1, populateFactory2 };
