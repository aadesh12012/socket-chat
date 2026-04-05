fetch('http://localhost:5000/register/register', {
  method: 'OPTIONS',
  headers: {
    'Origin': 'http://127.0.0.1:5000',
    'Access-Control-Request-Method': 'POST'
  }
}).then(r => {
  console.log(r.status);
  console.log(r.headers.get('Access-Control-Allow-Origin'));
  console.log(r.headers.get('Access-Control-Allow-Credentials'));
}).catch(console.error);
