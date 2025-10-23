const axios = require('axios');

const BASE_URL = 'http://localhost:5000/api';

// Function to login and get token
async function login() {
  try {
    const response = await axios.post(`${BASE_URL}/auth/login`, {
      username: 'admin',
      password: 'admin123'
    });
    return response.data.data.token;
  } catch (error) {
    console.error('❌ Login failed:', error.message);
    throw error;
  }
}

// Test GET /api/qc/inspections
async function testGetInspections(token) {
  try {
    console.log('\n📋 Testing GET /api/qc/inspections...');
    const response = await axios.get(`${BASE_URL}/qc/inspections`, {
      params: { page: 1, limit: 10 },
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log('✅ GET /api/qc/inspections - SUCCESS');
    console.log('   Status:', response.status);
    console.log('   Data count:', response.data.data.inspections.length);
    console.log('   Total:', response.data.data.pagination.total);
    return true;
  } catch (error) {
    console.error('❌ GET /api/qc/inspections - FAILED');
    console.error('   Error:', error.response?.data?.message || error.message);
    console.error('   SQL Error:', error.response?.data?.error);
    return false;
  }
}

// Test GET /api/qc/statistics
async function testGetStatistics(token) {
  try {
    console.log('\n📊 Testing GET /api/qc/statistics...');
    const response = await axios.get(`${BASE_URL}/qc/statistics`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log('✅ GET /api/qc/statistics - SUCCESS');
    console.log('   Status:', response.status);
    console.log('   Total Inspections:', response.data.data.totalInspections);
    console.log('   By Status:', response.data.data.inspectionsByStatus);
    console.log('   By Approval:', response.data.data.inspectionsByApproval);
    return true;
  } catch (error) {
    console.error('❌ GET /api/qc/statistics - FAILED');
    console.error('   Error:', error.response?.data?.message || error.message);
    console.error('   SQL Error:', error.response?.data?.error);
    return false;
  }
}

// Test GET /api/qc/standards
async function testGetStandards(token) {
  try {
    console.log('\n📖 Testing GET /api/qc/standards...');
    const response = await axios.get(`${BASE_URL}/qc/standards`, {
      params: { page: 1, limit: 10 },
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log('✅ GET /api/qc/standards - SUCCESS');
    console.log('   Status:', response.status);
    console.log('   Data count:', response.data.data.standards.length);
    console.log('   Total:', response.data.data.pagination.total);
    return true;
  } catch (error) {
    console.error('❌ GET /api/qc/standards - FAILED');
    console.error('   Error:', error.response?.data?.message || error.message);
    return false;
  }
}

// Main test runner
async function runTests() {
  console.log('='.repeat(50));
  console.log('🧪 TESTING QC API ENDPOINTS (FIXED)');
  console.log('='.repeat(50));

  try {
    // Login
    console.log('\n🔐 Logging in...');
    const token = await login();
    console.log('✅ Login successful');

    // Run tests
    const results = {
      inspections: await testGetInspections(token),
      statistics: await testGetStatistics(token),
      standards: await testGetStandards(token)
    };

    // Summary
    console.log('\n' + '='.repeat(50));
    console.log('📊 TEST SUMMARY');
    console.log('='.repeat(50));
    console.log(`Inspections: ${results.inspections ? '✅ PASSED' : '❌ FAILED'}`);
    console.log(`Statistics:  ${results.statistics ? '✅ PASSED' : '❌ FAILED'}`);
    console.log(`Standards:   ${results.standards ? '✅ PASSED' : '❌ FAILED'}`);
    
    const passedCount = Object.values(results).filter(r => r).length;
    const totalCount = Object.keys(results).length;
    
    console.log('\n' + '='.repeat(50));
    console.log(`RESULT: ${passedCount}/${totalCount} tests passed`);
    console.log('='.repeat(50));

    if (passedCount === totalCount) {
      console.log('\n✅ ALL TESTS PASSED! QC API is working correctly.');
    } else {
      console.log('\n⚠️ Some tests failed. Please check errors above.');
    }

  } catch (error) {
    console.error('\n❌ Test execution failed:', error.message);
  }
}

// Run tests
runTests();
