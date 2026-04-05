// ── State ──
let currentUser = null; // { _id, username, email }

const API = 'http://localhost:5000';

// ── Toggle forms ──
function showRegister() {
  document.getElementById('login-card').classList.add('hidden');
  document.getElementById('register-card').classList.remove('hidden');
  document.getElementById('login-error').textContent = '';
}

function showLogin() {
  document.getElementById('register-card').classList.add('hidden');
  document.getElementById('login-card').classList.remove('hidden');
  document.getElementById('reg-error').textContent = '';
}

// ── Register ──
// POST /register/register  → { username, email, password }
// Response: { message: 'user created successfully' }
async function register() {
  const username = document.getElementById('reg-username').value.trim();
  const email    = document.getElementById('reg-email').value.trim();
  const password = document.getElementById('reg-password').value;
  const errEl    = document.getElementById('reg-error');

  if (!username || !email || !password) {
    errEl.textContent = 'All fields are required';
    return;
  }

  try {
    const res = await fetch(`${API}/register/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ username, email, password }),
    });

    const data = await res.json();

    if (!res.ok) {
      errEl.textContent = data.message || 'Registration failed';
      return;
    }

    // After register, auto-login to get user info
    await loginWithCredentials(email, password);

  } catch (err) {
    errEl.textContent = 'Cannot reach server';
  }
}

// ── Login ──
// POST /login/login  → { email, password }
// Response: { message: 'user logged in successfully' }
async function login() {
  const email    = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const errEl    = document.getElementById('login-error');

  if (!email || !password) {
    errEl.textContent = 'Email and password are required';
    return;
  }

  await loginWithCredentials(email, password, errEl);
}

async function loginWithCredentials(email, password, errEl = null) {
  try {
    const res = await fetch(`${API}/login/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ email, password }),
    });

    const data = await res.json();

    if (!res.ok) {
      if (errEl) errEl.textContent = data.message || 'Login failed';
      else document.getElementById('reg-error').textContent = data.message || 'Login failed';
      return;
    }

    // Backend doesn't return user object — store from input
    // We'll fetch rooms to confirm auth works
    // Store minimal user info from what we know
    currentUser = data.user;

    enterChat();

  } catch (err) {
    if (errEl) errEl.textContent = 'Cannot reach server';
  }
}

// ── Enter chat UI ──
function enterChat() {
  document.getElementById('auth-screen').classList.add('hidden');
  document.getElementById('chat-screen').classList.remove('hidden');
  document.getElementById('display-username').textContent = currentUser.username;
  document.getElementById('user-avatar').textContent = currentUser.username.charAt(0).toUpperCase();
  loadRooms();
}

// ── Logout ──
function logout() {
  currentUser = null;
  document.getElementById('chat-screen').classList.add('hidden');
  document.getElementById('auth-screen').classList.remove('hidden');
  document.getElementById('login-email').value    = '';
  document.getElementById('login-password').value = '';
  document.getElementById('login-error').textContent = '';
  document.getElementById('rooms-list').innerHTML = '<li class="no-rooms">No rooms yet</li>';
  document.getElementById('users-list').innerHTML = '<li class="no-members">Join a room</li>';
  currentRoom = null;
}