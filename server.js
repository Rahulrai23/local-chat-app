const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const os = require('os');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Serve static files from the 'public' directory
app.use(express.static(path.join(__dirname, 'public')));

// Store active users: { socketId: username }
const users = {};

io.on('connection', (socket) => {
    console.log(`User connected: ${socket.id}`);

    // Handle user joining
    socket.on('join', (username) => {
        users[socket.id] = username;
        // Broadcast to others that a user joined
        socket.broadcast.emit('user_joined', { username, id: socket.id });
        // Send the updated user list to everyone
        io.emit('update_users', Object.values(users));
        console.log(`${username} joined.`);
    });

    // Handle incoming messages
    socket.on('chat_message', (msg) => {
        const username = users[socket.id];
        // Broadcast message to everyone, including sender (or io.emit to simply bounce it, but we let client append it locally for speed, so we broadcast to others)
        socket.broadcast.emit('chat_message', { 
            username: username, 
            text: msg.text, 
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
        });
    });

    // Handle user typing
    socket.on('typing', () => {
        socket.broadcast.emit('user_typing', users[socket.id]);
    });

    // Handle disconnection
    socket.on('disconnect', () => {
        const username = users[socket.id];
        if (username) {
            console.log(`User disconnected: ${username}`);
            // Broadcast user left
            io.emit('user_left', { username, id: socket.id });
            delete users[socket.id];
            // Update user list
            io.emit('update_users', Object.values(users));
        }
    });
});

// Helper string to find local IP
function getLocalIP() {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name]) {
            if (iface.family === 'IPv4' && !iface.internal) {
                return iface.address;
            }
        }
    }
    return 'localhost';
}

const PORT = process.env.PORT || 3000;
const IP = getLocalIP();

server.listen(PORT, '0.0.0.0', () => {
    console.log(`\n========================================`);
    console.log(`Chat server is running!`);
    console.log(`Access locally at:  http://localhost:${PORT}`);
    console.log(`Access on network:  http://${IP}:${PORT}`);
    console.log(`========================================\n`);
});
