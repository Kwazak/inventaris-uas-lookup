/**
 * Test script to check if Materials and Products data is available
 * Run this with: node test-materials-products.js
 */

const { RawMaterial, Product } = require('./src/models');

async function testData() {
  try {
    console.log('=== Testing Materials and Products Data ===\n');
    
    // Test Materials
    console.log('1. Testing Materials...');
    const materials = await RawMaterial.findAll({
      limit: 5,
      attributes: ['id', 'sku', 'name', 'unit', 'stock'],
      order: [['name', 'ASC']]
    });
    
    console.log(`✓ Found ${materials.length} materials (showing first 5):`);
    materials.forEach((m, idx) => {
      console.log(`  ${idx + 1}. [${m.id}] ${m.sku} - ${m.name} (Stock: ${m.stock} ${m.unit})`);
    });
    
    const totalMaterials = await RawMaterial.count();
    console.log(`✓ Total materials in database: ${totalMaterials}\n`);
    
    // Test Products
    console.log('2. Testing Products...');
    const products = await Product.findAll({
      limit: 5,
      attributes: ['id', 'sku', 'name', 'unit_price', 'stock'],
      order: [['name', 'ASC']]
    });
    
    console.log(`✓ Found ${products.length} products (showing first 5):`);
    products.forEach((p, idx) => {
      console.log(`  ${idx + 1}. [${p.id}] ${p.sku} - ${p.name} (Stock: ${p.stock}, Price: ${p.unit_price})`);
    });
    
    const totalProducts = await Product.count();
    console.log(`✓ Total products in database: ${totalProducts}\n`);
    
    // Summary
    console.log('=== SUMMARY ===');
    console.log(`Materials: ${totalMaterials} records`);
    console.log(`Products: ${totalProducts} records`);
    
    if (totalMaterials === 0) {
      console.log('\n⚠️  WARNING: No materials found! Please seed materials data.');
    }
    
    if (totalProducts === 0) {
      console.log('⚠️  WARNING: No products found! Please seed products data.');
    }
    
    if (totalMaterials > 0 && totalProducts > 0) {
      console.log('\n✅ Both materials and products data are available!');
      console.log('✅ QC Inspection form dropdowns should work correctly.');
    }
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error(error);
    process.exit(1);
  }
}

testData();
