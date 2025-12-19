// P2P File Transfer Application - Main Renderer Script
const CONFIG = {
  SIGNALING_URL: 'http://localhost:3000',
  CHUNK_SIZE: 64 * 1024, // 64KB
  ICE_SERVERS: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
};

// Application State
const state = {
  socket: null,
  myPeerId: null,
  myPeerName: null,
  peers: new Map(),
  connections: new Map(),
  selectedPeer: null,
  activeTransfers: new Map(),
  transferHistory: [],
  receivedChunks: new Map()
};

// DOM Elements
const elements = {
  statusIndicator: document.getElementById('statusIndicator'),
  statusText: document.getElementById('statusText'),
  myPeerName: document.getElementById('myPeerName'),
  peerCount: document.getElementById('peerCount'),
  peersList: document.getElementById('peersList'),
  dropZone: document.getElementById('dropZone'),
  selectFilesBtn: document.getElementById('selectFilesBtn'),
  selectedPeerInfo: document.getElementById('selectedPeerInfo'),
  transfersList: document.getElementById('transfersList'),
  transferCount: document.getElementById('transferCount'),
  historyList: document.getElementById('historyList'),
  clearHistoryBtn: document.getElementById('clearHistoryBtn'),
  peerSelectionModal: document.getElementById('peerSelectionModal'),
  peerSelectionList: document.getElementById('peerSelectionList'),
  cancelPeerSelection: document.getElementById('cancelPeerSelection'),
  notificationContainer: document.getElementById('notificationContainer')
};

// Initialize Application
async function init() {
  console.log('🚀 Initializing P2P File Transfer App...');
  
  // Get peer name from system
  state.myPeerName = await window.electronAPI.getPeerName();
  elements.myPeerName.textContent = state.myPeerName;
  
  // Setup event listeners
  setupEventListeners();
  
  // Connect to signaling server
  connectToSignalingServer();
}

// Connect to Signaling Server
function connectToSignalingServer() {
  console.log('📡 Connecting to signaling server...');
  updateConnectionStatus('connecting', 'Connecting...');
  
  state.socket = io(CONFIG.SIGNALING_URL, {
    reconnectionAttempts: 5,
    reconnectionDelay: 2000
  });
  
  state.socket.on('connect', () => {
    console.log('✅ Connected to signaling server');
    updateConnectionStatus('connected', 'Connected');
    
    // Register with server
    state.socket.emit('register', { name: state.myPeerName });
  });
  
  state.socket.on('registered', (data) => {
    state.myPeerId = data.id;
    console.log(`✓ Registered with ID: ${state.myPeerId}`);
  });
  
  state.socket.on('peer-list', (peers) => {
    updatePeerList(peers);
  });
  
  state.socket.on('signal', (data) => {
    handleSignal(data);
  });
  
  state.socket.on('disconnect', () => {
    console.log('❌ Disconnected from signaling server');
    updateConnectionStatus('disconnected', 'Disconnected');
  });
  
  state.socket.on('connect_error', (error) => {
    console.error('Connection error:', error);
    updateConnectionStatus('disconnected', 'Connection failed');
    showNotification('error', 'Connection Error', 'Failed to connect to server. Make sure the signaling server is running.');
  });
}

// Update Connection Status
function updateConnectionStatus(status, text) {
  elements.statusIndicator.className = `status-indicator ${status}`;
  elements.statusText.textContent = text;
}

// Update Peer List
function updatePeerList(peers) {
  // Filter out self
  const otherPeers = peers.filter(p => p.id !== state.myPeerId);
  
  elements.peerCount.textContent = `${otherPeers.length} online`;
  
  if (otherPeers.length === 0) {
    elements.peersList.innerHTML = `
      <div class="empty-state">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="9" cy="7" r="4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <p>No peers online</p>
        <small>Waiting for other devices...</small>
      </div>
    `;
    return;
  }
  
  elements.peersList.innerHTML = otherPeers.map(peer => {
    const isSelected = state.selectedPeer === peer.id;
    return `
      <div class="peer-item ${isSelected ? 'selected' : ''}" data-peer-id="${peer.id}">
        <div class="peer-avatar">${peer.name.substring(0, 2).toUpperCase()}</div>
        <div class="peer-details">
          <h3>${peer.name}</h3>
          <p>ID: ${peer.id.substring(0, 8)}...</p>
        </div>
      </div>
    `;
  }).join('');
  
  // Update state
  state.peers.clear();
  otherPeers.forEach(peer => state.peers.set(peer.id, peer));
  
  // Add click handlers
  document.querySelectorAll('.peer-item').forEach(item => {
    item.addEventListener('click', () => {
      const peerId = item.dataset.peerId;
      selectPeer(peerId);
    });
  });
}

