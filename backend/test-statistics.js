const axios = require('axios');

const BASE_URL = 'http://localhost:5000/api';

async function testStatistics() {
  try {
    // Login first
    console.log('🔐 Logging in...');
    const loginRes = await axios.post(`${BASE_URL}/auth/login`, {
      username: 'admin',
      password: 'admin123'
    });
    
    const token = loginRes.data.data.token;
    console.log('✅ Logged in successfully\n');

    // Test GET statistics
    console.log('📊 Testing GET /api/qc/statistics...');
    
    const statsRes = await axios.get(
      `${BASE_URL}/qc/statistics`,
      {
        headers: { Authorization: `Bearer ${token}` }
      }
    );
    
    console.log('\n✅ SUCCESS!');
    console.log('Status:', statsRes.status);
    console.log('Response:', JSON.stringify(statsRes.data, null, 2));
    
  } catch (error) {
    console.error('\n❌ ERROR!');
    console.error('Status:', error.response?.status);
    console.error('Error:', JSON.stringify(error.response?.data, null, 2));
  }
}

testStatistics();
