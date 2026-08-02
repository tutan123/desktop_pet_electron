// main.js
const { app, BrowserWindow, ipcMain, screen, Tray, Menu, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow = null;
let tray = null;
let mouseMoveTimer = null;
let settingsPath = null;
let settings = defaultSettings();
let paused = false;

function defaultSettings() {
  return { opacity: 1.0, scale: 1.0, idleFrequency: 1.0, walkSpeed: 80, paused: false };
}

function loadSettings() {
  try {
    const raw = fs.readFileSync(settingsPath, 'utf8');
    settings = { ...defaultSettings(), ...JSON.parse(raw) };
  } catch {
    settings = defaultSettings();
  }
}

function saveSettings() {
  try {
    fs.mkdirSync(path.dirname(settingsPath), { recursive: true });
    fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2));
  } catch (e) {
    console.error('[settings] save failed:', e);
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 256, height: 256,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    resizable: false,
    skipTaskbar: false,
    hasShadow: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  mainWindow.setAlwaysOnTop(true, 'screen-saver');
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  mainWindow.setPosition(width - 300, height - 300);

  mainWindow.on('close', (e) => {
    if (!app.isQuitting) {
      e.preventDefault();
      mainWindow.hide();
    }
  });
}

function pushMouseMove() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const point = screen.getCursorScreenPoint();
  mainWindow.webContents.send('mouse-moved', { x: point.x, y: point.y });
}

ipcMain.handle('get-mouse-position', () => {
  const p = screen.getCursorScreenPoint();
  return { x: p.x, y: p.y };
});

ipcMain.handle('get-window-position', () => {
  if (!mainWindow) return { x: 0, y: 0 };
  const [x, y] = mainWindow.getPosition();
  return { x, y };
});

ipcMain.handle('set-window-position', (_e, x, y) => {
  if (!mainWindow) return;
  mainWindow.setPosition(Math.round(x), Math.round(y));
});

ipcMain.handle('get-settings', () => settings);

ipcMain.handle('set-settings', (_e, patch) => {
  settings = { ...settings, ...patch };
  saveSettings();
  return settings;
});

ipcMain.handle('set-paused', (_e, p) => {
  paused = !!p;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('paused-changed', paused);
  }
  return paused;
});

ipcMain.handle('hide-window', () => { if (mainWindow) mainWindow.hide(); });
ipcMain.handle('quit', () => { app.isQuitting = true; app.quit(); });

ipcMain.handle('show-context-menu', () => {
  if (!mainWindow) return;
  const menu = Menu.buildFromTemplate([
    { label: paused ? '恢复' : '暂停', click: () => {
        paused = !paused;
        mainWindow.webContents.send('paused-changed', paused);
    }},
    { label: '隐藏到托盘', click: () => mainWindow.hide() },
    { type: 'separator' },
    { label: '退出', click: () => { app.isQuitting = true; app.quit(); } }
  ]);
  menu.popup({ window: mainWindow });
});

function createTray() {
  let icon;
  try {
    icon = nativeImage.createFromPath(path.join(__dirname, 'icon.png'));
    if (icon.isEmpty()) icon = nativeImage.createEmpty();
  } catch { icon = nativeImage.createEmpty(); }

  tray = new Tray(icon);
  tray.setToolTip('桌面宠物小猫');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: '显示', click: () => { if (mainWindow) mainWindow.show(); } },
    { label: '隐藏', click: () => { if (mainWindow) mainWindow.hide(); } },
    { type: 'separator' },
    { label: '退出', click: () => { app.isQuitting = true; app.quit(); } }
  ]));
  tray.on('click', () => {
    if (!mainWindow) return;
    if (mainWindow.isVisible()) mainWindow.hide();
    else mainWindow.show();
  });
}

app.whenReady().then(() => {
  settingsPath = path.join(app.getPath('userData'), 'settings.json');
  loadSettings();
  createWindow();
  createTray();

  mouseMoveTimer = setInterval(pushMouseMove, 16);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  if (mouseMoveTimer) clearInterval(mouseMoveTimer);
  app.isQuitting = true;
});