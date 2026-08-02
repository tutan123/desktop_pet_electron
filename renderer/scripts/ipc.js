// renderer/scripts/ipc.js
const hasElectron = () => typeof window !== 'undefined' && !!window.electronAPI;

export const isElectron = hasElectron();

export const ipc = {
  onMouseMove(cb) {
    if (!isElectron) return () => {};
    return window.electronAPI.onMouseMove(cb);
  },
  async getWindowPosition() {
    if (!isElectron) return { x: 0, y: 0 };
    return window.electronAPI.getWindowPosition();
  },
  async setWindowPosition(x, y) {
    if (!isElectron) return;
    return window.electronAPI.setWindowPosition(x, y);
  },
  async getSettings() {
    if (!isElectron) return defaultSettings();
    return window.electronAPI.getSettings();
  },
  async setSettings(patch) {
    if (!isElectron) return defaultSettings();
    return window.electronAPI.setSettings(patch);
  },
  setPaused(p) { return isElectron ? window.electronAPI.setPaused(p) : null; },
  hideWindow() { return isElectron ? window.electronAPI.hideWindow() : null; },
  showContextMenu() { return isElectron ? window.electronAPI.showContextMenu() : null; },
  quit() { return isElectron ? window.electronAPI.quit() : null; }
};

export function defaultSettings() {
  return {
    opacity: 1.0,
    scale: 1.0,
    idleFrequency: 1.0,
    walkSpeed: 80,
    paused: false
  };
}