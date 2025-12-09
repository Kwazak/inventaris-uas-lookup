const { Sequelize } = require('sequelize');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const config = require('../config/database');
const logger = require('../config/logger');

console.log('=== INITIALIZING SEQUELIZE ===');
const env = process.env.NODE_ENV || 'development';
console.log('Environment:', env);
const dbConfig = config[env];

console.log('Database configuration:', {
  database: dbConfig.database,
  username: dbConfig.username,
  host: dbConfig.host,
  port: dbConfig.port,
  dialect: dbConfig.dialect,
  timezone: dbConfig.timezone
});

// Create Sequelize instance for Factory 1
console.log('Creating Factory 1 Sequelize instance...');
const sequelize = new Sequelize(
  dbConfig.database,
  dbConfig.username,
  dbConfig.password,
  {
    host: dbConfig.host,
    port: dbConfig.port,
    dialect: dbConfig.dialect,
    timezone: dbConfig.timezone,
    logging: dbConfig.logging,
    pool: dbConfig.pool,
    define: dbConfig.define,
    dialectOptions: dbConfig.dialectOptions || {},
  }
);
console.log('✓ Factory 1 Sequelize instance created');

// Create Sequelize instance for Factory 2 (for cross-factory operations)
console.log('Creating Factory 2 Sequelize instance...');
const factory2Database = new Sequelize(
  'factory2_inventory',
  dbConfig.username,
  dbConfig.password,
  {
    host: dbConfig.host,
    port: dbConfig.port,
    dialect: dbConfig.dialect,
    timezone: dbConfig.timezone,
    logging: dbConfig.logging,
    pool: dbConfig.pool,
    define: dbConfig.define,
    dialectOptions: dbConfig.dialectOptions || {},
  }
);
console.log('✓ Factory 2 Sequelize instance created');

// Create Sequelize instance for Auth Database (factory_auth)
console.log('Creating Auth Database instance...');
const authDatabase = new Sequelize(
  'factory_auth',
  dbConfig.username,
  dbConfig.password,
  {
    host: dbConfig.host,
    port: dbConfig.port,
    dialect: dbConfig.dialect,
    timezone: dbConfig.timezone,
    logging: false, // Disable logging for auth queries
    pool: dbConfig.pool,
    define: dbConfig.define,
    dialectOptions: dbConfig.dialectOptions || {},
  }
);
console.log('✓ Auth Database instance created');

// Test database connection
const connectDB = async () => {
  console.log('=== TESTING DATABASE CONNECTION ===');
  try {
    console.log('Attempting to authenticate Factory 1 database...');
    await sequelize.authenticate();
    console.log('✅ Factory 1 database connection successful');
    logger.info('✅ Factory 1 database connection established successfully');
    
    console.log('Attempting to authenticate Factory 2 database...');
    await factory2Database.authenticate();
    console.log('✅ Factory 2 database connection successful');
    logger.info('✅ Factory 2 database connection established successfully');
    
    console.log('Attempting to authenticate Auth database...');
    await authDatabase.authenticate();
    console.log('✅ Auth database connection successful');
    logger.info('✅ Auth database connection established successfully');
    
    return true;
  } catch (error) {
    console.error('=== DATABASE CONNECTION FAILED ===');
    console.error('Error name:', error.name);
    console.error('Error message:', error.message);
    console.error('Error code:', error.original?.code);
    console.error('Error errno:', error.original?.errno);
    logger.error('❌ Unable to connect to database:', error);
    throw error;
  }
};

// Sync database (use with caution in production)
const syncDB = async (options = {}) => {
  try {
    await sequelize.sync(options);
    logger.info('📊 Database synchronized successfully');
    return true;
  } catch (error) {
    logger.error('❌ Database sync failed:', error);
    throw error;
  }
};

// Close database connection
const closeDB = async () => {
  try {
    await sequelize.close();
    await factory2Database.close();
    await authDatabase.close();
    logger.info('✅ Database connections closed');
    return true;
  } catch (error) {
    logger.error('❌ Error closing database:', error);
    throw error;
  }
};

module.exports = {
  sequelize,
  factory2Database,
  authDatabase,
  connectDB,
  syncDB,
  closeDB,
};
