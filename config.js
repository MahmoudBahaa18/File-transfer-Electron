// Configuration settings for P2P File Transfer App
module.exports = {
  // Signaling server configuration
  signaling: {
    url: 'http://localhost:3000',
    reconnectionAttempts: 5,
    reconnectionDelay: 2000
  },

  // WebRTC configuration
  webrtc: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' }
    ],
    config: {
      iceTransportPolicy: 'all'
    }
  },

  // File transfer settings
  transfer: {
    chunkSize: 64 * 1024, // 64KB chunks
    maxConcurrentTransfers: 3,
    timeout: 30000 // 30 seconds
  },

  // UI settings
  ui: {
    animationDuration: 300,
    notificationDuration: 5000,
    maxHistoryItems: 50
  }
};
