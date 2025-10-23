const axios = require('axios');

async function testStandards() {
  try {
    // Login first
    console.log('🔐 Logging in...');
    const loginResponse = await axios.post('http://localhost:5000/api/auth/login', {
      username: 'admin',
      password: 'admin123'
    });
    
    const token = loginResponse.data.data.token;
    console.log('✅ Logged in successfully\n');
    
    // Test GET standards
    console.log('📋 Testing GET /api/qc/standards...');
    const response = await axios.get('http://localhost:5000/api/qc/standards', {
      params: { page: 1, limit: 10 },
      headers: { Authorization: `Bearer ${token}` }
    });
    
    console.log('✅ SUCCESS!');
    console.log('Status:', response.status);
    console.log('Standards count:', response.data.data.standards.length);
    console.log('\nFirst standard:');
    console.log(JSON.stringify(response.data.data.standards[0], null, 2));
    
  } catch (error) {
    console.error('❌ ERROR:', error.message);
    if (error.response) {
      console.error('Status:', error.response.status);
      console.error('Response:', JSON.stringify(error.response.data, null, 2));
    } else {
      console.error('Full error:', error);
    }
  }
}

testStandards();
