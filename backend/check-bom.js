const { sequelize } = require('./src/utils/database');

async function checkBOM() {
  try {
    console.log('\n=== CHECKING BOM DATA ===\n');
    
    // Check for duplicate product_id (same product with multiple BOM entries)
    const [duplicates] = await sequelize.query(`
      SELECT 
        product_id,
        COUNT(*) as bom_count,
        GROUP_CONCAT(material_id) as materials,
        GROUP_CONCAT(quantity) as quantities
      FROM bom
      GROUP BY product_id
      HAVING bom_count > 1
      ORDER BY bom_count DESC
    `);
    
    console.log('✅ Products with Multiple Materials (VALID):');
    console.log(duplicates.length > 0 ? duplicates : 'None');
    
    // Check for duplicate product_id + material_id (invalid - same material twice)
    const [invalidDuplicates] = await sequelize.query(`
      SELECT 
        product_id,
        material_id,
        COUNT(*) as duplicate_count,
        GROUP_CONCAT(id) as bom_ids,
        GROUP_CONCAT(quantity) as quantities
      FROM bom
      GROUP BY product_id, material_id
      HAVING duplicate_count > 1
    `);
    
    console.log('\n❌ Invalid Duplicates (Same Product + Same Material):');
    if (invalidDuplicates.length > 0) {
      console.log(invalidDuplicates);
      
      // Ask to delete
      console.log('\n🗑️  Invalid entries found! These should be deleted.');
      console.log('Run: node backend/fix-bom-duplicates.js to clean up');
    } else {
      console.log('None - All good!');
    }
    
    // Check all BOM entries
    const [allBOM] = await sequelize.query(`
      SELECT 
        b.id,
        b.product_id,
        p.sku as product_sku,
        p.name as product_name,
        b.material_id,
        m.sku as material_sku,
        m.name as material_name,
        b.quantity
      FROM bom b
      LEFT JOIN products p ON b.product_id = p.id
      LEFT JOIN raw_materials m ON b.material_id = m.id
      ORDER BY b.product_id, b.material_id
    `);
    
    console.log('\n📋 All BOM Entries:');
    console.table(allBOM);
    
    process.exit(0);
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

checkBOM();
