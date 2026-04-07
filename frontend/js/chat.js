// ── State ──
let currentRoom = null; // { _id, name, createdBy, hasPassword, ... }
let pollTimer   = null;
let pendingJoinRoom = null; // room object waiting for password in modal

// ────────────────────────────────────────
//  TOAST
// ────────────────────────────────────────
function showToast(message, type = 'default') {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = `toast ${type} show`;
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    toast.classList.remove('show');
  }, 3000);
}

// ────────────────────────────────────────
//  COPY ROOM ID
// ────────────────────────────────────────
function copyRoomId() {
  if (!currentRoom) return;
  navigator.clipboard.writeText(currentRoom._id).then(() => {
    showToast('Room ID copied to clipboard!', 'success');
  }).catch(() => {
    // Fallback
    const el = document.createElement('textarea');
    el.value = currentRoom._id;
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
    showToast('Room ID copied!', 'success');
  });
}

// ────────────────────────────────────────
//  TOGGLE CREATE FORM
// ────────────────────────────────────────
function toggleCreateForm() {
  const form = document.getElementById('create-room-form');
  form.classList.toggle('hidden');
  if (!form.classList.contains('hidden')) {
    document.getElementById('create-room-input').focus();
  }
}

// ────────────────────────────────────────
//  REST: Load rooms
// ────────────────────────────────────────
async function loadRooms() {
  try {
    const res = await fetch(`${API}/rooms/rooms`, { credentials: 'include' });
    if (!res.ok) return;
    const rooms = await res.json();
    renderRoomsList(rooms);
  } catch (err) {
    console.error('Failed to load rooms:', err);
  }
}

// ────────────────────────────────────────
//  CREATE ROOM
// ────────────────────────────────────────
async function createRoom() {
  const nameInput = document.getElementById('create-room-input');
  const passInput = document.getElementById('create-room-password');
  const name      = nameInput.value.trim();
  const password  = passInput.value.trim();

  if (!name) {
    showToast('Please enter a room name', 'error');
    nameInput.focus();
    return;
  }

  try {
    const res = await fetch(`${API}/rooms/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ name, password: password || undefined }),
    });

    const room = await res.json();
    if (!res.ok) {
      showToast(room.message || 'Failed to create room', 'error');
      return;
    }

    nameInput.value = '';
    passInput.value = '';
    // Collapse create form after creation
    document.getElementById('create-room-form').classList.add('hidden');

    showToast(`Room "${room.name}" created!`, 'success');
    await loadRooms();
    switchRoom(room);
  } catch (err) {
    console.error('Create room error:', err);
    showToast('Could not reach server', 'error');
  }
}

// ────────────────────────────────────────
//  JOIN BY ID (from sidebar form)
// ────────────────────────────────────────
async function joinById() {
  const idInput   = document.getElementById('join-id-input');
  const passInput = document.getElementById('join-password-input');
  const roomId    = idInput.value.trim();
  const password  = passInput.value.trim();

  if (!roomId) {
    showToast('Paste a Room ID first', 'error');
    idInput.focus();
    return;
  }

  try {
    const res = await fetch(`${API}/rooms/rooms/${roomId}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ password: password || undefined }),
    });

    const room = await res.json();
    if (!res.ok) {
      showToast(room.message || 'Could not join room', 'error');
      return;
    }

    idInput.value   = '';
    passInput.value = '';
    showToast(`Joined "${room.name}"!`, 'success');
    await loadRooms();
    switchRoom(room);
  } catch (err) {
    console.error('Join room error:', err);
    showToast('Could not reach server', 'error');
  }
}

// ────────────────────────────────────────
//  JOIN FROM ROOM LIST (click on room item)
//  — if room has password, opens modal first
// ────────────────────────────────────────
async function clickJoinRoom(room) {
  // Already in this room
  if (currentRoom && currentRoom._id === room._id) return;

  if (room.hasPassword) {
    // Open password modal
    pendingJoinRoom = room;
    document.getElementById('modal-room-name').textContent = `"${room.name}" is password protected`;
    document.getElementById('modal-password').value = '';
    document.getElementById('modal-error').textContent = '';
    document.getElementById('password-modal').classList.remove('hidden');
    setTimeout(() => document.getElementById('modal-password').focus(), 100);
  } else {
    // Open room directly
    await doJoinRoom(room._id, null, room);
  }
}

async function confirmJoinWithPassword() {
  if (!pendingJoinRoom) return;
  const password = document.getElementById('modal-password').value.trim();
  if (!password) {
    document.getElementById('modal-error').textContent = 'Password is required';
    return;
  }
  await doJoinRoom(pendingJoinRoom._id, password, pendingJoinRoom);
}