// Select Peer
function selectPeer(peerId) {
  state.selectedPeer = peerId;
  const peer = state.peers.get(peerId);
  
  // Update UI
  document.querySelectorAll('.peer-item').forEach(item => {
    item.classList.toggle('selected', item.dataset.peerId === peerId);
  });
  
  elements.selectedPeerInfo.innerHTML = `
    <strong>Selected:</strong> ${peer.name}
  `;
  elements.selectedPeerInfo.classList.add('visible');
  
  console.log(`Selected peer: ${peer.name}`);
}

// Setup Event Listeners
function setupEventListeners() {
  // Drop zone events
  elements.dropZone.addEventListener('click', () => {
    if (state.peers.size === 0) {
      showNotification('error', 'No Peers Available', 'Wait for other devices to connect.');
      return;
    }
    selectFilesAndSend();
  });
  
  elements.dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    elements.dropZone.classList.add('drag-over');
  });
  
  elements.dropZone.addEventListener('dragleave', () => {
    elements.dropZone.classList.remove('drag-over');
  });
  
  elements.dropZone.addEventListener('drop', async (e) => {
    e.preventDefault();
    elements.dropZone.classList.remove('drag-over');
    
    if (state.peers.size === 0) {
      showNotification('error', 'No Peers Available', 'Wait for other devices to connect.');
      return;
    }
    
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      await handleFileSelection(files);
    }
  });
  
  // Select files button
  elements.selectFilesBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    selectFilesAndSend();
  });
  
  // Clear history
  elements.clearHistoryBtn.addEventListener('click', () => {
    state.transferHistory = [];
    updateHistoryUI();
    showNotification('info', 'History Cleared', 'Transfer history has been cleared.');
  });
  
  // Modal
  elements.cancelPeerSelection.addEventListener('click', () => {
    elements.peerSelectionModal.classList.remove('active');
  });
}

// Select Files and Send
async function selectFilesAndSend() {
  const files = await window.electronAPI.selectFiles();
  if (files && files.length > 0) {
    await handleFileSelection(files);
  }
}

// Handle File Selection
async function handleFileSelection(files) {
  // If no peer selected and multiple peers available, show selection modal
  if (!state.selectedPeer && state.peers.size > 1) {
    showPeerSelectionModal(files);
    return;
  }
  
  // If only one peer or peer already selected, send directly
  const targetPeerId = state.selectedPeer || Array.from(state.peers.keys())[0];
  await sendFiles(files, targetPeerId);
}

// Show Peer Selection Modal
function showPeerSelectionModal(files) {
  elements.peerSelectionList.innerHTML = Array.from(state.peers.values()).map(peer => `
    <div class="peer-item" data-peer-id="${peer.id}" onclick="sendToSelectedPeer('${peer.id}', ${JSON.stringify(files).replace(/"/g, '&quot;')})">
      <div class="peer-avatar">${peer.name.substring(0, 2).toUpperCase()}</div>
      <div class="peer-details">
        <h3>${peer.name}</h3>
        <p>Click to send ${files.length} file(s)</p>
      </div>
    </div>
  `).join('');
  
  elements.peerSelectionModal.classList.add('active');
  
  // Store files temporarily
  window.pendingFiles = files;
}

// Send to Selected Peer (called from modal)
window.sendToSelectedPeer = async function(peerId, filesData) {
  elements.peerSelectionModal.classList.remove('active');
  const files = window.pendingFiles || filesData;
  await sendFiles(files, peerId);
};

