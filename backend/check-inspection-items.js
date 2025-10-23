const { Sequelize } = require('sequelize');
const config = require('./src/config/database');

const sequelize = new Sequelize(
  config.development.database,
  config.development.username,
  config.development.password,
  {
    host: config.development.host,
    dialect: config.development.dialect,
    logging: false
  }
);

async function checkTable() {
  try {
    const [results] = await sequelize.query('DESCRIBE qc_inspection_items');
    console.log('\nqc_inspection_items structure:');
    results.forEach(col => {
      console.log(`- ${col.Field}: ${col.Type} ${col.Null === 'NO' ? 'NOT NULL' : 'NULL'} ${col.Key} ${col.Default ? `DEFAULT ${col.Default}` : ''}`);
    });
    await sequelize.close();
    process.exit(0);
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

checkTable();
