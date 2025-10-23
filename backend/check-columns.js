const { Sequelize } = require('sequelize');
const config = require('./src/config/database');

async function checkColumns() {
  const sequelize = new Sequelize(
    config.development.database,
    config.development.username,
    config.development.password,
    {
      host: config.development.host,
      port: config.development.port,
      dialect: config.development.dialect,
      logging: false
    }
  );

  try {
    // Check raw_materials columns
    const [materials] = await sequelize.query('DESCRIBE raw_materials');
    console.log('\n📦 raw_materials columns:');
    materials.forEach(col => console.log(`  - ${col.Field}`));

    // Check products columns
    const [products] = await sequelize.query('DESCRIBE products');
    console.log('\n📦 products columns:');
    products.forEach(col => console.log(`  - ${col.Field}`));

    await sequelize.close();
  } catch (error) {
    console.error('Error:', error.message);
  }
}

checkColumns();
