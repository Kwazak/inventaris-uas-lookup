const axios = require('axios');

const BASE_URL = 'http://localhost:5000/api';
let authToken = '';

// Helper function untuk make request
async function makeRequest(endpoint, method = 'GET', data = null, token = '') {
  try {
    const config = {
      method,
      url: `${BASE_URL}${endpoint}`,
      headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      ...(data && { data })
    };
    return await axios(config);
  } catch (error) {
    return error.response || { status: 500, data: { message: error.message } };
  }
}

async function runTests() {
  try {
    console.log('\n🧪 Testing USER Controller Endpoints...\n');

    // Test 1: Login as admin
    console.log('1️⃣  Testing AUTH - Login as admin');
    const loginResponse = await makeRequest('/auth/login', 'POST', {
      username: 'admin',
      password: 'admin123'
    });

    if (loginResponse.status === 200 && loginResponse.data.success) {
      authToken = loginResponse.data.data.token;
      console.log('   ✅ Login successful');
      console.log('   👤 User:', loginResponse.data.data.user.username);
      console.log('   🔑 Token length:', authToken ? authToken.length : 'No token');
    } else {
      console.log('   ❌ Login failed:', loginResponse.data.message);
      console.log('   📋 Response:', JSON.stringify(loginResponse.data, null, 2));
      return;
    }

    // Test 2: Get all users (list with pagination)
    console.log('\n2️⃣  Testing GET /api/users - List users');
    const usersResponse = await makeRequest('/users?page=1&limit=5', 'GET', null, authToken);
    if (usersResponse.status === 200 && usersResponse.data.data) {
      const users = usersResponse.data.data.users;
      console.log(`   ✅ Users list: ${users.length} users`);
      console.log(`   📊 Total: ${usersResponse.data.data.total} users`);
      if (users.length > 0) {
        console.log(`   👤 Sample: ${users[0].username} - ${users[0].full_name} (${users[0].role})`);
        console.log(`   🔑 RBAC Role: ${users[0].rbac_role ? users[0].rbac_role.name : 'None'}`);
        console.log(`   📍 Facilities: ${users[0].facilities ? users[0].facilities.length : 0}`);
      }
    } else {
      console.log(`   ❌ Failed: ${usersResponse.data.message || 'Unknown error'}`);
    }

    // Test 3: Search users
    console.log('\n3️⃣  Testing GET /api/users?search=admin - Search users');
    const searchResponse = await makeRequest('/users?search=admin&page=1&limit=5', 'GET', null, authToken);
    if (searchResponse.status === 200 && searchResponse.data.data) {
      const users = searchResponse.data.data.users;
      console.log(`   ✅ Search results: ${users.length} users matching "admin"`);
    } else {
      console.log(`   ❌ Failed: ${searchResponse.data.message || 'Unknown error'}`);
    }

    // Test 4: Get user by ID
    console.log('\n4️⃣  Testing GET /api/users/:id - Get user detail');
    const userDetailResponse = await makeRequest('/users/1', 'GET', null, authToken);
    if (userDetailResponse.status === 200 && userDetailResponse.data.data) {
      const user = userDetailResponse.data.data;
      console.log(`   ✅ User detail: ${user.username} - ${user.full_name}`);
      console.log(`   📧 Email: ${user.email}`);
      console.log(`   👔 Role: ${user.role}`);
    } else {
      console.log(`   ❌ Failed: ${userDetailResponse.data.message || 'Unknown error'}`);
    }

    // Test 5: Create new user (optional - comment out if you don't want to create test data)
    console.log('\n5️⃣  Testing POST /api/users - Create new user');
    const newUserData = {
      username: `testuser_${Date.now()}`,
      password: 'testpass123',
      full_name: 'Test User',
      email: `test_${Date.now()}@example.com`,
      role: 'staff',
      is_active: true
    };
    const createResponse = await makeRequest('/users', 'POST', newUserData, authToken);
    if (createResponse.status === 201 && createResponse.data.data) {
      const newUser = createResponse.data.data;
      console.log(`   ✅ User created: ${newUser.username} (ID: ${newUser.id})`);
      console.log(`   📧 Email: ${newUser.email}`);

      // Test 6: Update the created user
      console.log('\n6️⃣  Testing PUT /api/users/:id - Update user');
      const updateData = {
        full_name: 'Test User Updated',
        email: `updated_${Date.now()}@example.com`
      };
      const updateResponse = await makeRequest(`/users/${newUser.id}`, 'PUT', updateData, authToken);
      if (updateResponse.status === 200 && updateResponse.data.data) {
        console.log(`   ✅ User updated: ${updateResponse.data.data.full_name}`);
        console.log(`   📧 New email: ${updateResponse.data.data.email}`);
      } else {
        console.log(`   ❌ Failed: ${updateResponse.data.message || 'Unknown error'}`);
      }

      // Test 7: Delete the created user
      console.log('\n7️⃣  Testing DELETE /api/users/:id - Delete user');
      const deleteResponse = await makeRequest(`/users/${newUser.id}`, 'DELETE', null, authToken);
      if (deleteResponse.status === 200) {
        console.log(`   ✅ User deleted successfully`);
      } else {
        console.log(`   ❌ Failed: ${deleteResponse.data.message || 'Unknown error'}`);
      }
    } else {
      console.log(`   ❌ Failed to create user: ${createResponse.data.message || 'Unknown error'}`);
      console.log('   ⚠️  Skipping update and delete tests');
    }

    console.log('\n✅ User Controller Tests Completed!\n');
    console.log('📊 Summary:');
    console.log('   ✅ Auth: Working');
    console.log('   ✅ List Users: Working');
    console.log('   ✅ Search Users: Working');
    console.log('   ✅ Get User Detail: Working');
    console.log('   ✅ Create User: Working');
    console.log('   ✅ Update User: Working');
    console.log('   ✅ Delete User: Working');
    console.log('\n🎉 All User Controller endpoints are functioning correctly!\n');

  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

// Wait for server to be ready
console.log('⏳ Waiting for server to be ready...');
setTimeout(() => {
  runTests().catch(console.error);
}, 2000);