async function doJoinRoom(roomId, password, roomData) {
  try {
    const res = await fetch(`${API}/rooms/rooms/${roomId}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ password: password || undefined }),
    });

    const room = await res.json();
    if (!res.ok) {
      // Show error in modal if modal is open
      const modalErr = document.getElementById('modal-error');
      if (modalErr) modalErr.textContent = room.message || 'Access denied';
      else showToast(room.message || 'Access denied', 'error');
      return;
    }

    closeModal();
    await loadRooms();
    switchRoom(room);
  } catch (err) {
    console.error('Join room error:', err);
    showToast('Could not reach server', 'error');
  }
}

function closeModal() {
  document.getElementById('password-modal').classList.add('hidden');
  pendingJoinRoom = null;
}

// ────────────────────────────────────────
//  DELETE ROOM (creator only)
// ────────────────────────────────────────
async function deleteRoom() {
  if (!currentRoom) return;

  const confirmed = confirm(`Delete room "${currentRoom.name}"?\nAll messages will be permanently removed.`);
  if (!confirmed) return;

  try {
    const res = await fetch(`${API}/rooms/rooms/${currentRoom._id}`, {
      method: 'DELETE',
      credentials: 'include',
    });

    const data = await res.json();
    if (!res.ok) {
      showToast(data.message || 'Could not delete room', 'error');
      return;
    }

    showToast(`Room deleted successfully`, 'success');
    leaveRoom();
    await loadRooms();
  } catch (err) {
    console.error('Delete room error:', err);
    showToast('Could not reach server', 'error');
  }
}

// ────────────────────────────────────────
//  ROOM UI
// ────────────────────────────────────────
function renderRoomsList(rooms) {
  const ul = document.getElementById('rooms-list');

  if (!rooms || !rooms.length) {
    ul.innerHTML = '<li class="no-rooms">No rooms yet. Create one above!</li>';
    return;
  }

  ul.innerHTML = '';
  rooms.forEach(room => {
    const li = document.createElement('li');
    li.className = 'room-item' + (currentRoom?._id === room._id ? ' active' : '');
    li.dataset.id = room._id;

    const isCreator = (
      (room.createdBy?._id || room.createdBy) === currentUser?._id
    );
    const isLocked  = room.hasPassword || false;

    li.innerHTML = `
      <div class="room-item-info">
        <span class="room-hash-sm">#</span>
        <span>${escapeHtml(room.name)}</span>
      </div>
      <div class="room-badges">
        ${isLocked  ? '<span class="lock-badge" title="Password protected">🔒</span>' : ''}
        ${isCreator ? '<span class="creator-badge">owner</span>' : ''}
      </div>
    `;

    li.onclick = () => clickJoinRoom(room);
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

  // Show/hide delete button (only for room creator)
  const creatorId = room.createdBy?._id || room.createdBy;
  const isCreator = creatorId && currentUser?._id && creatorId.toString() === currentUser._id.toString();
  const deleteBtn = document.getElementById('delete-room-btn');
  if (isCreator) {
    deleteBtn.classList.remove('hidden');
  } else {
    deleteBtn.classList.add('hidden');
  }

  // Clear polling
  if (pollTimer) clearInterval(pollTimer);

  fetchMessages(room._id);
  pollTimer = setInterval(() => {
    if (currentRoom && currentRoom._id === room._id) {
      fetchMessages(room._id);
    }
  }, 3000);
}

// ────────────────────────────────────────
//  FETCH MESSAGES
// ────────────────────────────────────────
async function fetchMessages(roomId) {
  try {
    const res = await fetch(`${API}/api/messages/${roomId}`, { credentials: 'include' });
    if (!res.ok) return;
    const messages = await res.json();
    const container = document.getElementById('messages');
    container.innerHTML = '';
    messages.forEach(renderMessage);
    scrollBottom();
  } catch (err) {
    console.error('Fetch messages error:', err);
  }
}

// ────────────────────────────────────────
//  SEND MESSAGE
// ────────────────────────────────────────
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
      showToast('Failed to send message', 'error');
      return;
    }

    await fetchMessages(currentRoom._id);
  } catch (e) {
    console.error('Failed to send', e);
    showToast('Could not reach server', 'error');
  }

  input.value = '';
}

function handleTyping(event) {
  if (event.key === 'Enter') {
    sendMessage();
  }
}

// ────────────────────────────────────────
//  LEAVE ROOM
// ────────────────────────────────────────
function leaveRoom() {
  if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
  currentRoom = null;
  document.getElementById('chat-view').classList.add('hidden');
  document.getElementById('empty-state').classList.remove('hidden');
  document.getElementById('users-list').innerHTML = '<li class="no-members">Join a room</li>';
  document.querySelectorAll('.room-item').forEach(li => li.classList.remove('active'));
}

// ────────────────────────────────────────
//  RENDER HELPERS
// ────────────────────────────────────────
function renderMessage(data) {
  const container  = document.getElementById('messages');
  const senderId   = data.sender?._id || data.sender;
  const senderName = data.sender?.username || 'Unknown';
  const isMe = currentUser?._id
    ? senderId === currentUser._id
    : senderName === currentUser?.username;

  const time = data.createdAt
    ? new Date(data.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '';

  const div = document.createElement('div');
  div.className = `msg ${isMe ? 'mine' : 'theirs'}`;
  div.innerHTML = `
    <div class="msg-meta">${isMe ? 'You' : escapeHtml(senderName)}${time ? ' · ' + time : ''}</div>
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
    ? Object.values(users) : users;

  if (!entries.length) {
    ul.innerHTML = '<li class="no-members">No members</li>';
    return;
  }
  entries.forEach(username => {
    const li = document.createElement('li');
    li.innerHTML = `
      <div class="u-avatar">${username.charAt(0)}</div>
      <span>${escapeHtml(username)}</span>
    `;
    ul.appendChild(li);
  });
}

function scrollBottom() {
  const c = document.getElementById('messages');
  c.scrollTop = c.scrollHeight;
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Close modal on overlay click
document.addEventListener('DOMContentLoaded', () => {
  const overlay = document.getElementById('password-modal');
  if (overlay) {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeModal();
    });
  }
});