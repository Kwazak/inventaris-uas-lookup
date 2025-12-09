// =====================================================
// HYBRID MULTI-FACTORY DATABASE CONFIGURATION
// =====================================================
// Separate database per factory + Central auth database
// =====================================================

const { Sequelize } = require('sequelize');

// Custom logger that doesn't break queries
const customLogger = (msg) => {
  // Do nothing - silent logging
};

// Database connection configurations
const dbConfig = {
  // Central auth database
  auth: {
    database: process.env.DB_AUTH_NAME || 'factory_auth',
    username: process.env.DB_AUTH_USER || 'root',
    password: process.env.DB_AUTH_PASSWORD || 'Kwazak_290906',
    host: process.env.DB_AUTH_HOST || 'localhost',
    port: process.env.DB_AUTH_PORT || 3306,
    dialect: 'mysql',
    logging: customLogger, // Use custom logger instead of false
    pool: {
      max: 10,
      min: 0,
      acquire: 30000,
      idle: 10000
    }
  },
  
  // Factory 1 database
  factory1: {
    database: process.env.DB_F1_NAME || 'factory_1',
    username: process.env.DB_F1_USER || 'root',
    password: process.env.DB_F1_PASSWORD || 'Kwazak_290906',
    host: process.env.DB_F1_HOST || 'localhost',
    port: process.env.DB_F1_PORT || 3306,
    dialect: 'mysql',
    logging: customLogger, // Use custom logger instead of false
    pool: {
      max: 10,
      min: 0,
      acquire: 30000,
      idle: 10000
    }
  },
  
  // Factory 2 database
  factory2: {
    database: process.env.DB_F2_NAME || 'factory_2',
    username: process.env.DB_F2_USER || 'root',
    password: process.env.DB_F2_PASSWORD || 'Kwazak_290906',
    host: process.env.DB_F2_HOST || 'localhost',
    port: process.env.DB_F2_PORT || 3306,
    dialect: 'mysql',
    logging: customLogger, // Use custom logger instead of false
    pool: {
      max: 10,
      min: 0,
      acquire: 30000,
      idle: 10000
    }
  }
};

// Create Sequelize instances
const databases = {
  auth: new Sequelize(dbConfig.auth),
  factory1: new Sequelize(dbConfig.factory1),
  factory2: new Sequelize(dbConfig.factory2)
};

// Test all connections
const testConnections = async () => {
  try {
    console.log('🔌 Testing database connections...');
    
    // Test auth DB
    await databases.auth.authenticate();
    console.log('✅ Auth database connected successfully');
    
    // Test factory 1 DB
    await databases.factory1.authenticate();
    console.log('✅ Factory 1 database connected successfully');
    
    // Test factory 2 DB
    await databases.factory2.authenticate();
    console.log('✅ Factory 2 database connected successfully');
    
    console.log('🎉 All databases connected!\n');
    return true;
  } catch (error) {
    console.error('❌ Database connection error:', error.message);
    return false;
  }
};

// Get database instance by factory ID
const getFactoryDb = (factoryId) => {
  if (!factoryId) {
    throw new Error('Factory ID is required');
  }
  
  const dbKey = `factory${factoryId}`;
  const db = databases[dbKey];
  
  if (!db) {
    throw new Error(`Database not found for factory ${factoryId}`);
  }
  
  return db;
};

// Get auth database
const getAuthDb = () => {
  return databases.auth;
};

// Close all connections
const closeConnections = async () => {
  try {
    console.log('🔌 Closing database connections...');
    
    await databases.auth.close();
    console.log('✅ Auth database connection closed');
    
    await databases.factory1.close();
    console.log('✅ Factory 1 database connection closed');
    
    await databases.factory2.close();
    console.log('✅ Factory 2 database connection closed');
    
    console.log('🎉 All connections closed');
  } catch (error) {
    console.error('❌ Error closing connections:', error.message);
  }
};

module.exports = {
  databases,
  dbConfig,
  testConnections,
  getFactoryDb,
  getAuthDb,
  closeConnections
};