// Send Files
async function sendFiles(files, targetPeerId) {
  console.log(`📤 Sending ${files.length} file(s) to peer ${targetPeerId}`);
  
  // Get or create peer connection
  let peer = state.connections.get(targetPeerId);
  
  if (!peer) {
    // Create new peer connection (initiator)
    peer = createPeerConnection(targetPeerId, true);
    state.connections.set(targetPeerId, peer);
  }
  
  // Wait for connection to be established
  if (!peer.connected) {
    await new Promise((resolve) => {
      peer.once('connect', resolve);
      setTimeout(() => resolve(), 5000); // Timeout after 5s
    });
  }
  
  if (!peer.connected) {
    showNotification('error', 'Connection Failed', 'Could not establish connection with peer.');
    return;
  }
  
  // Send each file
  for (const file of files) {
    await sendFile(peer, file, targetPeerId);
  }
}

// Send Single File
async function sendFile(peer, file, targetPeerId) {
  const transferId = `send-${Date.now()}-${Math.random()}`;
  const totalChunks = Math.ceil(file.size / CONFIG.CHUNK_SIZE);
  
  console.log(`Sending file: ${file.name} (${formatFileSize(file.size)}, ${totalChunks} chunks)`);
  
  // Add to active transfers
  const transfer = {
    id: transferId,
    fileName: file.name,
    fileSize: file.size,
    totalChunks,
    sentChunks: 0,
    progress: 0,
    status: 'sending',
    startTime: Date.now(),
    peerId: targetPeerId,
    peerName: state.peers.get(targetPeerId)?.name || 'Unknown'
  };
  
  state.activeTransfers.set(transferId, transfer);
  updateTransfersUI();
  
  try {
    // Send file metadata
    peer.send(JSON.stringify({
      type: 'file-start',
      transferId,
      fileName: file.name,
      fileSize: file.size,
      totalChunks
    }));
    
    // Send file in chunks
    for (let i = 0; i < totalChunks; i++) {
      const start = i * CONFIG.CHUNK_SIZE;
      const end = Math.min(start + CONFIG.CHUNK_SIZE, file.size);
      
      // Read chunk from file
      const chunkData = await window.electronAPI.readFileChunk(file.path, start, end - 1);
      
      // Send chunk
      peer.send(JSON.stringify({
        type: 'file-chunk',
        transferId,
        chunkIndex: i,
        data: chunkData
      }));
      
      // Update progress
      transfer.sentChunks = i + 1;
      transfer.progress = Math.round((transfer.sentChunks / totalChunks) * 100);
      updateTransfersUI();
      
      // Small delay to avoid overwhelming the connection
      await new Promise(resolve => setTimeout(resolve, 1));
    }
    
    // Send completion signal
    peer.send(JSON.stringify({
      type: 'file-complete',
      transferId
    }));
    
    // Mark as completed
    transfer.status = 'completed';
    transfer.endTime = Date.now();
    updateTransfersUI();
    
    // Add to history
    addToHistory(transfer);
    
    // Remove from active transfers after delay
    setTimeout(() => {
      state.activeTransfers.delete(transferId);
      updateTransfersUI();
    }, 3000);
    
    showNotification('success', 'File Sent', `${file.name} sent successfully to ${transfer.peerName}`);
    
  } catch (error) {
    console.error('Error sending file:', error);
    transfer.status = 'failed';
    updateTransfersUI();
    showNotification('error', 'Transfer Failed', `Failed to send ${file.name}`);
  }
}

// Create Peer Connection
function createPeerConnection(peerId, initiator = false) {
  console.log(`Creating peer connection with ${peerId} (initiator: ${initiator})`);
  
  const peer = new SimplePeer({
    initiator,
    trickle: true,
    config: { iceServers: CONFIG.ICE_SERVERS }
  });
  
  peer.on('signal', (signal) => {
    console.log('Sending signal to peer', peerId);
    state.socket.emit('signal', {
      targetPeerId: peerId,
      senderId: state.myPeerId,
      signal
    });
  });
  
  peer.on('connect', () => {
    console.log(`✅ Connected to peer ${peerId}`);
  });
  
  peer.on('data', (data) => {
    handlePeerData(data, peerId);
  });
  
  peer.on('error', (error) => {
    console.error(`Peer connection error with ${peerId}:`, error);
  });
  
  peer.on('close', () => {
    console.log(`Connection closed with peer ${peerId}`);
    state.connections.delete(peerId);
  });
  
  return peer;
}

