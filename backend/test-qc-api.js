/**
 * QC API Testing Script
 * Run this script to test all QC endpoints
 */

const axios = require('axios');

const BASE_URL = 'http://localhost:5000/api';
const TEST_TOKEN = 'test-token'; // Replace with actual token after login

// Color codes for console output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  blue: '\x1b[34m'
};

let testResults = {
  passed: 0,
  failed: 0,
  total: 0
};

// Helper function to make authenticated requests
async function makeRequest(method, url, data = null) {
  try {
    const config = {
      method,
      url: `${BASE_URL}${url}`,
      headers: {
        'Authorization': `Bearer ${TEST_TOKEN}`,
        'Content-Type': 'application/json'
      }
    };
    
    if (data) {
      config.data = data;
    }
    
    const response = await axios(config);
    return { success: true, data: response.data, status: response.status };
  } catch (error) {
    return { 
      success: false, 
      error: error.response?.data || error.message,
      status: error.response?.status 
    };
  }
}

function logTest(name, passed, message = '') {
  testResults.total++;
  if (passed) {
    testResults.passed++;
    console.log(`${colors.green}✓${colors.reset} ${name} ${colors.cyan}${message}${colors.reset}`);
  } else {
    testResults.failed++;
    console.log(`${colors.red}✗${colors.reset} ${name} ${colors.red}${message}${colors.reset}`);
  }
}

function logSection(title) {
  console.log(`\n${colors.blue}${'='.repeat(60)}${colors.reset}`);
  console.log(`${colors.blue}${title}${colors.reset}`);
  console.log(`${colors.blue}${'='.repeat(60)}${colors.reset}\n`);
}

async function testQCStandards() {
  logSection('TESTING QC STANDARDS ENDPOINTS');
  
  // Test 1: Get all standards
  console.log('Test 1: GET /api/qc/standards');
  const getAllResult = await makeRequest('GET', '/qc/standards');
  logTest(
    'Get all QC standards',
    getAllResult.success,
    getAllResult.success 
      ? `Found ${getAllResult.data.data?.length || 0} standards`
      : getAllResult.error
  );
  
  // Test 2: Get standards with pagination
  console.log('\nTest 2: GET /api/qc/standards?page=1&limit=5');
  const getPaginatedResult = await makeRequest('GET', '/qc/standards?page=1&limit=5');
  logTest(
    'Get paginated standards',
    getPaginatedResult.success,
    getPaginatedResult.success
      ? `Page 1, ${getPaginatedResult.data.data?.length || 0} items`
      : getPaginatedResult.error
  );
  
  // Test 3: Create new standard
  console.log('\nTest 3: POST /api/qc/standards');
  const newStandard = {
    standard_code: `STD-TEST-${Date.now()}`,
    item_type: 'material',
    item_id: 1,
    parameter_name: 'Test Weight',
    specification: 'Test specification',
    min_value: 95.0,
    max_value: 105.0,
    target_value: 100.0,
    unit: 'kg',
    sample_size: 5,
    test_method: 'Digital Scale',
    notes: 'Automated test data',
    is_active: true
  };
  
  const createResult = await makeRequest('POST', '/qc/standards', newStandard);
  logTest(
    'Create new QC standard',
    createResult.success,
    createResult.success
      ? `Created standard ID: ${createResult.data.data?.id}`
      : createResult.error
  );
  
  let createdStandardId = null;
  if (createResult.success) {
    createdStandardId = createResult.data.data?.id;
  }
  
  // Test 4: Get standard by ID
  if (createdStandardId) {
    console.log(`\nTest 4: GET /api/qc/standards/${createdStandardId}`);
    const getByIdResult = await makeRequest('GET', `/qc/standards/${createdStandardId}`);
    logTest(
      'Get standard by ID',
      getByIdResult.success,
      getByIdResult.success
        ? `Found: ${getByIdResult.data.data?.standard_code}`
        : getByIdResult.error
    );
    
    // Test 5: Update standard
    console.log(`\nTest 5: PUT /api/qc/standards/${createdStandardId}`);
    const updateData = {
      notes: 'Updated by automated test',
      min_value: 90.0
    };
    const updateResult = await makeRequest('PUT', `/qc/standards/${createdStandardId}`, updateData);
    logTest(
      'Update QC standard',
      updateResult.success,
      updateResult.success
        ? 'Standard updated successfully'
        : updateResult.error
    );
    
    // Test 6: Delete standard
    console.log(`\nTest 6: DELETE /api/qc/standards/${createdStandardId}`);
    const deleteResult = await makeRequest('DELETE', `/qc/standards/${createdStandardId}`);
    logTest(
      'Delete QC standard',
      deleteResult.success,
      deleteResult.success
        ? 'Standard deleted successfully'
        : deleteResult.error
    );
  } else {
    console.log(`\n${colors.yellow}⚠ Skipping tests 4-6 (no standard created)${colors.reset}`);
  }
}

