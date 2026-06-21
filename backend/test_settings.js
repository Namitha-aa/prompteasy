// Verify Target Model and Temperature optimizations
const BASE_URL = 'http://localhost:5000/api';

const testEmail = `settings.user.${Math.floor(Math.random() * 100000)}@example.com`;
const testName = 'Settings Verification User';
const testPassword = 'Password123!';

async function verifySettings() {
  console.log('====================================================');
  console.log('    VERIFYING TARGET MODEL & TEMP SETTINGS API      ');
  console.log('====================================================');

  try {
    // 1. Register User
    console.log('Registering test user...');
    const regRes = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: testName, email: testEmail, password: testPassword })
    });
    const regData = await regRes.json();
    const token = regData.token;

    // 2. Request Optimization with Claude settings
    console.log('Submitting prompt optimized for Claude (temp 0.8)...');
    const optRes = await fetch(`${BASE_URL}/prompts/optimize`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        originalPrompt: 'Please write a python script to parse logs. It must be efficient and output JSON.',
        targetModel: 'Claude',
        temperature: 0.8
      })
    });
    const optData = await optRes.json();
    
    // Validate response payload
    const savedItem = optData.data;
    console.log(`Saved Item ID: ${savedItem._id}`);
    console.log(`Saved targetModel: ${savedItem.targetModel}`);
    console.log(`Saved temperature: ${savedItem.temperature}`);

    const modelMatch = savedItem.targetModel === 'Claude';
    const tempMatch = Math.abs(savedItem.temperature - 0.8) < 0.01;
    const notesMatch = savedItem.simplifiedPrompt.includes('Claude') || savedItem.simplifiedPrompt.includes('XML');

    console.log('\n--- Assertions ---');
    console.log(modelMatch ? '[PASS] targetModel saved as "Claude"' : '[FAIL] targetModel mismatch');
    console.log(tempMatch ? '[PASS] temperature saved as 0.8' : '[FAIL] temperature mismatch');
    console.log(notesMatch ? '[PASS] Heuristic output contains Claude-specific customization notes' : '[FAIL] Output does not contain Claude-specific notes');

    // 3. Fetch History and check fields
    console.log('\nFetching history list...');
    const histRes = await fetch(`${BASE_URL}/prompts/history`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const histData = await histRes.json();
    const historyItem = histData.data[0];

    const historyModelMatch = historyItem.targetModel === 'Claude';
    const historyTempMatch = Math.abs(historyItem.temperature - 0.8) < 0.01;

    console.log(historyModelMatch ? '[PASS] History item retains targetModel "Claude"' : '[FAIL] History targetModel mismatch');
    console.log(historyTempMatch ? '[PASS] History item retains temperature 0.8' : '[FAIL] History temperature mismatch');

    if (modelMatch && tempMatch && notesMatch && historyModelMatch && historyTempMatch) {
      console.log('\n====================================================');
      console.log('ALL SETTINGS VERIFICATION TESTS PASSED SUCCESSFULY');
      console.log('====================================================');
      process.exit(0);
    } else {
      console.error('\nVerification failed.');
      process.exit(1);
    }
  } catch (err) {
    console.error('Error during verification:', err);
    process.exit(1);
  }
}

verifySettings();
