// Initialize connection but don't join yet
const socket = io({ autoConnect: false });

// DOM Elements
const loginScreen = document.getElementById('login-screen');
const appContainer = document.getElementById('app-container');
const usernameInput = document.getElementById('username-input');
const joinBtn = document.getElementById('join-btn');
const myNameDisplay = document.getElementById('my-name');
const myAvatar = document.querySelector('.my-avatar');
const usersList = document.getElementById('users-list');
const messagesContainer = document.getElementById('messages-container');
const chatForm = document.getElementById('chat-form');
const messageInput = document.getElementById('message-input');
const typingIndicator = document.getElementById('typing-indicator');
const leaveBtn = document.getElementById('leave-btn');

let currentUsername = '';
let typingTimeout = null;

// Helper: Generate a color from string (for consistent avatars)
const stringToColor = (str) => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    const hue = Math.abs(hash % 360);
    return `hsl(${hue}, 70%, 60%)`;
};

// Login Logic
const joinChat = () => {
    const name = usernameInput.value.trim();
    if (name.length > 0) {
        currentUsername = name;

        // Update UI
        myNameDisplay.textContent = name;
        myAvatar.textContent = name.charAt(0).toUpperCase();
        myAvatar.style.background = stringToColor(name);

        // Connect and emit join event
        socket.connect();
        socket.emit('join', currentUsername);

        // Hide login, show app
        loginScreen.classList.remove('active');
        appContainer.classList.remove('hidden');

        // Focus chat input
        setTimeout(() => messageInput.focus(), 100);
    }
};

joinBtn.addEventListener('click', joinChat);
usernameInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') joinChat();
});

// Leave Chat
leaveBtn.addEventListener('click', () => {
    socket.disconnect();
    appContainer.classList.add('hidden');
    loginScreen.classList.add('active');
    usernameInput.value = '';
    usernameInput.focus();
    messagesContainer.innerHTML = '<div class="system-message date-divider"><span>Welcome to Nexus Chat! Start typing below.</span></div>';
});

// Send Message Logic
chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = messageInput.value.trim();

    if (text) {
        const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        // Send to server
        socket.emit('chat_message', { text: text });

        // Render locally (for immediate feedback)
        appendMessage({ username: currentUsername, text: text, timestamp: time }, 'sent');

        // Clear input
        messageInput.value = '';
        socket.emit('stop_typing');
    }
});

// Append Message to UI
const appendMessage = (msg, type) => {
    const msgDiv = document.createElement('div');
    msgDiv.classList.add('message', type);

    let senderHtml = '';
    // Only show sender name for received messages
    if (type === 'received') {
        const color = stringToColor(msg.username);
        senderHtml = `<span class="msg-sender" style="color: ${color}">${msg.username}</span>`;
    }

    msgDiv.innerHTML = `
        ${senderHtml}
        <span class="msg-text">${msg.text}</span>
        <span class="msg-meta">${msg.timestamp}</span>
    `;

    messagesContainer.appendChild(msgDiv);
    // Auto scroll to bottom
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
};

// System messages (Join/Leave)
const appendSystemMessage = (text) => {
    const msgDiv = document.createElement('div');
    msgDiv.classList.add('system-message');
    msgDiv.innerHTML = `<span>${text}</span>`;
    messagesContainer.appendChild(msgDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
};

// Typing indicator functionality
messageInput.addEventListener('input', () => {
    socket.emit('typing');
    clearTimeout(typingTimeout);
    typingTimeout = setTimeout(() => {
        // Technically backend doesn't handle stop_typing but we can clear frontend based on timeout
        typingIndicator.textContent = '';
    }, 1500);
});

// --- Socket Events ---

// Receive chat message
socket.on('chat_message', (msg) => {
    appendMessage(msg, 'received');
});

// Receive updated user list
socket.on('update_users', (users) => {
    usersList.innerHTML = '';

    // Filter out self
    const otherUsers = users.filter(u => u !== currentUsername);

    if (otherUsers.length === 0) {
        usersList.innerHTML = '<li style="padding: 16px; color: #667781; font-size: 0.9rem; text-align: center;">You are the only one here.</li>';
        return;
    }

    otherUsers.forEach(user => {
        const li = document.createElement('li');
        li.classList.add('user-item');

        const initial = user.charAt(0).toUpperCase();
        const color = stringToColor(user);

        li.innerHTML = `
            <div class="user-avatar" style="background: ${color}">${initial}</div>
            <div class="user-info">
                <div class="user-name">${user}</div>
                <div class="user-status">Online</div>
            </div>
        `;
        usersList.appendChild(li);
    });
});

// User Joined Notification
socket.on('user_joined', (data) => {
    appendSystemMessage(`${data.username} joined the chat`);
});

// User Left Notification
socket.on('user_left', (data) => {
    appendSystemMessage(`${data.username} left the chat`);
});

// Typing indicator
socket.on('user_typing', (username) => {
    if (username) {
        typingIndicator.textContent = `${username} is typing...`;
        clearTimeout(typingTimeout);
        typingTimeout = setTimeout(() => {
            typingIndicator.textContent = '';
        }, 1500);
    }
});
