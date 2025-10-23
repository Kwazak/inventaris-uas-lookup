const { sequelize } = require('./src/models');

async function addWholesalePricing() {
  try {
    console.log('=== ADDING WHOLESALE PRICING COLUMNS ===');
    
    // Add wholesale_price column
    await sequelize.query(`
      ALTER TABLE products
      ADD COLUMN wholesale_price DECIMAL(15,2) DEFAULT NULL AFTER unit_price
    `);
    console.log('✓ Added wholesale_price column');
    
    // Add wholesale_min_qty column
    await sequelize.query(`
      ALTER TABLE products
      ADD COLUMN wholesale_min_qty INT DEFAULT NULL AFTER wholesale_price
    `);
    console.log('✓ Added wholesale_min_qty column');
    
    // Show table structure
    const [results] = await sequelize.query('DESCRIBE products');
    console.log('\n=== PRODUCTS TABLE STRUCTURE ===');
    console.table(results);
    
    console.log('\n✅ Migration completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    process.exit(1);
  }
}

addWholesalePricing();
