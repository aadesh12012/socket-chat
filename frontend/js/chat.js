// ── State ──
let currentRoom   = null; // { _id, name }
let pollTimer     = null;
const joinedRooms = new Set();

// ────────────────────────────────────────
//  REST: Load rooms from GET /rooms/rooms
// ────────────────────────────────────────
async function loadRooms() {
  try {
    const res = await fetch(`${API}/rooms/rooms`, {
      credentials: 'include',
    });
    if (!res.ok) return;
    const rooms = await res.json();
    renderRoomsList(rooms);
  } catch (err) {
    console.error('Failed to load rooms:', err);
  }
}

// ── Create room: POST /rooms/rooms → { name } ──
async function createRoom() {
  const input = document.getElementById('create-room-input');
  const name  = input.value.trim();
  if (!name) return;

  try {
    const res = await fetch(`${API}/rooms/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ name }),
    });

    const room = await res.json();

    if (!res.ok) {
      alert(room.message || 'Failed to create room');
      return;
    }

    input.value = '';
    await loadRooms();
    switchRoom(room);
  } catch (err) {
    console.error('Create room error:', err);
  }
}

// ── Join room by ID: POST /rooms/rooms/:id/join ──
async function joinById() {
  const input  = document.getElementById('join-id-input');
  const roomId = input.value.trim();
  if (!roomId) return;

  try {
    const res = await fetch(`${API}/rooms/rooms/${roomId}/join`, {
      method: 'POST',
      credentials: 'include',
    });

    const room = await res.json();

    if (!res.ok) {
      alert(room.message || 'Room not found');
      return;
    }

    input.value = '';
    await loadRooms();
    switchRoom(room);
  } catch (err) {
    console.error('Join room error:', err);
  }
}

// ────────────────────────────────────────
//  ROOM UI
// ────────────────────────────────────────
function renderRoomsList(rooms) {
  const ul = document.getElementById('rooms-list');

  if (!rooms.length) {
    ul.innerHTML = '<li class="no-rooms">No rooms yet</li>';
    return;
  }

  ul.innerHTML = '';
  rooms.forEach(room => {
    const li = document.createElement('li');
    li.className = 'room-item' + (currentRoom?._id === room._id ? ' active' : '');
    li.dataset.id = room._id;
    li.innerHTML = `
      <div class="room-item-name">
        <span class="room-hash-sm">#</span>
        <span>${room.name}</span>
      </div>
    `;
    li.onclick = () => switchRoom(room);
    ul.appendChild(li);
  });
}

function switchRoom(room) {
  currentRoom = room;

  // Highlight active
  document.querySelectorAll('.room-item').forEach(li => {
    li.classList.toggle('active', li.dataset.id === room._id);
  });

  // Show chat view
  document.getElementById('empty-state').classList.add('hidden');
  document.getElementById('chat-view').classList.remove('hidden');
  document.getElementById('room-title').textContent   = room.name;
  document.getElementById('room-members').textContent = `${room.members?.length ?? 0} members`;
  document.getElementById('messages').innerHTML       = '';
  document.getElementById('typing-bar').textContent   = '';
  document.getElementById('users-list').innerHTML     = '';

  // Clear existing polling
  if (pollTimer) clearInterval(pollTimer);

  // Fetch immediately and start polling
  fetchMessages(room._id);
  pollTimer = setInterval(() => {
    if (currentRoom && currentRoom._id === room._id) {
      fetchMessages(room._id);
    }
  }, 3000);
}

// ── Fetch message history: GET /api/messages/:roomId ──
async function fetchMessages(roomId) {
  try {
    const res = await fetch(`${API}/api/messages/${roomId}`, {
      credentials: 'include',
    });
    if (!res.ok) return;
    const messages = await res.json();
    const container = document.getElementById('messages');
    
    // Optional: Only update if the message count changed, to avoid scroll jumping, 
    // but for simplicity we will just rewrite it to allow new messages.
    container.innerHTML = '';
    messages.forEach(renderMessage);
    
    // scrollBottom(); 
    // Usually you don't want to force scroll to bottom violently on every poll if they are reading up,
    // but we'll do it if it's currently at the bottom.
    // For this simple version, let's keep scrollBottom.
    scrollBottom();
  } catch (err) {
    console.error('Fetch messages error:', err);
  }
}

// ────────────────────────────────────────
//  SEND MESSAGE (POST)
// ────────────────────────────────────────

// Send message
async function sendMessage() {
  const input   = document.getElementById('message-input');
  const content = input.value.trim();
  if (!content || !currentRoom) return;

  try {
    const res = await fetch(`${API}/api/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ roomId: currentRoom._id, content }),
    });

    if (!res.ok) {
      console.error('Message error');
      return;
    }
    
    // Fetch immediately to show logic
    await fetchMessages(currentRoom._id);
  } catch (e) {
    console.error('Failed to send', e);
  }

  input.value = '';
}

// Typing event + Enter to send
function handleTyping(event) {
  if (event.key === 'Enter') {
    sendMessage();
    return;
  }
}

// Leave room
function leaveRoom() {
  if (!currentRoom) return;

  if (pollTimer) {
     clearInterval(pollTimer);
     pollTimer = null;
  }

  // Reset UI
  currentRoom = null;
  document.getElementById('chat-view').classList.add('hidden');
  document.getElementById('empty-state').classList.remove('hidden');
  document.getElementById('users-list').innerHTML = '<li class="no-members">Join a room</li>';

  // Deselect room in sidebar
  document.querySelectorAll('.room-item').forEach(li => li.classList.remove('active'));
}

// ────────────────────────────────────────
//  RENDER HELPERS
// ────────────────────────────────────────

function renderMessage(data) {
  const container = document.getElementById('messages');

  // Determine if message is mine
  const senderId   = data.sender?._id || data.sender;
  const senderName = data.sender?.username || data.sender || 'Unknown';
  const isMe       = currentUser?._id
    ? senderId === currentUser._id
    : senderName === currentUser?.username;

  const time = data.createdAt
    ? new Date(data.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '';

  const div = document.createElement('div');
  div.className = `msg ${isMe ? 'mine' : 'theirs'}`;
  div.innerHTML = `
    <div class="msg-meta">${isMe ? 'You' : senderName}${time ? ' · ' + time : ''}</div>
    <div class="msg-bubble">${escapeHtml(data.content)}</div>
  `;

  container.appendChild(div);
}

function appendSystem(text) {
  const container = document.getElementById('messages');
  const div = document.createElement('div');
  div.className = 'msg system';
  div.innerHTML = `<div class="msg-bubble">${text}</div>`;
  container.appendChild(div);
  scrollBottom();
}

function renderUsers(users) {
  const ul = document.getElementById('users-list');
  ul.innerHTML = '';

  const entries = typeof users === 'object' && !Array.isArray(users)
    ? Object.values(users)
    : users;

  if (!entries.length) {
    ul.innerHTML = '<li class="no-members">No members</li>';
    return;
  }

  entries.forEach(username => {
    const li = document.createElement('li');
    li.innerHTML = `
      <div class="u-avatar">${username.charAt(0)}</div>
      <span>${username}</span>
    `;
    ul.appendChild(li);
  });
}

function updateMemberCount(users) {
  const count = typeof users === 'object' && !Array.isArray(users)
    ? Object.keys(users).length
    : users.length;
  document.getElementById('room-members').textContent = `${count} members`;
}

function scrollBottom() {
  const c = document.getElementById('messages');
  c.scrollTop = c.scrollHeight;
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}