const { Sequelize } = require('sequelize');
const config = require('./src/config/database');

async function resetQCTables() {
  const sequelize = new Sequelize(
    config.development.database,
    config.development.username,
    config.development.password,
    {
      host: config.development.host,
      port: config.development.port,
      dialect: config.development.dialect,
      logging: console.log
    }
  );

  try {
    await sequelize.authenticate();
    console.log('✅ Connected to database\n');

    // Drop QC tables in correct order (reverse of creation)
    console.log('Dropping QC tables...');
    
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 0');
    
    await sequelize.query('DROP TABLE IF EXISTS qc_defects');
    console.log('✓ Dropped qc_defects');
    
    await sequelize.query('DROP TABLE IF EXISTS qc_inspection_items');
    console.log('✓ Dropped qc_inspection_items');
    
    await sequelize.query('DROP TABLE IF EXISTS qc_inspections');
    console.log('✓ Dropped qc_inspections');
    
    await sequelize.query('DROP TABLE IF EXISTS qc_standards');
    console.log('✓ Dropped qc_standards');
    
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 1');
    
    console.log('\n✅ All QC tables dropped successfully');
    console.log('Now run: npx sequelize-cli db:migrate');

    await sequelize.close();
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

resetQCTables();
