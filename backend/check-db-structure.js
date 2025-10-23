const { Sequelize } = require('sequelize');
const config = require('./src/config/database');

async function checkDatabase() {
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
    await sequelize.authenticate();
    console.log('✅ Connected to database');

    // Check qc_inspections table structure
    const [results] = await sequelize.query(`
      DESCRIBE qc_inspections
    `);

    console.log('\n📋 qc_inspections table columns:');
    console.log('================================');
    results.forEach(col => {
      console.log(`${col.Field} - ${col.Type} ${col.Null === 'NO' ? 'NOT NULL' : 'NULL'}`);
    });

    // Check if approved_by exists
    const approvedByExists = results.some(col => col.Field === 'approved_by');
    console.log(`\n✓ approved_by column exists: ${approvedByExists}`);

    // Check qc_standards table structure  
    const [stdResults] = await sequelize.query(`
      DESCRIBE qc_standards
    `);

    console.log('\n📋 qc_standards table columns:');
    console.log('================================');
    stdResults.forEach(col => {
      console.log(`${col.Field} - ${col.Type}`);
    });

    await sequelize.close();
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

checkDatabase();
