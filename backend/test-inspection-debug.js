const axios = require('axios');

const BASE_URL = 'http://localhost:5000/api';

async function testPostInspection() {
  try {
    // Login first
    console.log('🔐 Logging in...');
    const loginRes = await axios.post(`${BASE_URL}/auth/login`, {
      username: 'admin',
      password: 'admin123'
    });
    
    const token = loginRes.data.data.token;
    console.log('✅ Logged in successfully\n');

    // Get a standard first
    console.log('📋 Getting standards...');
    const standardsRes = await axios.get(`${BASE_URL}/qc/standards`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    
    const standards = standardsRes.data.data.standards;
    console.log(`Found ${standards.length} standards`);
    
    if (standards.length === 0) {
      console.log('❌ No standards found. Creating one first...');
      return;
    }
    
    const standard = standards[0];
    console.log('Using standard:', {
      id: standard.id,
      code: standard.standard_code,
      item_type: standard.item_type,
      item_id: standard.item_id
    });

    // Test POST inspection
    console.log('\n📊 Testing POST /api/qc/inspections...');
    const newInspection = {
      inspection_date: new Date().toISOString().split('T')[0],
      reference_type: 'stock',
      item_type: standard.item_type,
      item_id: standard.item_id,
      batch_number: `BATCH-${Date.now()}`,
      quantity_inspected: 100,
      inspector_id: 1,
      status: 'pending',
      overall_result: 'pending',
      notes: 'Automated test inspection',
      items: [
        {
          standard_id: standard.id,  // Changed from qc_standard_id to standard_id
          parameter_name: standard.parameter_name,
          measured_value: parseFloat(standard.target_value) || 15.0,
          min_value: parseFloat(standard.min_value),
          max_value: parseFloat(standard.max_value),
          target_value: parseFloat(standard.target_value),
          unit: standard.unit,
          result: 'pass',
          remarks: 'Test measurement'
        }
      ]
    };

    console.log('Sending data:', JSON.stringify(newInspection, null, 2));
    
    const postRes = await axios.post(
      `${BASE_URL}/qc/inspections`,
      newInspection,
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

testPostInspection();
