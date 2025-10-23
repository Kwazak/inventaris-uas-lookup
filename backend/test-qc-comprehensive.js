const axios = require('axios');

const BASE_URL = 'http://localhost:5000/api';
let authToken = '';
let createdStandardId = null;
let createdInspectionId = null;

// Color codes for terminal output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

const testResults = {
  passed: 0,
  failed: 0,
  total: 0,
  details: []
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function logTest(testName, passed, details = '') {
  testResults.total++;
  if (passed) {
    testResults.passed++;
    log(`✅ ${testName}`, 'green');
  } else {
    testResults.failed++;
    log(`❌ ${testName}`, 'red');
    if (details) log(`   Error: ${details}`, 'red');
  }
  testResults.details.push({ testName, passed, details });
}

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ============================================
// 1. AUTHENTICATION TEST
// ============================================
async function testAuthentication() {
  log('\n' + '='.repeat(60), 'cyan');
  log('1. AUTHENTICATION TEST', 'bright');
  log('='.repeat(60), 'cyan');

  try {
    const response = await axios.post(`${BASE_URL}/auth/login`, {
      username: 'admin',
      password: 'admin123'
    });

    if (response.status === 200 && response.data.data.token) {
      authToken = response.data.data.token;
      logTest('POST /api/auth/login', true);
      log(`   Token: ${authToken.substring(0, 30)}...`, 'blue');
      return true;
    } else {
      logTest('POST /api/auth/login', false, 'No token in response');
      return false;
    }
  } catch (error) {
    logTest('POST /api/auth/login', false, error.response?.data?.message || error.message);
    return false;
  }
}

// ============================================
// 2. QC STANDARDS TESTS
// ============================================
async function testQCStandards() {
  log('\n' + '='.repeat(60), 'cyan');
  log('2. QC STANDARDS API TESTS', 'bright');
  log('='.repeat(60), 'cyan');

  const headers = { Authorization: `Bearer ${authToken}` };

  // 2.1 GET Standards (Initial)
  try {
    const response = await axios.get(`${BASE_URL}/qc/standards`, {
      params: { page: 1, limit: 10 },
      headers
    });
    
    const passed = response.status === 200 && 
                   response.data.success && 
                   Array.isArray(response.data.data.standards);
    
    logTest('GET /api/qc/standards', passed);
    if (passed) {
      log(`   Found ${response.data.data.standards.length} standards`, 'blue');
      log(`   Total: ${response.data.data.pagination.total}`, 'blue');
    }
  } catch (error) {
    logTest('GET /api/qc/standards', false, error.response?.data?.message || error.message);
  }

  // 2.2 POST Create Standard
  try {
    const timestamp = Date.now();
    const newStandard = {
      standard_code: `QCS-TEST-${timestamp}`,
      item_type: 'material',
      item_id: 1,
      parameter_name: 'Test Parameter',
      specification: 'Automated test standard specification',
      min_value: 10.5,
      max_value: 20.5,
      target_value: 15.5,
      unit: 'kg',
      test_method: 'Digital measurement',
      sampling_size: 5,
      is_active: true,
      notes: 'Automated test notes'
    };

    const response = await axios.post(`${BASE_URL}/qc/standards`, newStandard, { headers });
    
    const passed = response.status === 201 && 
                   response.data.success && 
                   response.data.data.id;
    
    if (passed) {
      createdStandardId = response.data.data.id;
      logTest('POST /api/qc/standards', true);
      log(`   Created Standard ID: ${createdStandardId}`, 'blue');
      log(`   Code: ${response.data.data.standard_code}`, 'blue');
    } else {
      logTest('POST /api/qc/standards', false, 'Invalid response structure');
    }
  } catch (error) {
    logTest('POST /api/qc/standards', false, error.response?.data?.message || error.message);
  }

  await sleep(500);

  // 2.3 GET Standard by ID
  if (createdStandardId) {
    try {
      const response = await axios.get(`${BASE_URL}/qc/standards/${createdStandardId}`, { headers });
      
      const passed = response.status === 200 && 
                     response.data.success && 
                     response.data.data.id === createdStandardId;
      
      logTest(`GET /api/qc/standards/${createdStandardId}`, passed);
      if (passed) {
        log(`   Rules count: ${response.data.data.rules?.length || 0}`, 'blue');
      }
    } catch (error) {
      logTest(`GET /api/qc/standards/${createdStandardId}`, false, error.response?.data?.message || error.message);
    }
  }

  // 2.4 PUT Update Standard
  if (createdStandardId) {
    try {
      const updateData = {
        parameter_name: 'Updated Test Parameter',
        specification: 'Updated test specification',
        min_value: 5.0,
        max_value: 25.0,
        target_value: 15.0,
        notes: 'Updated test notes'
      };

      const response = await axios.put(`${BASE_URL}/qc/standards/${createdStandardId}`, updateData, { headers });
      
      const passed = response.status === 200 && response.data.success;
      
      logTest(`PUT /api/qc/standards/${createdStandardId}`, passed);
      if (passed) {
        log(`   Updated parameter: ${response.data.data.parameter_name}`, 'blue');
      }
    } catch (error) {
      logTest(`PUT /api/qc/standards/${createdStandardId}`, false, error.response?.data?.message || error.message);
    }
  }

  // 2.5 Test Validation (Invalid item_type)
  try {
    const invalidStandard = {
      standard_code: `QCS-INVALID-${Date.now()}`,
      item_type: 'invalid_type',
      item_id: 999999,
      parameter_name: 'Invalid',
      specification: 'Test',
      min_value: 10,
      max_value: 20,
      target_value: 15,
      unit: 'kg',
      test_method: 'Test',
      sampling_size: 5
    };

    await axios.post(`${BASE_URL}/qc/standards`, invalidStandard, { headers });
    logTest('POST /api/qc/standards (validation)', false, 'Should reject invalid item_type');
  } catch (error) {
    const passed = error.response?.status === 400 || error.response?.status === 422;
    logTest('POST /api/qc/standards (validation)', passed);
  }
}

// ============================================
// 3. QC INSPECTIONS TESTS
// ============================================
async function testQCInspections() {
  log('\n' + '='.repeat(60), 'cyan');
  log('3. QC INSPECTIONS API TESTS', 'bright');
  log('='.repeat(60), 'cyan');

  const headers = { Authorization: `Bearer ${authToken}` };

  // 3.1 GET Inspections
  try {
    const response = await axios.get(`${BASE_URL}/qc/inspections`, {
      params: { page: 1, limit: 10 },
      headers
    });
    
    const passed = response.status === 200 && 
                   response.data.success && 
                   Array.isArray(response.data.data.inspections);
    
    logTest('GET /api/qc/inspections', passed);
    if (passed) {
      log(`   Found ${response.data.data.inspections.length} inspections`, 'blue');
      log(`   Total: ${response.data.data.pagination.total}`, 'blue');
    }
  } catch (error) {
    logTest('GET /api/qc/inspections', false, error.response?.data?.message || error.message);
    if (error.response?.data?.error) {
      log(`   SQL Error: ${error.response.data.error}`, 'red');
    }
  }

  // 3.2 POST Create Inspection
  if (createdStandardId) {
    try {
      // First, get the standard details
      const standardResponse = await axios.get(`${BASE_URL}/qc/standards/${createdStandardId}`, { headers });
      const standard = standardResponse.data.data;

      const newInspection = {
        inspection_date: new Date().toISOString().split('T')[0],
        reference_type: 'stock',
        item_type: standard.item_type,
        item_id: standard.item_id,
        batch_number: `BATCH-${Date.now()}`,
        quantity_inspected: 100,
        notes: 'Automated test inspection',
        items: [
          {
            standard_id: createdStandardId,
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

      const response = await axios.post(`${BASE_URL}/qc/inspections`, newInspection, { headers });
      
      const passed = response.status === 201 && 
                     response.data.success && 
                     response.data.data.id;
      
      if (passed) {
        createdInspectionId = response.data.data.id;
        logTest('POST /api/qc/inspections', true);
        log(`   Created Inspection ID: ${createdInspectionId}`, 'blue');
        log(`   Number: ${response.data.data.inspection_number}`, 'blue');
      } else {
        logTest('POST /api/qc/inspections', false, 'Invalid response structure');
      }
    } catch (error) {
      logTest('POST /api/qc/inspections', false, error.response?.data?.message || error.message);
      if (error.response?.data?.errors) {
        error.response.data.errors.forEach(err => {
          log(`   - ${err.msg} (${err.path})`, 'red');
        });
      }
    }
  } else {
    log('   ⚠️  Skipping inspection creation (no standard ID)', 'yellow');
  }

  await sleep(500);

  // 3.3 GET Inspection by ID
  if (createdInspectionId) {
    try {
      const response = await axios.get(`${BASE_URL}/qc/inspections/${createdInspectionId}`, { headers });
      
      const passed = response.status === 200 && 
                     response.data.success && 
                     response.data.data.id === createdInspectionId;
      
      logTest(`GET /api/qc/inspections/${createdInspectionId}`, passed);
      if (passed) {
        log(`   Item type: ${response.data.data.item_type}`, 'blue');
        log(`   Has item data: ${!!response.data.data.item}`, 'blue');
        log(`   Items count: ${response.data.data.items?.length || 0}`, 'blue');
      }
    } catch (error) {
      logTest(`GET /api/qc/inspections/${createdInspectionId}`, false, error.response?.data?.message || error.message);
      if (error.response?.data?.error) {
        log(`   SQL Error: ${error.response.data.error}`, 'red');
      }
    }
  }

  // 3.4 PATCH Approve Inspection
  if (createdInspectionId) {
    try {
      const approvalData = {
        approval_status: 'approved',
        approval_notes: 'Automated test approval'
      };

      const response = await axios.patch(`${BASE_URL}/qc/inspections/${createdInspectionId}/approve`, approvalData, { headers });
      
      const passed = response.status === 200 && 
                     response.data.success &&
                     response.data.data.approval_status === 'approved';
      
      logTest(`PATCH /api/qc/inspections/${createdInspectionId}/approve`, passed);
      if (passed) {
        log(`   Approval status: ${response.data.data.approval_status}`, 'blue');
        log(`   Approved at: ${response.data.data.approved_at}`, 'blue');
      }
    } catch (error) {
      logTest(`PATCH /api/qc/inspections/${createdInspectionId}/approve`, false, error.response?.data?.message || error.message);
    }
  }

  // 3.5 Test Update Approved Inspection (Should Fail)
  if (createdInspectionId) {
    try {
      const updateData = {
        notes: 'Trying to update approved inspection'
      };

      await axios.put(`${BASE_URL}/qc/inspections/${createdInspectionId}`, updateData, { headers });
      logTest('PUT /api/qc/inspections/:id (approved)', false, 'Should prevent editing approved inspection');
    } catch (error) {
      const passed = error.response?.status === 400 || error.response?.status === 403;
      logTest('PUT /api/qc/inspections/:id (approved)', passed);
      if (passed) {
        log(`   Correctly rejected: ${error.response?.data?.message}`, 'blue');
      }
    }
  }
}

// ============================================
// 4. QC STATISTICS TESTS
// ============================================
async function testQCStatistics() {
  log('\n' + '='.repeat(60), 'cyan');
  log('4. QC STATISTICS API TESTS', 'bright');
  log('='.repeat(60), 'cyan');

  const headers = { Authorization: `Bearer ${authToken}` };

  // 4.1 GET Statistics (All)
  try {
    const response = await axios.get(`${BASE_URL}/qc/statistics`, { headers });
    
    const passed = response.status === 200 && 
                   response.data.success &&
                   typeof response.data.data.summary.total_inspections === 'number';
    
    logTest('GET /api/qc/statistics', passed);
    if (passed) {
      log(`   Total Inspections: ${response.data.data.summary.total_inspections}`, 'blue');
      log(`   Pass Rate: ${response.data.data.summary.pass_rate}%`, 'blue');
      log(`   By Status: ${JSON.stringify(response.data.data.by_status)}`, 'blue');
      log(`   By Approval: ${JSON.stringify(response.data.data.by_approval)}`, 'blue');
    }
  } catch (error) {
    logTest('GET /api/qc/statistics', false, error.response?.data?.message || error.message);
    if (error.response?.data?.error) {
      log(`   SQL Error: ${error.response.data.error}`, 'red');
    }
  }

  // 4.2 GET Statistics with Date Range
  try {
    const startDate = '2025-01-01';
    const endDate = '2025-12-31';
    
    const response = await axios.get(`${BASE_URL}/qc/statistics`, {
      params: { start_date: startDate, end_date: endDate },
      headers
    });
    
    const passed = response.status === 200 && response.data.success;
    
    logTest('GET /api/qc/statistics (with date range)', passed);
    if (passed) {
      log(`   Total in range: ${response.data.data.summary.total_inspections}`, 'blue');
    }
  } catch (error) {
    logTest('GET /api/qc/statistics (with date range)', false, error.response?.data?.message || error.message);
  }

  // 4.3 GET Statistics by Item Type
  try {
    const response = await axios.get(`${BASE_URL}/qc/statistics`, {
      params: { item_type: 'material' },
      headers
    });
    
    const passed = response.status === 200 && response.data.success;
    
    logTest('GET /api/qc/statistics (by item_type)', passed);
    if (passed) {
      log(`   Material inspections: ${response.data.data.summary.total_inspections}`, 'blue');
    }
  } catch (error) {
    logTest('GET /api/qc/statistics (by item_type)', false, error.response?.data?.message || error.message);
  }
}

// ============================================
// 5. CLEANUP (Optional)
// ============================================
async function testCleanup() {
  log('\n' + '='.repeat(60), 'cyan');
  log('5. CLEANUP (Optional)', 'bright');
  log('='.repeat(60), 'cyan');

  const headers = { Authorization: `Bearer ${authToken}` };

  // Delete created inspection
  if (createdInspectionId) {
    try {
      const response = await axios.delete(`${BASE_URL}/qc/inspections/${createdInspectionId}`, { headers });
      const passed = response.status === 200;
      logTest(`DELETE /api/qc/inspections/${createdInspectionId}`, passed);
    } catch (error) {
      log(`   ⚠️  Could not delete inspection: ${error.response?.data?.message || error.message}`, 'yellow');
    }
  }

  // Delete created standard
  if (createdStandardId) {
    try {
      const response = await axios.delete(`${BASE_URL}/qc/standards/${createdStandardId}`, { headers });
      const passed = response.status === 200;
      logTest(`DELETE /api/qc/standards/${createdStandardId}`, passed);
    } catch (error) {
      log(`   ⚠️  Could not delete standard: ${error.response?.data?.message || error.message}`, 'yellow');
    }
  }
}

// ============================================
// MAIN TEST RUNNER
// ============================================
async function runAllTests() {
  log('\n' + '█'.repeat(60), 'bright');
  log('🧪 QC FEATURE COMPREHENSIVE TESTING', 'bright');
  log('Backend API: http://localhost:5000/api', 'cyan');
  log('█'.repeat(60), 'bright');

  const startTime = Date.now();

  // Run tests
  const authSuccess = await testAuthentication();
  
  if (authSuccess) {
    await testQCStandards();
    await testQCInspections();
    await testQCStatistics();
    await testCleanup();
  } else {
    log('\n❌ Authentication failed. Cannot proceed with other tests.', 'red');
    log('Please ensure:', 'yellow');
    log('  1. Backend server is running on port 5000', 'yellow');
    log('  2. Database is accessible', 'yellow');
    log('  3. User admin/admin123 exists', 'yellow');
  }

  const endTime = Date.now();
  const duration = ((endTime - startTime) / 1000).toFixed(2);

  // Final Report
  log('\n' + '='.repeat(60), 'cyan');
  log('📊 TEST SUMMARY', 'bright');
  log('='.repeat(60), 'cyan');
  log(`Total Tests: ${testResults.total}`, 'blue');
  log(`Passed: ${testResults.passed}`, 'green');
  log(`Failed: ${testResults.failed}`, testResults.failed > 0 ? 'red' : 'green');
  log(`Duration: ${duration}s`, 'blue');
  log(`Success Rate: ${((testResults.passed / testResults.total) * 100).toFixed(1)}%`, 'cyan');
  
  if (testResults.failed === 0) {
    log('\n🎉 ALL TESTS PASSED! QC API is working correctly.', 'green');
  } else {
    log('\n⚠️  Some tests failed. Please review errors above.', 'yellow');
  }
  
  log('='.repeat(60), 'cyan');
  
  // Return results for further processing
  return testResults;
}

// Run tests
runAllTests()
  .then(() => process.exit(0))
  .catch(error => {
    log(`\n💥 Test runner error: ${error.message}`, 'red');
    process.exit(1);
  });
