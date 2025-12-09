/**
 * Complete Database Schema Checker
 * Checks Factory1 and Factory2 databases for traceability features
 */
require('dotenv').config();
const mysql = require('mysql2/promise');

async function checkFactoryDatabase(factoryNum, dbName) {
  const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: dbName,
    port: process.env.DB_PORT || 3306
  });

  try {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`FACTORY ${factoryNum} DATABASE: ${dbName}`);
    console.log(`${'='.repeat(60)}\n`);
    
    // 1. List all tables
    const [tables] = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = ?
      ORDER BY table_name
    `, [dbName]);
    
    const tableNames = tables.map(t => (t.TABLE_NAME || t.table_name).toLowerCase());
    console.log(`📋 Total Tables: ${tableNames.length}`);
    
    // 2. Check Traceability Features
    console.log('\n🔍 TRACEABILITY FEATURES:');
    const traceabilityTables = ['product_genealogy', 'batches', 'batch_inventory'];
    traceabilityTables.forEach(t => {
      console.log(`  - ${t}:`, tableNames.includes(t) ? '✅ EXISTS' : '❌ MISSING');
    });
    
    // 3. Check Return/Disposition Features
    console.log('\n🔍 RETURN & DISPOSITION:');
    console.log('  - inter_factory_returns:', tableNames.includes('inter_factory_returns') ? '✅ EXISTS' : '❌ MISSING');
    console.log('  - inter_factory_return_items:', tableNames.includes('inter_factory_return_items') ? '✅ EXISTS' : '❌ MISSING');
    console.log('  - return_disposition_log:', tableNames.includes('return_disposition_log') ? '✅ EXISTS' : '❌ MISSING');
    
    // Check disposition columns in inter_factory_returns if exists
    if (tableNames.includes('inter_factory_returns')) {
      const [cols] = await pool.query(`SHOW COLUMNS FROM inter_factory_returns`);
      const colNames = cols.map(c => c.Field.toLowerCase());
      const dispositionCols = ['disposition_status', 'disposition_decision'];
      dispositionCols.forEach(col => {
        console.log(`    - ${col}:`, colNames.includes(col) ? '✅' : '❌');
      });
    }
    
    // 4. Check Receiving QC
    console.log('\n🔍 RECEIVING QC:');
    console.log('  - receiving_qc_inspections:', tableNames.includes('receiving_qc_inspections') ? '✅ EXISTS' : '❌ MISSING');
    
    // 5. Check Assembly Features
    console.log('\n🔍 ASSEMBLY FEATURES:');
    console.log('  - assembly_sessions:', tableNames.includes('assembly_sessions') ? '✅ EXISTS' : '❌ MISSING');
    console.log('  - assembly_input_scans:', tableNames.includes('assembly_input_scans') ? '✅ EXISTS' : '❌ MISSING');
    
    // 6. Check Transfer tables
    console.log('\n🔍 INTER-FACTORY TRANSFER:');
    console.log('  - inter_factory_transfers:', tableNames.includes('inter_factory_transfers') ? '✅ EXISTS' : '❌ MISSING');
    console.log('  - inter_factory_transfer_items:', tableNames.includes('inter_factory_transfer_items') ? '✅ EXISTS' : '❌ MISSING');
    
    // Check transfer table structure if exists
    if (tableNames.includes('inter_factory_transfers')) {
      const [cols] = await pool.query(`SHOW COLUMNS FROM inter_factory_transfers`);
      console.log('    Columns:', cols.map(c => c.Field).join(', '));
    }
    
    // 7. Check QC tables
    console.log('\n🔍 QC TABLES:');
    const qcTables = ['qc_inspections', 'qc_defects', 'qc_standards', 'qc_inspection_items'];
    qcTables.forEach(t => {
      console.log(`  - ${t}:`, tableNames.includes(t) ? '✅ EXISTS' : '❌ MISSING');
    });
    
    // 8. Check BOM
    console.log('\n🔍 BILL OF MATERIALS:');
    console.log('  - bom/bill_of_materials:', tableNames.includes('bom') || tableNames.includes('bill_of_materials') ? '✅ EXISTS' : '❌ MISSING');
    console.log('  - bom_items:', tableNames.includes('bom_items') ? '✅ EXISTS' : '❌ MISSING');
    
    await pool.end();
    return tableNames;
    
  } catch (error) {
    console.error('Error:', error.message);
    await pool.end();
    return [];
  }
}

async function main() {
  console.log('=== COMPREHENSIVE DATABASE SCHEMA CHECK ===');
  console.log('Checking for Traceability, QC, and Return Disposition features\n');
  
  // Check Factory 1
  const f1Tables = await checkFactoryDatabase(1, 'factory1_inventory');
  
  // Check Factory 2
  const f2Tables = await checkFactoryDatabase(2, 'factory2_inventory');
  
  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('IMPLEMENTATION SUMMARY');
  console.log('='.repeat(60));
  
  const requiredTables = [
    { name: 'product_genealogy', desc: 'Parent-Child batch traceability' },
    { name: 'batches', desc: 'Batch number tracking' },
    { name: 'batch_inventory', desc: 'Stock per batch' },
    { name: 'inter_factory_returns', desc: 'Return from F2 to F1' },
    { name: 'inter_factory_return_items', desc: 'Return line items' },
    { name: 'return_disposition_log', desc: 'Repair/Scrap/Restock tracking' },
    { name: 'receiving_qc_inspections', desc: 'QC when F2 receives transfer' },
    { name: 'assembly_sessions', desc: 'Track assembly work' },
    { name: 'assembly_input_scans', desc: 'Scanned input batches for assembly' }
  ];
  
  console.log('\nRequired tables status:');
  requiredTables.forEach(t => {
    const inF1 = f1Tables.includes(t.name);
    const inF2 = f2Tables.includes(t.name);
    const status = inF1 && inF2 ? '✅ BOTH' : 
                   inF1 ? '⚠️  F1 only' : 
                   inF2 ? '⚠️  F2 only' : '❌ NONE';
    console.log(`  ${status} - ${t.name}: ${t.desc}`);
  });
}

main();
