/**
 * Format Program Data - Simple Version
 * Hapus semua data kecuali users, roles, permissions, dan system config
 */

const mysql = require('mysql2/promise');

const DB_CONFIG = {
  host: 'localhost',
  port: 3306,
  user: 'root',
  password: 'Kwazak_290906'
};

const TABLES_TO_DELETE = [
  // Transactional - Orders
  'purchase_order_items',
  'purchase_orders',
  'po_items',
  'work_order_materials',
  'work_orders',
  'sales_order_items',
  'sales_orders',
  'so_items',
  
  // QC & Inspections
  'qc_inspections',
  'qc_inspection_items',
  'qc_defects',
  'receiving_qc_inspections',
  'quality_control',
  
  // Batches & Genealogy
  'product_genealogy',
  'batches',
  'batch_inventory',
  
  // Stock & Movements
  'stock_movements',
  'stock_logs',
  'inventory',
  'goods_receipts',
  
  // Production & Assembly
  'production_tracking',
  'assembly_sessions',
  'assembly_input_scans',
  'assembly_records',
  
  // Delivery & Shipping
  'delivery_note_items',
  'delivery_notes',
  'shipments',
  
  // Transfers & Returns
  'transfer_items',
  'transfers',
  'inter_factory_transfer_items',
  'inter_factory_transfers',
  'inter_factory_return_items',
  'inter_factory_returns',
  'return_items',
  'returns',
  'return_disposition_log',
  'return_to_supplier',
  'defect_logs',
  
  // Logs & Activities
  'notifications',
  'audit_logs',
  'activity_logs',
  'permission_audit_log',
  'inter_factory_sync_log',
  
  // Financial
  'expenses',
  'payments',
  
  // Master Data
  'bill_of_materials',
  'bom',
  'bom_items',
  'supplier_materials',
  'products',
  'product_categories',
  'raw_materials',
  'raw_material_categories',
  'suppliers',
  'customers',
  'qc_standards',
  'production_lines'
];

async function formatData() {
  console.log('\n🔄 FORMAT PROGRAM DATA\n');
  
  let totalDeleted = 0;
  
  for (const db of ['factory1_inventory', 'factory2_inventory']) {
    console.log(`\n📦 Processing ${db}...\n`);
    
    const conn = await mysql.createConnection({
      ...DB_CONFIG,
      database: db
    });
    
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
    
    for (const table of TABLES_TO_DELETE) {
      try {
        const [count] = await conn.query(`SELECT COUNT(*) as count FROM ${table}`);
        const records = count[0].count;
        
        if (records > 0) {
          await conn.query(`DELETE FROM ${table}`);
          await conn.query(`ALTER TABLE ${table} AUTO_INCREMENT = 1`);
          console.log(`   ✓ ${table}: Deleted ${records} records`);
          totalDeleted += records;
        } else {
          console.log(`   ✓ ${table}: Already empty`);
        }
      } catch (err) {
        console.log(`   ⚠️  ${table}: ${err.message}`);
      }
    }
    
    await conn.query('SET FOREIGN_KEY_CHECKS = 1');
    await conn.end();
  }
  
  console.log(`\n✅ SELESAI! Total ${totalDeleted} records deleted\n`);
  console.log('💡 Next: Restart servers dan buat master data baru\n');
}

formatData().catch(console.error);