async function testQCInspections() {
  logSection('TESTING QC INSPECTIONS ENDPOINTS');
  
  // Test 1: Get all inspections
  console.log('Test 1: GET /api/qc/inspections');
  const getAllResult = await makeRequest('GET', '/qc/inspections');
  logTest(
    'Get all QC inspections',
    getAllResult.success,
    getAllResult.success
      ? `Found ${getAllResult.data.data?.length || 0} inspections`
      : getAllResult.error
  );
  
  // Test 2: Get inspections with filters
  console.log('\nTest 2: GET /api/qc/inspections?status=pending');
  const getFilteredResult = await makeRequest('GET', '/qc/inspections?status=pending');
  logTest(
    'Get filtered inspections',
    getFilteredResult.success,
    getFilteredResult.success
      ? `Found ${getFilteredResult.data.data?.length || 0} pending inspections`
      : getFilteredResult.error
  );
  
  // Test 3: Create new inspection
  console.log('\nTest 3: POST /api/qc/inspections');
  const newInspection = {
    inspection_date: new Date().toISOString().split('T')[0],
    reference_type: 'stock',
    reference_number: 'TEST-REF-001',
    item_type: 'material',
    item_id: 1,
    batch_number: `BATCH-TEST-${Date.now()}`,
    quantity_inspected: 100,
    unit: 'kg',
    notes: 'Automated test inspection',
    items: [
      {
        standard_id: 1,
        parameter_name: 'Weight',
        measured_value: 98.5,
        min_value: 95,
        max_value: 105,
        target_value: 100,
        unit: 'kg',
        result: 'pass',
        notes: 'Test item 1'
      }
    ]
  };
  
  const createResult = await makeRequest('POST', '/qc/inspections', newInspection);
  logTest(
    'Create new QC inspection',
    createResult.success,
    createResult.success
      ? `Created inspection: ${createResult.data.data?.inspection_number}`
      : createResult.error
  );
  
  let createdInspectionId = null;
  if (createResult.success) {
    createdInspectionId = createResult.data.data?.id;
  }
  
  // Test 4: Get inspection by ID
  if (createdInspectionId) {
    console.log(`\nTest 4: GET /api/qc/inspections/${createdInspectionId}`);
    const getByIdResult = await makeRequest('GET', `/qc/inspections/${createdInspectionId}`);
    logTest(
      'Get inspection by ID',
      getByIdResult.success,
      getByIdResult.success
        ? `Found: ${getByIdResult.data.data?.inspection_number}`
        : getByIdResult.error
    );
    
    // Test 5: Approve inspection
    console.log(`\nTest 5: PATCH /api/qc/inspections/${createdInspectionId}/approve`);
    const approveData = {
      approval_status: 'approved',
      notes: 'Approved by automated test'
    };
    const approveResult = await makeRequest('PATCH', `/qc/inspections/${createdInspectionId}/approve`, approveData);
    logTest(
      'Approve QC inspection',
      approveResult.success,
      approveResult.success
        ? 'Inspection approved successfully'
        : approveResult.error
    );
    
    // Test 6: Try to delete approved inspection (should fail)
    console.log(`\nTest 6: DELETE /api/qc/inspections/${createdInspectionId} (should fail)`);
    const deleteResult = await makeRequest('DELETE', `/qc/inspections/${createdInspectionId}`);
    logTest(
      'Prevent deletion of approved inspection',
      !deleteResult.success, // Should fail
      !deleteResult.success
        ? 'Correctly prevented deletion'
        : 'ERROR: Allowed deletion of approved inspection!'
    );
  } else {
    console.log(`\n${colors.yellow}⚠ Skipping tests 4-6 (no inspection created)${colors.reset}`);
  }
}

