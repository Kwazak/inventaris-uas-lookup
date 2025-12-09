require('dotenv').config();

// Debug: log loaded env vars
console.log('📝 Shared Config - Environment Variables:');
console.log('  DB_HOST:', process.env.DB_HOST);
console.log('  DB_USER:', process.env.DB_USER);
console.log('  DB_PASSWORD:', process.env.DB_PASSWORD ? '***' : '(empty)');
console.log('  DB_AUTH_NAME:', process.env.DB_AUTH_NAME);
console.log('  DB_FACTORY_NAME:', process.env.DB_FACTORY_NAME);

/**
 * Shared database configuration
 */
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '3306'),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  dialect: 'mysql',
  timezone: '+07:00',
  pool: {
    max: 10,
    min: 0,
    acquire: 30000,
    idle: 10000
  },
  logging: process.env.NODE_ENV === 'development' ? console.log : false
};

/**
 * Get database config for auth database
 */
const getAuthDbConfig = () => ({
  ...dbConfig,
  database: process.env.DB_AUTH_NAME || 'factory_auth'
});

/**
 * Get database config for Factory 1
 */
const getFactory1DbConfig = () => ({
  ...dbConfig,
  database: process.env.DB_F1_NAME || 'factory_1'
});

/**
 * Get database config for Factory 2
 */
const getFactory2DbConfig = () => ({
  ...dbConfig,
  database: process.env.DB_F2_NAME || 'factory_2'
});

/**
 * Server configuration
 */
const serverConfig = {
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET || 'change_this_secret_in_production',
  jwtExpiry: process.env.JWT_EXPIRY || '24h',
  jwtRefreshExpiry: process.env.JWT_REFRESH_EXPIRY || '7d',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  apiPrefix: process.env.API_PREFIX || '/api'
};

module.exports = {
  dbConfig,
  getAuthDbConfig,
  getFactory1DbConfig,
  getFactory2DbConfig,
  serverConfig
};