// Handle Signal from Server
function handleSignal(data) {
  const { senderId, signal } = data;
  
  let peer = state.connections.get(senderId);
  
  if (!peer) {
    // Create new peer connection (not initiator)
    peer = createPeerConnection(senderId, false);
    state.connections.set(senderId, peer);
  }
  
  peer.signal(signal);
}

// Handle Data from Peer
function handlePeerData(data, peerId) {
  try {
    const message = JSON.parse(data.toString());
    
    switch (message.type) {
      case 'file-start':
        handleFileStart(message, peerId);
        break;
      case 'file-chunk':
        handleFileChunk(message);
        break;
      case 'file-complete':
        handleFileComplete(message, peerId);
        break;
    }
  } catch (error) {
    console.error('Error handling peer data:', error);
  }
}

// Handle File Start
function handleFileStart(message, peerId) {
  const { transferId, fileName, fileSize, totalChunks } = message;
  
  console.log(`📥 Receiving file: ${fileName} (${formatFileSize(fileSize)})`);
  
  const transfer = {
    id: transferId,
    fileName,
    fileSize,
    totalChunks,
    receivedChunks: 0,
    progress: 0,
    status: 'receiving',
    startTime: Date.now(),
    peerId,
    peerName: state.peers.get(peerId)?.name || 'Unknown'
  };
  
  state.activeTransfers.set(transferId, transfer);
  state.receivedChunks.set(transferId, []);
  updateTransfersUI();
  
  showNotification('info', 'Receiving File', `Receiving ${fileName} from ${transfer.peerName}`);
}

// Handle File Chunk
function handleFileChunk(message) {
  const { transferId, chunkIndex, data } = message;
  const transfer = state.activeTransfers.get(transferId);
  
  if (!transfer) return;
  
  // Store chunk
  const chunks = state.receivedChunks.get(transferId);
  chunks[chunkIndex] = new Uint8Array(data);
  
  // Update progress
  transfer.receivedChunks = chunks.filter(c => c).length;
  transfer.progress = Math.round((transfer.receivedChunks / transfer.totalChunks) * 100);
  updateTransfersUI();
}

// Handle File Complete
async function handleFileComplete(message, peerId) {
  const { transferId } = message;
  const transfer = state.activeTransfers.get(transferId);
  
  if (!transfer) return;
  
  console.log(`✅ File received: ${transfer.fileName}`);
  
  // Reassemble file
  const chunks = state.receivedChunks.get(transferId);
  const fileData = new Uint8Array(transfer.fileSize);
  
  let offset = 0;
  for (const chunk of chunks) {
    if (chunk) {
      fileData.set(chunk, offset);
      offset += chunk.length;
    }
  }
  
  // Save file
  const result = await window.electronAPI.saveFile(transfer.fileName, Array.from(fileData));
  
  if (result.success) {
    transfer.status = 'completed';
    transfer.endTime = Date.now();
    showNotification('success', 'File Received', `${transfer.fileName} saved successfully`);
  } else if (!result.canceled) {
    transfer.status = 'failed';
    showNotification('error', 'Save Failed', `Failed to save ${transfer.fileName}`);
  }
  
  updateTransfersUI();
  addToHistory(transfer);
  
  // Cleanup
  state.receivedChunks.delete(transferId);
  setTimeout(() => {
    state.activeTransfers.delete(transferId);
    updateTransfersUI();
  }, 3000);
}

