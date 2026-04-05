fetch('http://localhost:5000/register/register', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({username: 'test3', email: 'test3@a.com', password: '123'})
}).then(async r => {
  console.log(r.status);
  console.log(await r.text());
}).catch(console.error);
