/**
 * Script untuk mengecek data Materials dan Products di database
 * Berguna untuk troubleshooting dropdown kosong di QC Inspection form
 */

const { Material, Product } = require('./src/models');

async function checkData() {
  try {
    console.log('🔍 Checking Materials and Products data...\n');

    // Check Materials
    console.log('📦 RAW MATERIALS:');
    console.log('='.repeat(50));
    const materials = await Material.findAll({
      limit: 10,
      order: [['created_at', 'DESC']]
    });
    
    console.log(`Total Materials: ${materials.length}`);
    
    if (materials.length > 0) {
      console.log('\nSample Materials:');
      materials.forEach((m, idx) => {
        console.log(`${idx + 1}. ID: ${m.id} | SKU: ${m.sku} | Name: ${m.name} | Stock: ${m.stock}`);
      });
    } else {
      console.log('⚠️  NO MATERIALS FOUND!');
      console.log('💡 Tip: Run "npm run seed" to populate data');
    }

    console.log('\n' + '='.repeat(50));

    // Check Products
    console.log('\n📦 PRODUCTS:');
    console.log('='.repeat(50));
    const products = await Product.findAll({
      limit: 10,
      order: [['created_at', 'DESC']]
    });
    
    console.log(`Total Products: ${products.length}`);
    
    if (products.length > 0) {
      console.log('\nSample Products:');
      products.forEach((p, idx) => {
        console.log(`${idx + 1}. ID: ${p.id} | SKU: ${p.sku} | Name: ${p.name} | Stock: ${p.stock}`);
      });
    } else {
      console.log('⚠️  NO PRODUCTS FOUND!');
      console.log('💡 Tip: Run "npm run seed" to populate data');
    }

    console.log('\n' + '='.repeat(50));
    console.log('\n✅ Check completed!');
    
    // Summary
    console.log('\n📊 SUMMARY:');
    console.log(`   Materials: ${materials.length}`);
    console.log(`   Products: ${products.length}`);
    
    if (materials.length === 0 || products.length === 0) {
      console.log('\n⚠️  WARNING: Database is missing data!');
      console.log('   Run these commands to fix:');
      console.log('   1. npm run seed        # Populate sample data');
      console.log('   2. npm run verify-data # Verify data after seed');
    } else {
      console.log('\n✅ Database has data - QC form should work!');
    }

    process.exit(0);
  } catch (error) {
    console.error('❌ Error checking data:', error);
    process.exit(1);
  }
}

checkData();