async function testQCStatistics() {
  logSection('TESTING QC STATISTICS ENDPOINT');
  
  console.log('Test 1: GET /api/qc/statistics');
  const statsResult = await makeRequest('GET', '/qc/statistics');
  logTest(
    'Get QC statistics',
    statsResult.success,
    statsResult.success
      ? `Total inspections: ${statsResult.data.data?.totalInspections || 0}`
      : statsResult.error
  );
  
  if (statsResult.success) {
    const stats = statsResult.data.data;
    console.log(`\n  ${colors.cyan}Statistics Summary:${colors.reset}`);
    console.log(`  - Total Inspections: ${stats.totalInspections || 0}`);
    console.log(`  - Pending: ${stats.byStatus?.pending || 0}`);
    console.log(`  - Passed: ${stats.byStatus?.passed || 0}`);
    console.log(`  - Failed: ${stats.byStatus?.failed || 0}`);
    console.log(`  - Pass Rate: ${stats.passRate || 0}%`);
  }
}

async function runAllTests() {
  console.log(`\n${colors.cyan}${'='.repeat(60)}${colors.reset}`);
  console.log(`${colors.cyan}   QC API TESTING - Factory Inventory System${colors.reset}`);
  console.log(`${colors.cyan}${'='.repeat(60)}${colors.reset}\n`);
  console.log(`${colors.yellow}Base URL: ${BASE_URL}${colors.reset}`);
  console.log(`${colors.yellow}Token: ${TEST_TOKEN === 'test-token' ? 'Using test token' : 'Using real token'}${colors.reset}\n`);
  
  try {
    await testQCStandards();
    await testQCInspections();
    await testQCStatistics();
    
    // Print summary
    logSection('TEST SUMMARY');
    console.log(`Total Tests: ${testResults.total}`);
    console.log(`${colors.green}Passed: ${testResults.passed}${colors.reset}`);
    console.log(`${colors.red}Failed: ${testResults.failed}${colors.reset}`);
    console.log(`Success Rate: ${((testResults.passed / testResults.total) * 100).toFixed(2)}%\n`);
    
    if (testResults.failed === 0) {
      console.log(`${colors.green}${'='.repeat(60)}${colors.reset}`);
      console.log(`${colors.green}   ✓ ALL TESTS PASSED!${colors.reset}`);
      console.log(`${colors.green}${'='.repeat(60)}${colors.reset}\n`);
    } else {
      console.log(`${colors.yellow}${'='.repeat(60)}${colors.reset}`);
      console.log(`${colors.yellow}   ⚠ SOME TESTS FAILED${colors.reset}`);
      console.log(`${colors.yellow}${'='.repeat(60)}${colors.reset}\n`);
    }
  } catch (error) {
    console.error(`${colors.red}Fatal error during testing:${colors.reset}`, error.message);
    process.exit(1);
  }
}

// Check if server is running
async function checkServer() {
  try {
    const response = await axios.get(`${BASE_URL}/`);
    return true;
  } catch (error) {
    console.error(`${colors.red}✗ Cannot connect to server at ${BASE_URL}${colors.reset}`);
    console.error(`${colors.yellow}  Please make sure the backend server is running!${colors.reset}\n`);
    return false;
  }
}

// Main execution
(async () => {
  const serverRunning = await checkServer();
  if (serverRunning) {
    await runAllTests();
  } else {
    process.exit(1);
  }
})();
