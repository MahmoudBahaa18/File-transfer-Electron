# P2P File Transfer Desktop Application

A beautiful, modern desktop application for transferring files directly between devices using peer-to-peer WebRTC connections.

![P2P File Transfer](screenshot.png)

## ✨ Features

- 🚀 **True P2P Transfer**: Direct device-to-device file transfer with no intermediary server
- 🎨 **Modern UI**: Glassmorphic dark mode design with smooth animations
- 📡 **Auto Discovery**: Automatically discover peers on the same network
- 📊 **Progress Tracking**: Real-time transfer progress with speed and ETA
- 🔒 **Secure**: WebRTC encrypted connections
- 💻 **Cross-Platform**: Works on Windows, macOS, and Linux
- 🎯 **Drag & Drop**: Easy file selection via drag and drop
- 📝 **Transfer History**: Keep track of all your file transfers

## 🛠️ Technology Stack

- **Electron** - Desktop application framework
- **WebRTC** - Peer-to-peer communication
- **simple-peer** - WebRTC wrapper library
- **Socket.IO** - Signaling server communication

## 📋 Prerequisites

- Node.js (v16 or higher)
- npm or yarn

## 🚀 Installation

1. **Clone or navigate to the project directory**:

   ```bash
   cd d:/Network\ Programming/p2p-file-transfer
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

## 🎮 Usage

### Option 1: Run Everything Together (Recommended)

Start both the signaling server and the application:

```bash
npm run dev
```

### Option 2: Run Separately

**Terminal 1 - Start the signaling server**:

```bash
npm run server
```

**Terminal 2 - Start the application**:

```bash
npm start
```

### Testing with Multiple Instances

To test file transfers, you'll need at least 2 instances running:

1. Open a terminal and run: `npm run dev`
2. Open another terminal and run: `npm start` (to open a second instance)
3. Both instances should appear in each other's peer list
4. Select a peer and drag & drop files to transfer!

## 📖 How It Works

### Architecture

```
┌─────────────────┐         ┌──────────────────┐         ┌─────────────────┐
│   Device A      │         │ Signaling Server │         │    Device B     │
│  (Electron App) │◄────────┤   (Socket.IO)    ├────────►│  (Electron App) │
└────────┬────────┘         └──────────────────┘         └────────┬────────┘
         │                                                         │
         │                  WebRTC Connection                      │
         │◄───────────────(Direct P2P Transfer)──────────────────►│
         │                                                         │
         └─────────────────────────────────────────────────────────┘
```

1. **Signaling**: The Socket.IO server helps peers discover each other and exchange connection information
2. **WebRTC Handshake**: Peers use STUN servers to establish a direct connection
3. **File Transfer**: Files are sent directly between peers in 64KB chunks
4. **No Server Relay**: The actual file data never touches the signaling server

### File Transfer Process

1. User selects files (drag & drop or file picker)
2. File is divided into 64KB chunks
3. Each chunk is sent over the WebRTC data channel
4. Receiver reassembles chunks into the original file
5. User chooses where to save the file

## ⚙️ Configuration

Edit `config.js` to customize settings:

- **Signaling server URL**: Change if hosting remotely
- **STUN servers**: Add custom STUN/TURN servers
- **Chunk size**: Adjust transfer chunk size
- **UI settings**: Modify animation timings

## 🌐 Network Requirements

### Local Network (LAN)

Works out of the box! Peers on the same network can connect directly.

### Internet (WAN)

For transfers over the internet (different networks):

- You'll need to host the signaling server on a public server
- May require TURN servers for NAT traversal
- Update `config.js` with your public server URL

## 🐛 Troubleshooting

**Peers not showing up?**

- Make sure both devices are running the application
- Check that the signaling server is running
- Verify both devices can reach the signaling server

**Connection failed?**

- Check your firewall settings
- Ensure WebRTC isn't blocked by your network
- Try adding TURN servers to the configuration

**Transfer very slow?**

- Check your network speed
- Adjust chunk size in config.js
- Close other applications using bandwidth

## 🔒 Security

- All WebRTC connections are encrypted by default (DTLS-SRTP)
- Signaling server doesn't see file contents
- Files transfer directly between peers

## 🎨 UI Customization

The application uses a modern glassmorphic design with CSS variables. Customize the look in `renderer/styles.css`:

- Color gradients
- Glass effect intensity
- Animation speeds
- Border radius

## 📦 Building for Distribution

To create distributable packages:

```bash
npm install electron-builder --save-dev
npm run build
```

This will create installers for your current platform.

## 🤝 Contributing

Feel free to submit issues and enhancement requests!

## 📄 License

MIT License - feel free to use this project for personal or commercial purposes.

## 🙏 Acknowledgments

- WebRTC for enabling peer-to-peer communication
- simple-peer for simplifying WebRTC implementation
- Electron for making desktop apps with web technologies possible

---

**Enjoy seamless P2P file transfers! 🚀**
