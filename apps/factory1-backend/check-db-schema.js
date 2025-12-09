/**
 * Database Schema Checker for Traceability Features
 * Checks which tables/columns exist and which need to be created
 */
require('dotenv').config();
const mysql = require('mysql2/promise');

async function checkDatabase() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'factory_inventory',
    port: process.env.DB_PORT || 3306
  });

  try {
    console.log('=== CHECKING DATABASE SCHEMA FOR TRACEABILITY FEATURES ===\n');
    
    // 1. List all tables
    const [tables] = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = DATABASE()
      ORDER BY table_name
    `);
    console.log('📋 EXISTING TABLES:');
    tables.forEach(row => console.log('  -', row.TABLE_NAME || row.table_name));
    
    const tableNames = tables.map(t => (t.TABLE_NAME || t.table_name).toLowerCase());
    
    // 2. Check for product_genealogy table
    console.log('\n🔍 CHECKING TRACEABILITY FEATURES:');
    console.log('  - product_genealogy:', tableNames.includes('product_genealogy') ? '✅ EXISTS' : '❌ MISSING');
    
    // 3. Check for return_disposition_log table  
    console.log('  - return_disposition_log:', tableNames.includes('return_disposition_log') ? '✅ EXISTS' : '❌ MISSING');
    
    // 4. Check for receiving_qc_inspections table
    console.log('  - receiving_qc_inspections:', tableNames.includes('receiving_qc_inspections') ? '✅ EXISTS' : '❌ MISSING');
    
    // 5. Check for assembly_sessions table
    console.log('  - assembly_sessions:', tableNames.includes('assembly_sessions') ? '✅ EXISTS' : '❌ MISSING');
    
    // 6. Check for assembly_input_scans table
    console.log('  - assembly_input_scans:', tableNames.includes('assembly_input_scans') ? '✅ EXISTS' : '❌ MISSING');
    
    // 7. Check inter_factory_returns columns
    if (tableNames.includes('inter_factory_returns')) {
      console.log('\n🔍 CHECKING INTER_FACTORY_RETURNS COLUMNS:');
      const [returnColumns] = await pool.query(`
        SELECT column_name, data_type 
        FROM information_schema.columns 
        WHERE table_schema = DATABASE() AND table_name = 'inter_factory_returns'
        ORDER BY ordinal_position
      `);
      
      const colNames = returnColumns.map(c => (c.COLUMN_NAME || c.column_name).toLowerCase());
      const requiredColumns = ['disposition_status', 'disposition_decision', 'disposition_notes', 
                              'disposition_decided_by', 'disposition_decided_at', 'repair_work_order_id'];
      requiredColumns.forEach(col => {
        console.log(`  - ${col}:`, colNames.includes(col) ? '✅ EXISTS' : '❌ MISSING');
      });
    } else {
      console.log('\n⚠️  inter_factory_returns table does not exist');
    }
    
    // 8. Check batches table
    console.log('\n🔍 CHECKING BATCHES TABLE:');
    console.log('  - batches table:', tableNames.includes('batches') ? '✅ EXISTS' : '❌ MISSING');
    
    if (tableNames.includes('batches')) {
      const [batchColumns] = await pool.query(`
        SELECT column_name 
        FROM information_schema.columns 
        WHERE table_schema = DATABASE() AND table_name = 'batches'
        ORDER BY ordinal_position
      `);
      console.log('  Columns:', batchColumns.map(c => c.COLUMN_NAME || c.column_name).join(', '));
    }
    
    // 9. Check QC tables
    console.log('\n🔍 CHECKING QC TABLES:');
    const qcTables = ['qc_inspections', 'qc_defects', 'qc_standards'];
    qcTables.forEach(tableName => {
      console.log(`  - ${tableName}:`, tableNames.includes(tableName) ? '✅ EXISTS' : '❌ MISSING');
    });
    
    // 10. Check inter_factory_transfers
    console.log('\n🔍 CHECKING TRANSFER TABLES:');
    const transferTables = ['inter_factory_transfers', 'inter_factory_transfer_items', 'inter_factory_returns', 'inter_factory_return_items'];
    transferTables.forEach(tableName => {
      console.log(`  - ${tableName}:`, tableNames.includes(tableName) ? '✅ EXISTS' : '❌ MISSING');
    });
    
    // 11. Check BOM table (Bill of Materials)
    console.log('\n🔍 CHECKING BOM (Bill of Materials):');
    console.log('  - bom / bill_of_materials:', tableNames.includes('bom') || tableNames.includes('bill_of_materials') ? '✅ EXISTS' : '❌ MISSING');
    console.log('  - bom_items:', tableNames.includes('bom_items') ? '✅ EXISTS' : '❌ MISSING');
    
    // Summary
    console.log('\n=== SUMMARY OF MISSING FEATURES ===');
    const missingTables = [];
    if (!tableNames.includes('product_genealogy')) missingTables.push('product_genealogy');
    if (!tableNames.includes('return_disposition_log')) missingTables.push('return_disposition_log');
    if (!tableNames.includes('receiving_qc_inspections')) missingTables.push('receiving_qc_inspections');
    if (!tableNames.includes('assembly_sessions')) missingTables.push('assembly_sessions');
    if (!tableNames.includes('assembly_input_scans')) missingTables.push('assembly_input_scans');
    
    if (missingTables.length > 0) {
      console.log('Missing tables that need to be created:');
      missingTables.forEach(t => console.log('  ❌', t));
    } else {
      console.log('✅ All traceability tables exist!');
    }
    
    console.log('\n=== CHECK COMPLETE ===');
    
  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    await pool.end();
  }
}

checkDatabase();
