const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
require('express-async-errors');

console.log('=== FACTORY 2 BACKEND STARTING ===');
console.log('Environment:', {
  NODE_ENV: process.env.NODE_ENV,
  PORT: process.env.PORT,
  FACTORY_ID: process.env.FACTORY_ID,
  DB_FACTORY_NAME: process.env.DB_FACTORY_NAME
});

const app = require('./app');
const { connectDB } = require('./utils/database');

const PORT = process.env.PORT || 5002;
const FACTORY_ID = process.env.FACTORY_ID || 2;

// Test database connection
const connectDatabase = async () => {
  console.log('=== CONNECTING TO DATABASE ===');
  try {
    await connectDB();
    console.log('✅ Database connected successfully');
    console.log(`📊 Factory ${FACTORY_ID} Database: ${process.env.DB_FACTORY_NAME}`);
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    process.exit(1);
  }
};

// Start server
const startServer = async () => {
  console.log('=== STARTING SERVER ===');
  try {
    await connectDatabase();
    
    const server = app.listen(PORT, () => {
      console.log('=== SERVER STARTED SUCCESSFULLY ===');
      console.log(`🚀 Factory ${FACTORY_ID} Backend running on port ${PORT}`);
      console.log(`📡 API endpoint: http://localhost:${PORT}/api`);
      console.log(`🏭 Factory: Retail Hub (Full Features)`);
      console.log(`✅ Manufacturing: Available`);
      console.log(`✅ Sales/POS: Available`);
    });

    server.on('error', (error) => {
      console.error('💥 SERVER ERROR:', error);
      if (error.code === 'EADDRINUSE') {
        console.error(`Port ${PORT} is already in use!`);
      }
      process.exit(1);
    });
  } catch (error) {
    console.error('=== SERVER START ERROR ===');
    console.error('Error:', error);
    process.exit(1);
  }
};

// Handle uncaught errors
process.on('unhandledRejection', (err) => {
  console.error('💥 UNHANDLED REJECTION! Shutting down...');
  console.error('Error:', err);
  // Don't exit immediately for debugging
  // process.exit(1);
});

process.on('SIGTERM', () => {
  console.log('👋 SIGTERM RECEIVED. Shutting down gracefully');
  // process.exit(0);
});

process.on('SIGINT', () => {
  console.log('👋 SIGINT RECEIVED. Shutting down gracefully');
  // process.exit(0);
});

// Start the server
startServer().then(() => {
  console.log('✅ startServer() completed successfully');
}).catch((err) => {
  console.error('❌ startServer() failed:', err);
  process.exit(1);
});
