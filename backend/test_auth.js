// Express server runs on port 5000 in this project.
const BASE_URL = 'http://localhost:5000/api';

// Generate a random email to prevent collisions on multiple runs
const testEmail = `test.user.${Math.floor(Math.random() * 100000)}@example.com`;
const testName = 'Test Suite User';
const testPassword = 'SecurePassword123!';

async function runTests() {
  console.log('====================================================');
  console.log('       PROMPTEASY AUTHENTICATION TEST SUITE         ');
  console.log('====================================================');
  
  let passedCount = 0;
  let failedCount = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`[PASS] ${message}`);
      passedCount++;
    } else {
      console.error(`[FAIL] ${message}`);
      failedCount++;
    }
  }

  try {
    // ----------------------------------------------------
    // Test 1: Accessing Protected Route without token
    // ----------------------------------------------------
    console.log('\n--- Test 1: Accessing Protected Route without token ---');
    const meResponseNoToken = await fetch(`${BASE_URL}/auth/me`);
    assert(meResponseNoToken.status === 401, 'Unauthorized request should return 401 Status');
    const meNoTokenData = await meResponseNoToken.json();
    assert(meNoTokenData.success === false, 'success field should be false');
    assert(meNoTokenData.message.includes('token required') || meNoTokenData.message.includes('Access Denied'), 'Message should indicate token is required');

    // ----------------------------------------------------
    // Test 2: Register New User
    // ----------------------------------------------------
    console.log('\n--- Test 2: Register New User ---');
    const registerResponse = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: testName,
        email: testEmail,
        password: testPassword
      })
    });
    
    assert(registerResponse.status === 201, 'Successful registration should return 201 Status');
    const registerData = await registerResponse.json();
    assert(registerData.success === true, 'Registration success field should be true');
    assert(!!registerData.token, 'Response should contain a JWT token');
    assert(registerData.user.email === testEmail, 'Response user email should match registered email');

    // Save token for subsequent tests
    const token = registerData.token;

    // ----------------------------------------------------
    // Test 3: Attempt to Register with Duplicate Email
    // ----------------------------------------------------
    console.log('\n--- Test 3: Prevent Register with Duplicate Email ---');
    const registerDupResponse = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: testName,
        email: testEmail,
        password: testPassword
      })
    });
    
    assert(registerDupResponse.status === 400, 'Duplicate registration should return 400 Status');
    const registerDupData = await registerDupResponse.json();
    assert(registerDupData.success === false, 'Duplicate registration success field should be false');

    // ----------------------------------------------------
    // Test 4: Access Protected Route with valid Token
    // ----------------------------------------------------
    console.log('\n--- Test 4: Access Protected Route with Token ---');
    const meResponseWithToken = await fetch(`${BASE_URL}/auth/me`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    assert(meResponseWithToken.status === 200, 'Authorized request should return 200 Status');
    const meWithTokenData = await meResponseWithToken.json();
    assert(meWithTokenData.success === true, 'Profile fetch success field should be true');
    assert(meWithTokenData.user.email === testEmail, 'Fetched profile email matches');

    // ----------------------------------------------------
    // Test 5: Login with Incorrect Credentials
    // ----------------------------------------------------
    console.log('\n--- Test 5: Login with Incorrect Password ---');
    const loginWrongResponse = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        password: 'wrong_password'
      })
    });

    assert(loginWrongResponse.status === 400, 'Invalid credentials should return 400 Status');
    const loginWrongData = await loginWrongResponse.json();
    assert(loginWrongData.success === false, 'Login with wrong credentials success should be false');

    // ----------------------------------------------------
    // Test 6: Login with Valid Credentials
    // ----------------------------------------------------
    console.log('\n--- Test 6: Login with Valid Credentials ---');
    const loginResponse = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        password: testPassword
      })
    });

    assert(loginResponse.status === 200, 'Successful login should return 200 Status');
    const loginData = await loginResponse.json();
    assert(loginData.success === true, 'Login success field should be true');
    assert(!!loginData.token, 'Login response should contain a JWT token');
    assert(loginData.user.email === testEmail, 'Login response user email matches');

    // ----------------------------------------------------
    // Test 7: Access Protected Prompt history Endpoint
    // ----------------------------------------------------
    console.log('\n--- Test 7: Access Protected Prompt History endpoint ---');
    const historyResponse = await fetch(`${BASE_URL}/prompts/history`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    assert(historyResponse.status === 200, 'Accessing history should return 200 Status');
    const historyData = await historyResponse.json();
    assert(historyData.success === true, 'History fetch success field should be true');
    assert(Array.isArray(historyData.data), 'History data should be an array');

    console.log('\n====================================================');
    console.log(`TEST RUN COMPLETED. Passed: ${passedCount}, Failed: ${failedCount}`);
    console.log('====================================================');
    
    if (failedCount > 0) {
      process.exit(1);
    } else {
      process.exit(0);
    }
  } catch (error) {
    console.error('Testing encountered an error:', error);
    process.exit(1);
  }
}

runTests();
