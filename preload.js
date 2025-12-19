// Preload script - Secure bridge between main and renderer processes
const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods to renderer process
contextBridge.exposeInMainWorld('electronAPI', {
  // File operations
  selectFiles: () => ipcRenderer.invoke('select-files'),
  readFileChunk: (filePath, start, end) => 
    ipcRenderer.invoke('read-file-chunk', { filePath, start, end }),
  saveFile: (fileName, fileData) => 
    ipcRenderer.invoke('save-file', { fileName, fileData }),
  
  // Get peer identification
  getPeerName: () => ipcRenderer.invoke('get-peer-name')
});
