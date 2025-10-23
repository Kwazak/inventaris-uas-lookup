const axios = require('axios');

const BASE_URL = 'http://localhost:5000/api';

async function testPostStandard() {
  try {
    // Login first
    console.log('🔐 Logging in...');
    const loginRes = await axios.post(`${BASE_URL}/auth/login`, {
      username: 'admin',
      password: 'admin123'
    });
    
    const token = loginRes.data.data.token;
    console.log('✅ Logged in successfully\n');

    // Test POST with valid data
    console.log('📋 Testing POST /api/qc/standards...');
    const timestamp = Date.now();
    const newStandard = {
      standard_code: `QCS-TEST-${timestamp}`,
      item_type: 'material',
      item_id: 1,
      parameter_name: 'Test Parameter',
      specification: 'Test specification',
      min_value: 10.5,
      max_value: 20.5,
      target_value: 15.5,
      unit: 'kg',
      test_method: 'Test method',
      sampling_size: 5,
      is_active: true,
      notes: 'Test notes'
    };

    console.log('Sending data:', JSON.stringify(newStandard, null, 2));
    
    const postRes = await axios.post(
      `${BASE_URL}/qc/standards`,
      newStandard,
      {
        headers: { Authorization: `Bearer ${token}` }
      }
    );
    
    console.log('\n✅ SUCCESS!');
    console.log('Status:', postRes.status);
    console.log('Response:', JSON.stringify(postRes.data, null, 2));
    
  } catch (error) {
    console.error('\n❌ ERROR!');
    console.error('Status:', error.response?.status);
    console.error('Error:', JSON.stringify(error.response?.data, null, 2));
  }
}

testPostStandard();
