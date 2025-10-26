const userId = 'cmh86tzf40000pm37yo0rturp';
const planId = 'cltest123'; // You'll need to get actual plan ID

fetch('https://editur-ai-production.up.railway.app/api/stripe/test-webhook', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    userId: userId,
    planId: planId
  })
}).then(r => r.json()).then(console.log).catch(console.error);
