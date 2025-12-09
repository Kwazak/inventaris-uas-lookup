/**
 * Test Script: Verify Traceability Fix
 * Tests that batch and genealogy are created correctly after QC completion
 */

const mysql = require('mysql2/promise');

const DB_CONFIG = {
  host: 'localhost',
  port: 3306,
  user: 'root',
  password: 'Kwazak_290906',
  database: 'factory1_inventory'
};

async function testTraceabilityFix() {
  console.log('\n🧪 TESTING TRACEABILITY FIX\n');
  console.log('═══════════════════════════════════════════════════════════\n');
  
  const connection = await mysql.createConnection(DB_CONFIG);
  
  try {
    // 1. Check current batch count
    const [beforeBatches] = await connection.query(`
      SELECT COUNT(*) as count,
             COUNT(CASE WHEN source_type = 'production' THEN 1 END) as production_count,
             COUNT(CASE WHEN source_type = 'purchase' THEN 1 END) as purchase_count
      FROM batches
    `);
    
    console.log('📊 Current Database State:');
    console.log(`   Total Batches: ${beforeBatches[0].count}`);
    console.log(`   ├─ Production: ${beforeBatches[0].production_count}`);
    console.log(`   └─ Purchase: ${beforeBatches[0].purchase_count}\n`);
    
    // 2. Check genealogy count
    const [beforeGenealogy] = await connection.query(`
      SELECT COUNT(*) as count FROM product_genealogy
    `);
    
    console.log(`   Total Genealogy Links: ${beforeGenealogy[0].count}\n`);
    
    // 3. Check existing work orders with pending QC
    const [pendingQC] = await connection.query(`
      SELECT 
        qc.id,
        qc.inspection_number,
        qc.reference_type,
        qc.reference_id,
        qc.item_type,
        qc.batch_number,
        qc.quantity_inspected,
        qc.status,
        wo.wo_number,
        p.name as product_name
      FROM qc_inspections qc
      LEFT JOIN work_orders wo ON qc.reference_type = 'work_order' AND qc.reference_id = wo.id
      LEFT JOIN products p ON qc.item_id = p.id
      WHERE qc.status = 'pending'
      ORDER BY qc.created_at DESC
      LIMIT 5
    `);
    
    console.log('⏳ Pending QC Inspections:');
    if (pendingQC.length === 0) {
      console.log('   ⚠️  No pending QC inspections found');
      console.log('   💡 Create a Work Order and complete it to test the fix\n');
    } else {
      console.log(`   Found ${pendingQC.length} pending inspections:\n`);
      pendingQC.forEach((qc, idx) => {
        console.log(`   ${idx + 1}. ${qc.inspection_number}`);
        console.log(`      Type: ${qc.reference_type}`);
        console.log(`      WO: ${qc.wo_number || 'N/A'}`);
        console.log(`      Product: ${qc.product_name || 'N/A'}`);
        console.log(`      Batch: ${qc.batch_number || 'NOT SET'}`);
        console.log(`      Qty: ${qc.quantity_inspected}`);
        console.log('');
      });
    }
    
    // 4. Check work orders with materials assigned (try both tables)
    let woWithMaterials = [];
    try {
      [woWithMaterials] = await connection.query(`
        SELECT 
          wo.id,
          wo.wo_number,
          wo.status,
          p.name as product_name,
          COUNT(wom.id) as material_count
        FROM work_orders wo
        LEFT JOIN products p ON wo.product_id = p.id
        LEFT JOIN work_order_materials wom ON wo.id = wom.wo_id
        WHERE wo.status IN ('in_progress', 'completed')
        GROUP BY wo.id
        HAVING material_count > 0
        ORDER BY wo.created_at DESC
        LIMIT 5
      `);
    } catch (err) {
      // Try bill_of_materials instead
      [woWithMaterials] = await connection.query(`
        SELECT 
          wo.id,
          wo.wo_number,
          wo.status,
          p.name as product_name,
          COUNT(bom.id) as material_count
        FROM work_orders wo
        LEFT JOIN products p ON wo.product_id = p.id
        LEFT JOIN bill_of_materials bom ON wo.product_id = bom.product_id
        WHERE wo.status IN ('in_progress', 'completed')
        GROUP BY wo.id
        HAVING material_count > 0
        ORDER BY wo.created_at DESC
        LIMIT 5
      `);
    }
    
    console.log('🔨 Work Orders with Materials:');
    if (woWithMaterials.length === 0) {
      console.log('   ⚠️  No work orders with materials found\n');
    } else {
      console.log(`   Found ${woWithMaterials.length} work orders:\n`);
      woWithMaterials.forEach((wo, idx) => {
        console.log(`   ${idx + 1}. ${wo.wo_number} - ${wo.product_name}`);
        console.log(`      Status: ${wo.status}`);
        console.log(`      Materials: ${wo.material_count}`);
        console.log('');
      });
    }
    
    // 5. Test Instructions
    console.log('═══════════════════════════════════════════════════════════');
    console.log('📋 TEST INSTRUCTIONS:\n');
    console.log('To test the fix, follow these steps:\n');
    
    console.log('Option A: Complete Existing Pending QC');
    console.log('  1. Go to QC Dashboard');
    console.log('  2. Find pending inspection (from list above)');
    console.log('  3. Complete inspection with passed qty > 0');
    console.log('  4. Check if batch is created');
    console.log('  5. Search batch in traceability\n');
    
    console.log('Option B: Create New Work Order');
    console.log('  1. Go to Work Orders → Create New');
    console.log('  2. Assign materials (make sure materials have batches)');
    console.log('  3. Complete work order');
    console.log('  4. Complete QC inspection');
    console.log('  5. Search batch in traceability\n');
    
    console.log('Option C: Receive Purchase Order');
    console.log('  1. Go to Purchase Orders');
    console.log('  2. Approve and Receive a PO');
    console.log('  3. Complete QC inspection for materials');
    console.log('  4. Search batch in traceability\n');
    
    // 6. Verification Queries
    console.log('═══════════════════════════════════════════════════════════');
    console.log('🔍 VERIFICATION QUERIES:\n');
    
    console.log('After completing QC, run these queries to verify:\n');
    
    console.log('-- Check if new batch was created');
    console.log('SELECT * FROM batches');
    console.log('WHERE source_type IN (\'production\', \'purchase\')');
    console.log('ORDER BY created_at DESC LIMIT 5;\n');
    
    console.log('-- Check if genealogy links were created');
    console.log('SELECT ');
    console.log('  pb.batch_number as parent_batch,');
    console.log('  pb.item_type as parent_type,');
    console.log('  cb.batch_number as child_batch,');
    console.log('  cb.item_type as child_type,');
    console.log('  pg.quantity_used');
    console.log('FROM product_genealogy pg');
    console.log('JOIN batches pb ON pg.parent_batch_id = pb.id');
    console.log('JOIN batches cb ON pg.child_batch_id = cb.id');
    console.log('ORDER BY pg.created_at DESC LIMIT 5;\n');
    
    console.log('-- Test traceability API');
    console.log('GET http://localhost:5001/api/analytics/batches/search?q=BATCH-\n');
    console.log('GET http://localhost:5001/api/analytics/traceability?batch_id=<ID>\n');
    
    console.log('═══════════════════════════════════════════════════════════\n');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await connection.end();
  }
}

// Run test
testTraceabilityFix().catch(console.error);