// Update Transfers UI
function updateTransfersUI() {
  const transfers = Array.from(state.activeTransfers.values());
  elements.transferCount.textContent = transfers.length.toString();
  
  if (transfers.length === 0) {
    elements.transfersList.innerHTML = `
      <div class="empty-state small">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <line x1="12" y1="1" x2="12" y2="23" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <p>No active transfers</p>
      </div>
    `;
    return;
  }
  
  elements.transfersList.innerHTML = transfers.map(transfer => {
    const speed = calculateTransferSpeed(transfer);
    const eta = calculateETA(transfer);
    
    return `
      <div class="transfer-item">
        <div class="transfer-header">
          <div class="transfer-info">
            <h4>${transfer.fileName}</h4>
            <p>${transfer.status === 'sending' ? 'To' : 'From'}: ${transfer.peerName}</p>
          </div>
          <span class="transfer-status ${transfer.status}">${transfer.status}</span>
        </div>
        <div class="progress-bar">
          <div class="progress-fill" style="width: ${transfer.progress}%"></div>
        </div>
        <div class="transfer-stats">
          <span>${transfer.progress}% • ${formatFileSize(transfer.fileSize)}</span>
          <span>${speed} ${eta ? '• ' + eta : ''}</span>
        </div>
      </div>
    `;
  }).join('');
}

// Update History UI
function updateHistoryUI() {
  if (state.transferHistory.length === 0) {
    elements.historyList.innerHTML = `
      <div class="empty-state small">
        <p>No transfer history</p>
      </div>
    `;
    return;
  }
  
  elements.historyList.innerHTML = state.transferHistory.slice(-20).reverse().map(transfer => {
    const duration = transfer.endTime - transfer.startTime;
    const timestamp = new Date(transfer.endTime).toLocaleTimeString();
    
    return `
      <div class="history-item">
        <div>
          <span class="file-name">${transfer.fileName}</span>
          <span class="file-size">(${formatFileSize(transfer.fileSize)})</span>
        </div>
        <span class="timestamp">${timestamp} • ${(duration / 1000).toFixed(1)}s</span>
      </div>
    `;
  }).join('');
}

// Add to History
function addToHistory(transfer) {
  state.transferHistory.push(transfer);
  updateHistoryUI();
}

// Show Notification
function showNotification(type, title, message) {
  const notification = document.createElement('div');
  notification.className = `notification ${type}`;
  notification.innerHTML = `
    <svg class="notification-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
      ${type === 'success' ? '<polyline points="20 6 9 17 4 12" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' : ''}
      ${type === 'error' ? '<circle cx="12" cy="12" r="10" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><line x1="12" y1="8" x2="12" y2="12" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><line x1="12" y1="16" x2="12.01" y2="16" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' : ''}
      ${type === 'info' ? '<circle cx="12" cy="12" r="10" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><line x1="12" y1="16" x2="12" y2="12" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><line x1="12" y1="8" x2="12.01" y2="8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' : ''}
    </svg>
    <div class="notification-content">
      <h4>${title}</h4>
      <p>${message}</p>
    </div>
  `;
  
  elements.notificationContainer.appendChild(notification);
  
  setTimeout(() => {
    notification.style.animation = 'slideIn 0.3s ease reverse';
    setTimeout(() => notification.remove(), 300);
  }, 5000);
}

// Utility Functions
function formatFileSize(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function calculateTransferSpeed(transfer) {
  if (!transfer.startTime) return '0 KB/s';
  const elapsed = (Date.now() - transfer.startTime) / 1000;
  const bytes = transfer.sentChunks || transfer.receivedChunks || 0;
  const bytesTransferred = bytes * CONFIG.CHUNK_SIZE;
  const speed = bytesTransferred / elapsed;
  return formatFileSize(speed) + '/s';
}

function calculateETA(transfer) {
  if (transfer.progress === 0 || !transfer.startTime) return null;
  const elapsed = (Date.now() - transfer.startTime) / 1000;
  const remaining = (elapsed / transfer.progress) * (100 - transfer.progress);
  
  if (remaining < 60) return `${Math.round(remaining)}s`;
  if (remaining < 3600) return `${Math.round(remaining / 60)}m`;
  return `${Math.round(remaining / 3600)}h`;
}

// Start Application
init();
