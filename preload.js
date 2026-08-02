// preload.js
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // Legacy polling (kept as fallback)
  getMousePosition: () => ipcRenderer.invoke('get-mouse-position'),
  getWindowPosition: () => ipcRenderer.invoke('get-window-position'),
  setWindowPosition: (x, y) => ipcRenderer.invoke('set-window-position', Math.round(x), Math.round(y)),

  // Event-driven mouse position
  onMouseMove: (cb) => {
    const handler = (_e, pos) => cb(pos);
    ipcRenderer.on('mouse-moved', handler);
    return () => ipcRenderer.removeListener('mouse-moved', handler);
  },

  // Settings
  getSettings: () => ipcRenderer.invoke('get-settings'),
  setSettings: (patch) => ipcRenderer.invoke('set-settings', patch),

  // App control
  setPaused: (paused) => ipcRenderer.invoke('set-paused', paused),
  hideWindow: () => ipcRenderer.invoke('hide-window'),
  showContextMenu: () => ipcRenderer.invoke('show-context-menu'),
  quit: () => ipcRenderer.invoke('quit')
});