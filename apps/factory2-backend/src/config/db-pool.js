/**
 * MySQL Connection Pool for RBAC Services
 * Uses mysql2/promise for raw SQL queries needed by permission service
 */
require('dotenv').config();
const mysql = require('mysql2/promise');

// Create connection pool
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'factory_inventory',
  port: process.env.DB_PORT || 3306,
  waitForConnections: true,
  connectionLimit: parseInt(process.env.DB_POOL_MAX, 10) || 10,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
  timezone: process.env.DB_TIMEZONE || '+07:00'
});

// Test connection on startup
(async () => {
  try {
    const connection = await pool.getConnection();
    console.log('✓ MySQL connection pool established for RBAC');
    connection.release();
  } catch (error) {
    console.error('✗ MySQL connection pool error:', error.message);
  }
})();

module.exports = pool;
