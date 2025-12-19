// Signaling Server for WebRTC P2P connections
const http = require('http');
const socketIO = require('socket.io');

const PORT = 3000;
const server = http.createServer();
const io = socketIO(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// Store connected peers
const peers = new Map();

io.on('connection', (socket) => {
  console.log(`✓ Peer connected: ${socket.id}`);

  // Register peer with a friendly name
  socket.on('register', (peerInfo) => {
    peers.set(socket.id, {
      id: socket.id,
      name: peerInfo.name || `User-${socket.id.substring(0, 4)}`,
      connectedAt: new Date()
    });

    // Send current peer their ID
    socket.emit('registered', {
      id: socket.id,
      name: peers.get(socket.id).name
    });

    // Broadcast updated peer list to all clients
    broadcastPeerList();
    console.log(`  Registered as: ${peers.get(socket.id).name}`);
  });

  // Relay WebRTC signaling messages
  socket.on('signal', (data) => {
    const { targetPeerId, signal, senderId } = data;
    console.log(`→ Relaying signal from ${senderId} to ${targetPeerId}`);
    
    io.to(targetPeerId).emit('signal', {
      senderId: senderId,
      signal: signal
    });
  });

  // Handle peer disconnect
  socket.on('disconnect', () => {
    const peerName = peers.get(socket.id)?.name || socket.id;
    console.log(`✗ Peer disconnected: ${peerName}`);
    
    peers.delete(socket.id);
    broadcastPeerList();
  });

  // Send peer list request
  socket.on('get-peers', () => {
    socket.emit('peer-list', Array.from(peers.values()));
  });
});

// Broadcast current peer list to all connected clients
function broadcastPeerList() {
  const peerList = Array.from(peers.values());
  io.emit('peer-list', peerList);
  console.log(`  Broadcasting peer list (${peerList.length} peers online)`);
}

server.listen(PORT, () => {
  console.log('=================================');
  console.log('  P2P File Transfer - Signaling Server');
  console.log('=================================');
  console.log(`  Running on port ${PORT}`);
  console.log(`  Waiting for connections...`);
  console.log('=================================\n');
});
