/**
 * Format Program Data Script
 * Reset semua data transaksional kecuali data user
 * 
 * Data yang DIHAPUS (transaksional):
 * - Purchase Orders & PO Items
 * - Work Orders & WO Materials
 * - QC Inspections
 * - Batches & Product Genealogy
 * - Stock Movements
 * - Delivery Notes
 * - Assembly Records
 * - Transfer Records
 * - Returns & Defects
 * 
 * Data yang DIPERTAHANKAN (users & system only):
 * - Users & Roles
 * - Factory Permissions
 * - System Configuration (Factories, Defect Types)
 */

const mysql = require('mysql2/promise');
const readline = require('readline');

const DB_CONFIGS = {
  auth: {
    host: 'localhost',
    port: 3306,
    user: 'root',
    password: 'Kwazak_290906',
    database: 'auth_db'
  },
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

// Tables to CLEAR (transaksional data + master data)
const TRANSACTIONAL_TABLES = {
  factory: [
    // Order related
    'purchase_order_items',
    'purchase_orders',
    'work_order_materials',
    'work_orders',
    
    // QC & Batches
    'qc_inspections',
    'product_genealogy',
    'batches',
    
    // Stock & Movements
    'stock_movements',
    'inventory',
    
    // Delivery & Assembly
    'delivery_note_items',
    'delivery_notes',
    'assembly_records',
    
    // Transfers
    'transfer_items',
    'transfers',
    
    // Returns & Defects
    'return_items',
    'returns',
    'defect_logs',
    
    // Additional transactional tables
    'notifications',
    'audit_logs',
    
    // Master Data (ALSO DELETE)
    'bill_of_materials',
    'supplier_materials',
    'products',
    'product_categories',
    'raw_materials',
    'raw_material_categories',
    'suppliers'
  ]
};

// Tables to KEEP (users & system only)
const MASTER_TABLES = [
  // User & Auth
  'users',
  'roles',
  'role_permissions',
  'user_roles',
  'factory_user_permissions',
  
  // System Configuration
  'factories',
  'defect_types',
  'material_defect_types'
];

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(query) {
  return new Promise(resolve => rl.question(query, resolve));
}

async function formatProgramData() {
  console.log('\n🔄 FORMAT PROGRAM DATA - RESET TRANSAKSIONAL\n');
  console.log('═══════════════════════════════════════════════════════════\n');
  
  console.log('⚠️  PERINGATAN: Operasi ini akan menghapus SEMUA data:\n');
  console.log('   ❌ Purchase Orders & Items');
  console.log('   ❌ Work Orders & Materials');
  console.log('   ❌ QC Inspections');
  console.log('   ❌ Batches & Genealogy');
  console.log('   ❌ Stock Movements & Inventory');
  console.log('   ❌ Delivery Notes');
  console.log('   ❌ Assembly Records');
  console.log('   ❌ Transfers');
  console.log('   ❌ Returns & Defects');
  console.log('   ❌ Notifications & Audit Logs\n');
  console.log('   ❌ Products & Categories');
  console.log('   ❌ Raw Materials & Categories');
  console.log('   ❌ Bill of Materials');
  console.log('   ❌ Suppliers & Supplier Materials\n');
  
  console.log('✅ Data yang DIPERTAHANKAN:\n');
  console.log('   ✓ Users & Roles');
  console.log('   ✓ Factory Permissions');
  console.log('   ✓ System Configuration (Factories, Defect Types)\n');
  
  console.log('═══════════════════════════════════════════════════════════\n');
  
  const confirm1 = await question('Apakah Anda yakin ingin melanjutkan? (ketik "YES" untuk konfirmasi): ');
  
  if (confirm1.trim() !== 'YES') {
    console.log('\n❌ Operasi dibatalkan\n');
    rl.close();
    return;
  }
  
  const confirm2 = await question('\n⚠️  KONFIRMASI TERAKHIR: Ketik "FORMAT DATA" untuk melanjutkan: ');
  
  if (confirm2.trim() !== 'FORMAT DATA') {
    console.log('\n❌ Operasi dibatalkan\n');
    rl.close();
    return;
  }
  
  console.log('\n🚀 Memulai format data...\n');
  
  const results = {
    factory1: {},
    factory2: {},
    errors: []
  };
  
  try {
    // Process Factory 1
    console.log('📦 Processing Factory 1...\n');
    const conn1 = await mysql.createConnection(DB_CONFIGS.factory1);
    
    await conn1.query('SET FOREIGN_KEY_CHECKS = 0');
    
    for (const table of TRANSACTIONAL_TABLES.factory) {
      try {
        // Check if table exists
        const [tables] = await conn1.query(
          `SHOW TABLES LIKE '${table}'`
        );
        
        if (tables.length === 0) {
          console.log(`   ⚠️  Table ${table} tidak ditemukan, skip`);
          results.factory1[table] = 'not_found';
          continue;
        }
        
        // Get count before delete
        const [countBefore] = await conn1.query(`SELECT COUNT(*) as count FROM ${table}`);
        const recordsBefore = countBefore[0].count;
        
        if (recordsBefore === 0) {
          console.log(`   ✓ ${table}: Already empty`);
          results.factory1[table] = { deleted: 0, before: 0 };
          continue;
        }
        
        // Delete all records
        await conn1.query(`DELETE FROM ${table}`);
        
        // Reset auto_increment
        await conn1.query(`ALTER TABLE ${table} AUTO_INCREMENT = 1`);
        
        console.log(`   ✓ ${table}: Deleted ${recordsBefore} records`);
        results.factory1[table] = { deleted: recordsBefore, before: recordsBefore };
        
      } catch (err) {
        console.log(`   ❌ ${table}: Error - ${err.message}`);
        results.errors.push({
          factory: 'factory1',
          table: table,
          error: err.message
        });
      }
    }
    
    await conn1.query('SET FOREIGN_KEY_CHECKS = 1');
    await conn1.end();
    
    console.log('\n✅ Factory 1 completed\n');
    
    // Process Factory 2
    console.log('📦 Processing Factory 2...\n');
    const conn2 = await mysql.createConnection(DB_CONFIGS.factory2);
    
    await conn2.query('SET FOREIGN_KEY_CHECKS = 0');
    
    for (const table of TRANSACTIONAL_TABLES.factory) {
      try {
        // Check if table exists
        const [tables] = await conn2.query(
          `SHOW TABLES LIKE '${table}'`
        );
        
        if (tables.length === 0) {
          console.log(`   ⚠️  Table ${table} tidak ditemukan, skip`);
          results.factory2[table] = 'not_found';
          continue;
        }
        
        // Get count before delete
        const [countBefore] = await conn2.query(`SELECT COUNT(*) as count FROM ${table}`);
        const recordsBefore = countBefore[0].count;
        
        if (recordsBefore === 0) {
          console.log(`   ✓ ${table}: Already empty`);
          results.factory2[table] = { deleted: 0, before: 0 };
          continue;
        }
        
        // Delete all records
        await conn2.query(`DELETE FROM ${table}`);
        
        // Reset auto_increment
        await conn2.query(`ALTER TABLE ${table} AUTO_INCREMENT = 1`);
        
        console.log(`   ✓ ${table}: Deleted ${recordsBefore} records`);
        results.factory2[table] = { deleted: recordsBefore, before: recordsBefore };
        
      } catch (err) {
        console.log(`   ❌ ${table}: Error - ${err.message}`);
        results.errors.push({
          factory: 'factory2',
          table: table,
          error: err.message
        });
      }
    }
    
    await conn2.query('SET FOREIGN_KEY_CHECKS = 1');
    await conn2.end();
    
    console.log('\n✅ Factory 2 completed\n');
    
    // Verify master data still exists
    console.log('🔍 Verifying master data...\n');
    
    const connVerify = await mysql.createConnection(DB_CONFIGS.factory1);
    
    for (const table of MASTER_TABLES) {
      try {
        const [count] = await connVerify.query(`SELECT COUNT(*) as count FROM ${table}`);
        console.log(`   ✓ ${table}: ${count[0].count} records preserved`);
      } catch (err) {
        console.log(`   ⚠️  ${table}: ${err.message}`);
      }
    }
    
    await connVerify.end();
    
    console.log('\n═══════════════════════════════════════════════════════════\n');
    console.log('✅ FORMAT DATA SELESAI!\n');
    
    // Calculate totals
    let totalF1 = 0;
    let totalF2 = 0;
    
    Object.values(results.factory1).forEach(result => {
      if (typeof result === 'object' && result.deleted) {
        totalF1 += result.deleted;
      }
    });
    
    Object.values(results.factory2).forEach(result => {
      if (typeof result === 'object' && result.deleted) {
        totalF2 += result.deleted;
      }
    });
    
    console.log('📊 Summary:\n');
    console.log(`   Factory 1: ${totalF1} total records deleted`);
    console.log(`   Factory 2: ${totalF2} total records deleted`);
    console.log(`   Total: ${totalF1 + totalF2} records deleted`);
    
    if (results.errors.length > 0) {
      console.log(`\n   ⚠️  ${results.errors.length} errors encountered`);
      console.log('\n   Errors:');
      results.errors.forEach(err => {
        console.log(`   - ${err.factory}.${err.table}: ${err.error}`);
      });
    }
    
    console.log('\n💡 Next Steps:\n');
    console.log('   1. Restart backend servers');
    console.log('   2. Login dengan user existing');
    console.log('   3. Buat master data baru (Products, Materials, Suppliers)');
    console.log('   4. Mulai buat transaksi (PO, WO, dll)');
    console.log('   5. Test traceability dengan data fresh\n');
    
  } catch (err) {
    console.error('\n❌ Fatal Error:', err.message);
    console.error(err.stack);
  }
  
  rl.close();
}

// Run the script
formatProgramData().catch(err => {
  console.error('\n❌ Unhandled Error:', err);
  process.exit(1);
});
