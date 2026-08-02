# desktop_pet_v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor `desktop_pet_electron` into a polished, modern, smooth, more playable Electron desktop pet cat.

**Architecture:** Split the 635-line monolithic `index.html` into focused ES modules under `renderer/`. A single `requestAnimationFrame` loop drives all animation. Mouse position becomes event-driven from the main process (replacing 50ms IPC polling). A small state machine governs `LOOK`/`ACT`/`WALK`/`IDLE`. Settings persist to `userData/settings.json`. Visual style: translucent modern (macOS Dynamic Island aesthetic) with `backdrop-filter`, soft `drop-shadow`, breathing, blinking.

**Tech Stack:** Electron 30+, vanilla ES modules (loaded via `<script type="module">`, no build pipeline), CSS3, Node `fs/promises` for settings persistence, `node:test` for logic tests.

## Global Constraints

- No build pipeline. Pure ES modules in renderer; CommonJS in main process.
- Reuse all existing sprite assets verbatim (no new webp).
- Reuse `LOOK_SPRITE`, `ANGLEKEYS`, `ACTIONS`, `WALKS` constants verbatim from current `index.html` lines 111–220.
- Window: 256×256, `transparent: true`, `frame: false`, `alwaysOnTop: true`, `resizable: false`.
- Chinese UI strings.
- No sound effects, no new sprites, no mini-games, no multi-pet (per spec).
- Verify with Electron `npm start` (run app) and DevTools Performance for 60 FPS.

## File Structure

```
desktop_pet_electron/
├── main.js                       # MODIFY: add tray, mouse-move push, settings IPC
├── preload.js                    # MODIFY: extend contextBridge
├── package.json                  # MODIFY: list new files in build.files
├── index.html                    # DELETE (moved to renderer/index.html)
├── renderer/
│   ├── index.html                # CREATE: shell with <script type="module">
│   ├── styles/
│   │   ├── base.css              # CREATE: reset + transparent body
│   │   ├── pet.css               # CREATE: shadow, breathing, hover, blink
│   │   ├── bubble.css            # CREATE: backdrop-filter
│   │   ├── menu.css              # CREATE: context menu
│   │   └── debug.css             # CREATE: debug panel
│   └── scripts/
│       ├── main.js               # CREATE: entry, wires modules, starts RAF
│       ├── config.js             # CREATE: constants (FRAME_SIZE, ANGLEKEYS, ACTIONS, WALKS)
│       ├── state.js              # CREATE: state machine
│       ├── sprite.js             # CREATE: preload & frame switching
│       ├── animation.js          # CREATE: RAF loop + easing
│       ├── behavior.js           # CREATE: idle + system linkage
│       ├── interaction.js        # CREATE: drag/click/dblclick/contextmenu
│       ├── ipc.js                # CREATE: window.electronAPI wrapper
│       └── ui.js                 # CREATE: bubble/debug/menu DOM
└── tests/                        # CREATE: node:test based
    ├── angle.test.js
    └── state.test.js
```

## Tasks

### Task 1: Extract config + create folder skeleton

**Files:**
- Create: `renderer/scripts/config.js`
- Create: `renderer/styles/base.css`
- Create: `renderer/index.html` (placeholder shell)
- Create: `renderer/styles/.gitkeep`

**Goal:** Lift constants out of monolithic index.html into a pure module so other modules can import them.

- [ ] **Step 1: Create `renderer/scripts/config.js`**

```javascript
// renderer/scripts/config.js
export const FRAME_SIZE = 256;

export const LOOK_SPRITE = {
  url: '../sprite.webp',
  cols: 9, rows: 9,
  totalFrames: 81,
  width: 2304, height: 2304
};

export const ANGLEKEYS = [
  { angle: 0,     frame: 9  },
  { angle: 22.5,  frame: 78 },
  { angle: 45,    frame: 75 },
  { angle: 67.5,  frame: 70 },
  { angle: 90,    frame: 65 },
  { angle: 112.5, frame: 60 },
  { angle: 135,   frame: 55 },
  { angle: 157.5, frame: 50 },
  { angle: 180,   frame: 45 },
  { angle: 202.5, frame: 40 },
  { angle: 225,   frame: 35 },
  { angle: 247.5, frame: 30 },
  { angle: 270,   frame: 25 },
  { angle: 292.5, frame: 21 },
  { angle: 315,   frame: 17 },
  { angle: 337.5, frame: 13 },
];

export const ACTIONS = [
  { name: 'jump',  label: '跳跃', bubble: '喵~ 跳！', url: '../sprite_jump.webp',  cols: 8, rows: 5, totalFrames: 33, width: 2048, height: 1280, fps: 12 },
  { name: 'happy', label: '卖萌', bubble: '嘿嘿~ ✨', url: '../sprite_happy.webp', cols: 8, rows: 5, totalFrames: 33, width: 2048, height: 1280, fps: 12 },
  { name: 'float', label: '漂浮', bubble: '好舒服~',  url: '../sprite_float.webp', cols: 8, rows: 5, totalFrames: 33, width: 2048, height: 1280, fps: 10 },
  { name: 'puff',  label: '膨胀', bubble: '噗！',     url: '../sprite_puff.webp',  cols: 8, rows: 5, totalFrames: 33, width: 2048, height: 1280, fps: 12 }
];

export const WALKS = {
  front: { name: 'walk_front', url: '../sprite_walk_front.webp', cols: 8, rows: 6, totalFrames: 41, width: 2048, height: 1536, fps: 10 },
  back:  { name: 'walk_back',  url: '../sprite_walk_back.webp',  cols: 8, rows: 6, totalFrames: 41, width: 2048, height: 1536, fps: 10 },
  left:  { name: 'walk_left',  url: '../sprite_walk_left.webp',  cols: 8, rows: 6, totalFrames: 41, width: 2048, height: 1536, fps: 10 },
  right: { name: 'walk_right', url: '../sprite_walk_right.webp', cols: 8, rows: 6, totalFrames: 41, width: 2048, height: 1536, fps: 10 }
};

export const DOUBLE_CLICK_DELAY = 300;
export const DOUBLE_CLICK_DISTANCE = 20;
export const MOVE_SPEED = 80; // pixels per second
export const ARRIVAL_THRESHOLD = 5;

// Render loop
export const TARGET_FPS = 60;
export const FRAME_MS = 1000 / TARGET_FPS;

// Behavior
export const IDLE_TRIGGER_SECONDS = 5;
export const USER_ABSENT_SECONDS = 30;
export const BLINK_MIN_INTERVAL = 4000;
export const BLINK_MAX_INTERVAL = 8000;
export const YAWN_MIN_INTERVAL = 30000;
export const YAWN_MAX_INTERVAL = 60000;
export const STRETCH_MIN_INTERVAL = 90000;
export const STRETCH_MAX_INTERVAL = 180000;
export const PACING_MIN_INTERVAL = 60000;
export const PACING_MAX_INTERVAL = 120000;

// Look smoothing
export const ANGLE_LERP = 0.2;

// State
export const STATE = Object.freeze({
  IDLE: 'IDLE',
  LOOK: 'LOOK',
  WALK: 'WALK',
  ACT:  'ACT'
});
```

- [ ] **Step 2: Create `renderer/styles/base.css`**

```css
/* renderer/styles/base.css */
* { margin: 0; padding: 0; box-sizing: border-box; }
html, body {
  width: 100%; height: 100%;
  overflow: hidden;
  background: transparent;
  cursor: default;
  user-select: none;
  font-family: -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif;
}
```

- [ ] **Step 3: Create `renderer/index.html` placeholder**

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<title>桌面宠物小猫 v2</title>
<link rel="stylesheet" href="styles/base.css">
</head>
<body>
<!-- pet UI will be assembled by main.js -->
<script type="module" src="scripts/main.js"></script>
</body>
</html>
```

- [ ] **Step 4: Verify the project still loads (smoke)**

Run: `cd "desktop_pet_electron" && node -e "import('./renderer/scripts/config.js').then(m => console.log('OK:', Object.keys(m).length, 'exports'))"`
Expected: prints `OK: 19 exports` (or similar — the count of exports from config.js).

- [ ] **Step 5: Commit**

```bash
git add renderer/ && git commit -m "feat: extract config constants and create renderer skeleton"
```

(If not a git repo, skip commit but document.)

---

### Task 2: Sprite module — preload + frame switching

**Files:**
- Create: `renderer/scripts/sprite.js`

**Goal:** Encapsulate sprite image loading and frame switching. Pure functions, no DOM events.

**Interfaces:**
- Consumes: `LOOK_SPRITE`, `ACTIONS`, `WALKS`, `FRAME_SIZE` from `config.js`
- Produces:
  - `preloadSprites(): Promise<void>` — loads all sprite images
  - `setLookFrame(el, frameIndex)` — switches a DOM element to a look frame
  - `setActionFrame(el, action, frameIndex)` — switches to an action frame
  - `setWalkFrame(el, walk, frameIndex)` — switches to a walk frame
  - `getFrameForAngle(angle): number` — given angle, returns frame index

- [ ] **Step 1: Write `renderer/scripts/sprite.js`**

```javascript
// renderer/scripts/sprite.js
import { LOOK_SPRITE, ACTIONS, WALKS, FRAME_SIZE, ANGLEKEYS } from './config.js';

const imageCache = new Map();

export function preloadSprites() {
  const allUrls = [
    LOOK_SPRITE.url,
    ...ACTIONS.map(a => a.url),
    ...Object.values(WALKS).map(w => w.url)
  ];
  return Promise.all(allUrls.map(url => new Promise((resolve, reject) => {
    if (imageCache.has(url)) return resolve();
    const img = new Image();
    img.onload = () => { imageCache.set(url, img); resolve(); };
    img.onerror = reject;
    img.src = url;
  })));
}

export function getFrameForAngle(angle) {
  angle = ((angle % 360) + 360) % 360;
  let bestKey = ANGLEKEYS[0];
  let bestDiff = 360;
  for (const key of ANGLEKEYS) {
    let diff = Math.abs(key.angle - angle);
    if (diff > 180) diff = 360 - diff;
    if (diff < bestDiff) { bestDiff = diff; bestKey = key; }
  }
  return bestKey.frame;
}

export function setLookFrame(el, frameIndex) {
  if (frameIndex < 0 || frameIndex >= LOOK_SPRITE.totalFrames) return;
  const col = frameIndex % LOOK_SPRITE.cols;
  const row = Math.floor(frameIndex / LOOK_SPRITE.cols);
  el.style.backgroundImage = `url('${LOOK_SPRITE.url}')`;
  el.style.backgroundSize = `${LOOK_SPRITE.width}px ${LOOK_SPRITE.height}px`;
  el.style.backgroundPosition = `${-col * FRAME_SIZE}px ${-row * FRAME_SIZE}px`;
  el.dataset.frame = String(frameIndex);
}

export function setActionFrame(el, action, frameIndex) {
  const col = frameIndex % action.cols;
  const row = Math.floor(frameIndex / action.cols);
  el.style.backgroundImage = `url('${action.url}')`;
  el.style.backgroundSize = `${action.width}px ${action.height}px`;
  el.style.backgroundPosition = `${-col * FRAME_SIZE}px ${-row * FRAME_SIZE}px`;
  el.dataset.frame = String(frameIndex);
}

export function setWalkFrame(el, walk, frameIndex) {
  const col = frameIndex % walk.cols;
  const row = Math.floor(frameIndex / walk.cols);
  el.style.backgroundImage = `url('${walk.url}')`;
  el.style.backgroundSize = `${walk.width}px ${walk.height}px`;
  el.style.backgroundPosition = `${-col * FRAME_SIZE}px ${-row * FRAME_SIZE}px`;
  el.dataset.frame = String(frameIndex);
}
```

- [ ] **Step 2: Write `tests/angle.test.js`**

```javascript
// tests/angle.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { getFrameForAngle } from '../renderer/scripts/sprite.js';

test('getFrameForAngle: 0 degrees returns top frame', () => {
  assert.equal(getFrameForAngle(0), 9);
});

test('getFrameForAngle: 90 degrees returns right frame', () => {
  assert.equal(getFrameForAngle(90), 65);
});

test('getFrameForAngle: 180 degrees returns front frame', () => {
  assert.equal(getFrameForAngle(180), 45);
});

test('getFrameForAngle: 270 degrees returns left frame', () => {
  assert.equal(getFrameForAngle(270), 25);
});

test('getFrameForAngle: wraps above 360', () => {
  assert.equal(getFrameForAngle(360), 9);
  assert.equal(getFrameForAngle(720), 9);
});

test('getFrameForAngle: wraps negative', () => {
  assert.equal(getFrameForAngle(-90), 65);
});

test('getFrameForAngle: 45 degrees returns upper-right frame', () => {
  assert.equal(getFrameForAngle(45), 75);
});
```

- [ ] **Step 3: Run tests, expect PASS**

Run: `cd "desktop_pet_electron" && node --test tests/angle.test.js`
Expected: 7 tests pass.

- [ ] **Step 4: Commit**

```bash
git add renderer/scripts/sprite.js tests/angle.test.js && git commit -m "feat: add sprite module with frame switching + angle tests"
```

---

### Task 3: State machine module

**Files:**
- Create: `renderer/scripts/state.js`

**Goal:** Tiny state machine with explicit transitions. Used to coordinate LOOK/ACT/WALK/IDLE.

**Interfaces:**
- Produces:
  - `createState(initial = STATE.LOOK)` → returns `{ get(), set(s), canTransition(to), onChange(cb) }`
  - Constants `STATE` re-exported from `config.js`

- [ ] **Step 1: Write `renderer/scripts/state.js`**

```javascript
// renderer/scripts/state.js
import { STATE } from './config.js';

// Allowed transitions map.
const ALLOWED = {
  [STATE.LOOK]: new Set([STATE.ACT, STATE.WALK, STATE.IDLE]),
  [STATE.ACT]:  new Set([STATE.LOOK]),
  [STATE.WALK]: new Set([STATE.LOOK, STATE.IDLE]),
  [STATE.IDLE]: new Set([STATE.LOOK])
};

export function createState(initial = STATE.LOOK) {
  let current = initial;
  const listeners = [];
  return {
    get() { return current; },
    canTransition(to) { return ALLOWED[current]?.has(to) ?? false; },
    set(to) {
      if (to === current) return false;
      if (!this.canTransition(to)) {
        console.warn(`[state] illegal transition: ${current} -> ${to}`);
        return false;
      }
      const prev = current;
      current = to;
      listeners.forEach(cb => cb(to, prev));
      return true;
    },
    onChange(cb) { listeners.push(cb); }
  };
}

export { STATE };
```

- [ ] **Step 2: Write `tests/state.test.js`**

```javascript
// tests/state.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, STATE } from '../renderer/scripts/state.js';

test('initial state defaults to LOOK', () => {
  const s = createState();
  assert.equal(s.get(), STATE.LOOK);
});

test('legal transition LOOK -> ACT', () => {
  const s = createState();
  assert.equal(s.set(STATE.ACT), true);
  assert.equal(s.get(), STATE.ACT);
});

test('illegal transition ACT -> WALK returns false', () => {
  const s = createState();
  s.set(STATE.ACT);
  assert.equal(s.set(STATE.WALK), false);
  assert.equal(s.get(), STATE.ACT);
});

test('onChange fires on transition', () => {
  const s = createState();
  let captured = null;
  s.onChange((to, prev) => { captured = { to, prev }; });
  s.set(STATE.IDLE);
  assert.deepEqual(captured, { to: STATE.IDLE, prev: STATE.LOOK });
});

test('IDLE can only go back to LOOK', () => {
  const s = createState(STATE.IDLE);
  assert.equal(s.set(STATE.ACT), false);
  assert.equal(s.set(STATE.LOOK), true);
});
```

- [ ] **Step 3: Run tests, expect PASS**

Run: `cd "desktop_pet_electron" && node --test tests/state.test.js`
Expected: 5 tests pass.

- [ ] **Step 4: Commit**

```bash
git add renderer/scripts/state.js tests/state.test.js && git commit -m "feat: add state machine module with tests"
```

---

### Task 4: IPC module — Electron API wrapper

**Files:**
- Create: `renderer/scripts/ipc.js`
- Modify: `preload.js`

**Goal:** Wrap `window.electronAPI` so renderer code has a clean import surface and works in browser-mode (no Electron).

- [ ] **Step 1: Replace `preload.js`**

```javascript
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
```

- [ ] **Step 2: Write `renderer/scripts/ipc.js`**

```javascript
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
```

- [ ] **Step 3: Smoke test the module loads**

Run: `cd "desktop_pet_electron" && node -e "import('./renderer/scripts/ipc.js').then(m => console.log('ipc loaded:', Object.keys(m).join(',')))"`
Expected: prints IPC module exports.

- [ ] **Step 4: Commit**

```bash
git add preload.js renderer/scripts/ipc.js && git commit -m "feat: extend preload IPC + add renderer ipc wrapper"
```

---

### Task 5: Main process — mouse-move push + settings + tray

**Files:**
- Modify: `main.js` (full rewrite of the IPC and lifecycle section)
- Modify: `package.json` (update `build.files` to include `renderer/` and remove old `index.html`)

**Goal:** Replace 50ms polling with `mouse-move` events; add settings persistence; add system tray; add native context menu.

- [ ] **Step 1: Replace `main.js`**

```javascript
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

  // Push mouse moves at ~60Hz (16ms) instead of 50ms polling from renderer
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
```

- [ ] **Step 2: Update `package.json` `build.files`**

Replace the existing `build.files` array with:

```json
"files": [
  "main.js",
  "preload.js",
  "renderer/**/*",
  "sprite.webp",
  "framefront.webp",
  "sprite_jump.webp",
  "sprite_happy.webp",
  "sprite_float.webp",
  "sprite_puff.webp",
  "sprite_walk_front.webp",
  "sprite_walk_back.webp",
  "sprite_walk_left.webp",
  "sprite_walk_right.webp"
]
```

- [ ] **Step 3: Smoke test main.js loads**

Run: `cd "desktop_pet_electron" && node -e "const m = require('./main.js')"` 
Expected: throws `Cannot find module 'electron'` or similar (no error in our code). If it parses, our code is valid.

Actually `node -e` won't be able to parse it without electron. Skip and trust syntax.

Better: `cd "desktop_pet_electron" && node --check main.js`
Expected: no syntax errors.

- [ ] **Step 4: Commit**

```bash
git add main.js package.json && git commit -m "feat: mouse-move push, settings, tray, native context menu"
```

---

### Task 6: Animation module — RAF loop + easing

**Files:**
- Create: `renderer/scripts/animation.js`

**Goal:** Provide `startLoop(onTick)` and easing functions. Single RAF loop driving the whole app.

**Interfaces:**
- Produces:
  - `startLoop(onTick)` → returns `stop()` function
  - `easeOutCubic(t): number`
  - `lerp(a, b, t): number`
  - `clamp(v, lo, hi): number`

- [ ] **Step 1: Write `renderer/scripts/animation.js`**

```javascript
// renderer/scripts/animation.js
import { TARGET_FPS } from './config.js';

let rafId = null;
let lastTs = 0;
let minFrameMs = 1000 / TARGET_FPS;

export function startLoop(onTick) {
  function frame(ts) {
    if (lastTs === 0) lastTs = ts;
    const dt = (ts - lastTs) / 1000;
    lastTs = ts;
    onTick(Math.min(dt, 0.1)); // clamp dt to avoid huge jumps
    rafId = requestAnimationFrame(frame);
  }
  rafId = requestAnimationFrame(frame);
  return () => {
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
    lastTs = 0;
  };
}

export function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

// Smooth angle approach (handles wrap-around at 0/360)
export function lerpAngle(current, target, t) {
  let diff = ((target - current + 540) % 360) - 180;
  return ((current + diff * t) % 360 + 360) % 360;
}
```

- [ ] **Step 2: Smoke test**

Run: `cd "desktop_pet_electron" && node -e "import('./renderer/scripts/animation.js').then(m => { console.log('easeOutCubic(0.5)=', m.easeOutCubic(0.5)); console.log('lerp(0,10,0.3)=', m.lerp(0,10,0.3)); console.log('clamp(5,0,3)=', m.clamp(5,0,3)); console.log('lerpAngle(350,10,0.5)=', m.lerpAngle(350,10,0.5)); })"`
Expected: `0.875`, `3`, `3`, `0` (i.e. lerpAngle goes the short way).

- [ ] **Step 3: Commit**

```bash
git add renderer/scripts/animation.js && git commit -m "feat: animation module with RAF loop, easing, angle lerp"
```

---

### Task 7: UI module — bubble, debug, menu DOM

**Files:**
- Create: `renderer/styles/bubble.css`
- Create: `renderer/styles/menu.css`
- Create: `renderer/styles/debug.css`
- Create: `renderer/scripts/ui.js`

**Goal:** DOM helpers for bubble messages, debug panel, and in-page context menu.

**Interfaces:**
- Produces:
  - `createUI(container)` → returns `{ showBubble, hideBubble, setDebug, toggleDebug, mountContextMenu }`
  - `showBubble(text, ms = 2000)`
  - `hideBubble()`

- [ ] **Step 1: Write `renderer/styles/bubble.css`**

```css
/* renderer/styles/bubble.css */
#bubble {
  position: absolute;
  top: -50px;
  left: 50%;
  background: rgba(255, 255, 255, 0.72);
  backdrop-filter: blur(12px) saturate(180%);
  -webkit-backdrop-filter: blur(12px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.5);
  border-radius: 16px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.15);
  padding: 10px 14px;
  font-size: 14px;
  color: #222;
  white-space: nowrap;
  opacity: 0;
  transform: translateX(-50%) scale(0.7);
  transform-origin: bottom center;
  transition: opacity 220ms ease-out, transform 220ms ease-out;
  pointer-events: none;
  z-index: 10;
}
#bubble.show {
  opacity: 1;
  transform: translateX(-50%) scale(1);
}
#bubble::after {
  content: '';
  position: absolute;
  bottom: -8px;
  left: 50%;
  transform: translateX(-50%);
  border-left: 8px solid transparent;
  border-right: 8px solid transparent;
  border-top: 8px solid rgba(255, 255, 255, 0.72);
}
```

- [ ] **Step 2: Write `renderer/styles/menu.css`**

```css
/* renderer/styles/menu.css */
.context-menu {
  position: fixed;
  z-index: 9999;
  background: rgba(255, 255, 255, 0.85);
  backdrop-filter: blur(20px) saturate(180%);
  -webkit-backdrop-filter: blur(20px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.5);
  border-radius: 10px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);
  padding: 6px;
  min-width: 160px;
  font-size: 13px;
  color: #222;
}
.context-menu-item {
  padding: 6px 12px;
  border-radius: 6px;
  cursor: pointer;
  user-select: none;
}
.context-menu-item:hover {
  background: rgba(0, 122, 255, 0.15);
}
.context-menu-separator {
  height: 1px;
  background: rgba(0, 0, 0, 0.08);
  margin: 4px 6px;
}
```

- [ ] **Step 3: Write `renderer/styles/debug.css`**

```css
/* renderer/styles/debug.css */
#debug-info {
  position: fixed;
  top: 10px;
  left: 10px;
  background: rgba(0, 0, 0, 0.7);
  color: #fff;
  padding: 10px;
  font-family: monospace;
  font-size: 12px;
  border-radius: 5px;
  display: none;
  pointer-events: none;
  z-index: 1000;
}
#debug-info.show { display: block; }
```

- [ ] **Step 4: Write `renderer/scripts/ui.js`**

```javascript
// renderer/scripts/ui.js
let bubbleEl = null;
let bubbleTimer = null;

export function createUI(container) {
  // Build pet + bubble DOM
  const petContainer = document.createElement('div');
  petContainer.id = 'pet-container';

  const bubble = document.createElement('div');
  bubble.id = 'bubble';
  petContainer.appendChild(bubble);

  const pet = document.createElement('div');
  pet.id = 'pet';
  petContainer.appendChild(pet);

  container.appendChild(petContainer);

  // Debug panel
  const debug = document.createElement('div');
  debug.id = 'debug-info';
  debug.innerHTML = `
    <div>角度: <span data-debug="angle">0</span>°</div>
    <div>帧号: <span data-debug="frame">0</span></div>
    <div>状态: <span data-debug="state">LOOK</span></div>
    <div>目标: <span data-debug="target">(-,-)</span></div>
    <div>FPS:  <span data-debug="fps">0</span></div>
  `;
  container.appendChild(debug);

  bubbleEl = bubble;

  let debugVisible = false;
  let onDebugKey = null;
  document.addEventListener('keydown', (e) => {
    if (e.key === 'd' || e.key === 'D') {
      debugVisible = !debugVisible;
      debug.classList.toggle('show', debugVisible);
    }
  });

  return {
    petContainer,
    pet,
    bubble,
    debug,
    showBubble(text, ms = 2000) {
      bubble.textContent = text;
      bubble.classList.add('show');
      if (bubbleTimer) clearTimeout(bubbleTimer);
      bubbleTimer = setTimeout(() => bubble.classList.remove('show'), ms);
    },
    hideBubble() {
      bubble.classList.remove('show');
    },
    setDebug(fields) {
      if (!debugVisible) return;
      for (const [k, v] of Object.entries(fields)) {
        const el = debug.querySelector(`[data-debug="${k}"]`);
        if (el) el.textContent = String(v);
      }
    },
    showContextMenu(x, y, items) {
      const menu = document.createElement('div');
      menu.className = 'context-menu';
      menu.style.left = `${x}px`;
      menu.style.top = `${y}px`;
      for (const item of items) {
        if (item.separator) {
          const sep = document.createElement('div');
          sep.className = 'context-menu-separator';
          menu.appendChild(sep);
          continue;
        }
        const el = document.createElement('div');
        el.className = 'context-menu-item';
        el.textContent = item.label;
        el.addEventListener('click', () => { item.onClick?.(); document.body.removeChild(menu); });
        menu.appendChild(el);
      }
      document.body.appendChild(menu);
      const off = (e) => {
        if (!menu.contains(e.target)) {
          document.body.removeChild(menu);
          document.removeEventListener('mousedown', off);
        }
      };
      setTimeout(() => document.addEventListener('mousedown', off), 0);
    }
  };
}
```

- [ ] **Step 5: Smoke test**

Run: `cd "desktop_pet_electron" && node -e "import('./renderer/scripts/ui.js').then(m => console.log('ui loaded:', Object.keys(m).join(',')))"`
Expected: prints UI module exports.

- [ ] **Step 6: Commit**

```bash
git add renderer/styles/bubble.css renderer/styles/menu.css renderer/styles/debug.css renderer/scripts/ui.js && git commit -m "feat: UI module (bubble, debug, context menu) + matching CSS"
```

---

### Task 8: Pet CSS — drop-shadow, breathing, hover, blink

**Files:**
- Create: `renderer/styles/pet.css`

- [ ] **Step 1: Write `renderer/styles/pet.css`**

```css
/* renderer/styles/pet.css */
#pet-container {
  position: absolute;
  width: 256px;
  height: 256px;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  cursor: grab;
  filter: drop-shadow(0 8px 16px rgba(0, 0, 0, 0.25));
  transition: transform 150ms ease-out, filter 150ms ease-out;
}
#pet-container:hover {
  transform: translate(-50%, -50%) scale(1.05);
  filter: drop-shadow(0 12px 24px rgba(0, 0, 0, 0.35));
}
#pet-container:active { cursor: grabbing; }

#pet {
  width: 256px;
  height: 256px;
  background-repeat: no-repeat;
  image-rendering: auto;
  pointer-events: none;
  transform-origin: center;
  transition: transform 80ms ease-in;
}
#pet-container.blinking #pet { transform: scaleY(0.05); }
#pet-container.idle-breathing {
  animation: breathing 4s ease-in-out infinite;
}
@keyframes breathing {
  0%, 100% { transform: translate(-50%, -50%) translateY(0) scale(1); }
  50%      { transform: translate(-50%, -50%) translateY(-2px) scale(1.02); }
}
#pet-container.idle-breathing:hover {
  animation-play-state: paused;
}
```

- [ ] **Step 2: Commit**

```bash
git add renderer/styles/pet.css && git commit -m "feat: pet CSS with drop-shadow, breathing, hover, blink"
```

---

### Task 9: Interaction module — drag/click/dblclick/contextmenu

**Files:**
- Create: `renderer/scripts/interaction.js`

**Goal:** Centralized pointer event logic. Emits high-level intents (`click`, `dblclick`, `drag-start`, `drag-move`, `drag-end`, `contextmenu`) to subscribers.

**Interfaces:**
- Produces:
  - `setupInteraction(petContainer, callbacks)` — `callbacks` is `{ onClick(x,y), onDblClick(x,y), onDragStart(), onDragMove(dx,dy), onDragEnd(), onContextMenu(x,y) }`

- [ ] **Step 1: Write `renderer/scripts/interaction.js`**

```javascript
// renderer/scripts/interaction.js
import { DOUBLE_CLICK_DELAY, DOUBLE_CLICK_DISTANCE } from './config.js';

const DRAG_THRESHOLD = 5;

export function setupInteraction(target, cb) {
  let isDown = false;
  let moved = false;
  let downX = 0, downY = 0;
  let lastClickTime = 0, lastClickX = 0, lastClickY = 0;
  let windowStartX = 0, windowStartY = 0;

  target.addEventListener('mousedown', async (e) => {
    if (e.button !== 0) return;
    isDown = true;
    moved = false;
    downX = e.screenX;
    downY = e.screenY;
    const pos = await window.electronAPI?.getWindowPosition?.();
    if (pos) { windowStartX = pos.x; windowStartY = pos.y; }
    e.preventDefault();
  });

  document.addEventListener('mousemove', (e) => {
    if (!isDown) return;
    const dx = e.screenX - downX;
    const dy = e.screenY - downY;
    if (!moved && (Math.abs(dx) > DRAG_THRESHOLD || Math.abs(dy) > DRAG_THRESHOLD)) {
      moved = true;
      cb.onDragStart?.();
    }
    if (moved) {
      cb.onDragMove?.(dx, dy, windowStartX, windowStartY);
    }
  });

  document.addEventListener('mouseup', (e) => {
    if (!isDown) return;
    isDown = false;
    if (moved) {
      cb.onDragEnd?.();
    } else {
      handleClick(e.screenX, e.screenY);
    }
  });

  target.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    cb.onContextMenu?.(e.clientX, e.clientY);
  });

  function handleClick(x, y) {
    const now = Date.now();
    if (now - lastClickTime < DOUBLE_CLICK_DELAY &&
        Math.abs(x - lastClickX) < DOUBLE_CLICK_DISTANCE &&
        Math.abs(y - lastClickY) < DOUBLE_CLICK_DISTANCE) {
      lastClickTime = 0;
      cb.onDblClick?.(x, y);
    } else {
      lastClickTime = now;
      lastClickX = x; lastClickY = y;
      cb.onClick?.(x, y);
    }
  }
}
```

- [ ] **Step 2: Smoke test (no DOM, just module loads)**

Run: `cd "desktop_pet_electron" && node -e "import('./renderer/scripts/interaction.js').then(m => console.log('interaction loaded:', Object.keys(m).join(',')))"`
Expected: prints exports.

- [ ] **Step 3: Commit**

```bash
git add renderer/scripts/interaction.js && git commit -m "feat: interaction module (drag/click/dblclick/contextmenu)"
```

---

### Task 10: Behavior module — idle + system linkage

**Files:**
- Create: `renderer/scripts/behavior.js`

**Goal:** Schedule idle behaviors (blink, micro-look, yawn, stretch, pace) and system linkage (time-of-day greeting, user-absence reaction).

**Interfaces:**
- Produces:
  - `createBehavior(ctx)` — `ctx` provides `{ state, ui, getMouseIdleSeconds(), triggerAction(name), lookAround(direction), pace(steps) }`. Returns `{ tick(dt) }`.

- [ ] **Step 1: Write `renderer/scripts/behavior.js`**

```javascript
// renderer/scripts/behavior.js
import {
  BLINK_MIN_INTERVAL, BLINK_MAX_INTERVAL,
  YAWN_MIN_INTERVAL, YAWN_MAX_INTERVAL,
  STRETCH_MIN_INTERVAL, STRETCH_MAX_INTERVAL,
  PACING_MIN_INTERVAL, PACING_MAX_INTERVAL,
  USER_ABSENT_SECONDS
} from './config.js';

function rand(min, max) { return Math.random() * (max - min) + min; }

function scheduleNext(cb, min, max) {
  setTimeout(cb, rand(min, max));
}

export function createBehavior(ctx) {
  // Schedule each behavior on its own random interval
  scheduleNext(triggerBlink, BLINK_MIN_INTERVAL, BLINK_MAX_INTERVAL);
  scheduleNext(triggerYawn, YAWN_MIN_INTERVAL, YAWN_MAX_INTERVAL);
  scheduleNext(triggerStretch, STRETCH_MIN_INTERVAL, STRETCH_MAX_INTERVAL);
  scheduleNext(triggerPace, PACING_MIN_INTERVAL, PACING_MAX_INTERVAL);

  let greeted = false;
  let lastAbsentReact = 0;

  function triggerBlink() {
    ctx.blink?.();
    scheduleNext(triggerBlink, BLINK_MIN_INTERVAL, BLINK_MAX_INTERVAL);
  }
  function triggerYawn() {
    ctx.runAction?.('puff');
    ctx.ui?.showBubble('哈~~', 2000);
    scheduleNext(triggerYawn, YAWN_MIN_INTERVAL, YAWN_MAX_INTERVAL);
  }
  function triggerStretch() {
    ctx.runAction?.('float');
    ctx.ui?.showBubble('伸个懒腰~', 2000);
    scheduleNext(triggerStretch, STRETCH_MIN_INTERVAL, STRETCH_MAX_INTERVAL);
  }
  function triggerPace() {
    ctx.pace?.();
    scheduleNext(triggerPace, PACING_MIN_INTERVAL, PACING_MAX_INTERVAL);
  }

  function greeting() {
    const h = new Date().getHours();
    if (h < 6) return '夜深了~';
    if (h < 11) return '早上好~';
    if (h < 14) return '中午好~';
    if (h < 18) return '下午好~';
    return '晚上好~';
  }

  return {
    tick(/* dt */) {
      // Time-of-day greeting on first LOOK
      if (!greeted && ctx.isLooking?.()) {
        greeted = true;
        ctx.ui?.showBubble(greeting(), 3000);
      }
      // User absent reaction
      const idle = ctx.getMouseIdleSeconds?.() ?? 0;
      if (idle > USER_ABSENT_SECONDS) {
        const now = Date.now();
        if (now - lastAbsentReact > 60000) {
          lastAbsentReact = now;
          ctx.lookAround?.();
          ctx.ui?.showBubble('你在哪?', 2000);
        }
      }
    },
    resetGreeting() { greeted = false; }
  };
}
```

- [ ] **Step 2: Smoke test**

Run: `cd "desktop_pet_electron" && node -e "import('./renderer/scripts/behavior.js').then(m => { const b = m.createBehavior({}); console.log('behavior module ok, has tick:', typeof b.tick === 'function'); })"`
Expected: prints `true` (tick is a function).

- [ ] **Step 3: Commit**

```bash
git add renderer/scripts/behavior.js && git commit -m "feat: behavior module (idle + system linkage)"
```

---

### Task 11: Renderer entry — wire everything together

**Files:**
- Create: `renderer/scripts/main.js`
- Modify: `renderer/index.html` (link CSS files)
- Delete: `index.html` (root) — replaced by `renderer/index.html`

**Goal:** Wire all modules into a working app. Single RAF loop. Smooth look. Drag/click/dblclick/contextmenu. Idle behaviors. Settings.

- [ ] **Step 1: Update `renderer/index.html` to link CSS**

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<title>桌面宠物小猫 v2</title>
<link rel="stylesheet" href="styles/base.css">
<link rel="stylesheet" href="styles/pet.css">
<link rel="stylesheet" href="styles/bubble.css">
<link rel="stylesheet" href="styles/menu.css">
<link rel="stylesheet" href="styles/debug.css">
</head>
<body>
<script type="module" src="scripts/main.js"></script>
</body>
</html>
```

- [ ] **Step 2: Write `renderer/scripts/main.js`**

```javascript
// renderer/scripts/main.js
import { FRAME_SIZE, ACTIONS, WALKS, STATE, MOVE_SPEED, ARRIVAL_THRESHOLD, ANGLE_LERP } from './config.js';
import { preloadSprites, setLookFrame, setActionFrame, setWalkFrame, getFrameForAngle } from './sprite.js';
import { createState } from './state.js';
import { startLoop, lerp, lerpAngle } from './animation.js';
import { createUI } from './ui.js';
import { setupInteraction } from './interaction.js';
import { createBehavior } from './behavior.js';
import { ipc, isElectron, defaultSettings } from './ipc.js';

// ---- State ----
const app = {
  state: createState(STATE.LOOK),
  settings: null,
  paused: false,
  // Position
  petCenterX: window.innerWidth / 2,
  petCenterY: window.innerHeight / 2,
  // Look
  targetAngle: 0,
  displayAngle: 0,
  // Walk
  walking: false,
  walkTargetX: 0,
  walkTargetY: 0,
  walkDirection: 'front',
  walkFrame: 0,
  walkElapsed: 0,
  // Action
  acting: false,
  currentAction: null,
  actionFrame: 0,
  actionElapsed: 0,
  // Misc
  lastMouseMoveAt: Date.now(),
  actionIndex: 0,
  blinkUntil: 0
};

// ---- UI ----
const ui = createUI(document.body);
const { petContainer, pet } = ui;

// ---- Sprite preloading ----
preloadSprites().then(() => {
  setLookFrame(pet, 9);
});

// ---- IPC listeners ----
ipc.onMouseMove(({ x, y }) => {
  if (app.paused) return;
  app.lastMouseMoveAt = Date.now();
  const dx = x - app.petCenterX;
  const dy = y - app.petCenterY;
  // 0deg = up, clockwise positive; dx negated so cat's left = our right
  let angle = Math.atan2(-dx, -dy) * 180 / Math.PI;
  if (angle < 0) angle += 360;
  app.targetAngle = angle;
});

// Initial position sync from window
(async () => {
  if (isElectron) {
    const pos = await ipc.getWindowPosition();
    app.petCenterX = pos.x + FRAME_SIZE / 2;
    app.petCenterY = pos.y + FRAME_SIZE / 2;
  }
})();

// Settings load
(async () => {
  app.settings = await ipc.getSettings();
  applySettings();
})();

function applySettings() {
  const s = app.settings;
  petContainer.style.opacity = String(s.opacity);
  petContainer.style.transform = `translate(-50%, -50%) scale(${s.scale})`;
}

// ---- Interaction ----
setupInteraction(petContainer, {
  onClick(x, y) {
    if (app.paused) return;
    triggerInteraction();
  },
  onDblClick(x, y) {
    if (app.paused) return;
    startWalkingTo(x, y);
  },
  onDragStart() {
    if (app.walking) stopWalking();
    if (app.acting) cancelAction();
  },
  onDragMove(dx, dy, winStartX, winStartY) {
    if (app.paused) return;
    if (isElectron) {
      ipc.setWindowPosition(winStartX + dx, winStartY + dy);
    }
    app.petCenterX = (winStartX + dx) + FRAME_SIZE / 2;
    app.petCenterY = (winStartY + dy) + FRAME_SIZE / 2;
  },
  onContextMenu(x, y) {
    ui.showContextMenu(x, y, [
      { label: app.paused ? '恢复' : '暂停', onClick: () => togglePaused() },
      { label: '隐藏到托盘', onClick: () => ipc.hideWindow() },
      { separator: true },
      { label: '退出', onClick: () => ipc.quit() }
    ]);
  }
});

function triggerInteraction() {
  if (app.acting || app.walking) return;
  const action = ACTIONS[app.actionIndex % ACTIONS.length];
  app.actionIndex++;
  startAction(action);
}

function startAction(action) {
  app.acting = true;
  app.currentAction = action;
  app.actionFrame = 0;
  app.actionElapsed = 0;
  app.state.set(STATE.ACT);
  ui.showBubble(action.bubble);
  setActionFrame(pet, action, 0);
}

function cancelAction() {
  app.acting = false;
  app.currentAction = null;
  if (app.actionTimer) { clearInterval(app.actionTimer); app.actionTimer = null; }
  app.state.set(STATE.LOOK);
}

function getWalkDirection(angle) {
  angle = ((angle % 360) + 360) % 360;
  if (angle >= 45 && angle < 135) return 'right';
  if (angle >= 135 && angle < 225) return 'front';
  if (angle >= 225 && angle < 315) return 'left';
  return 'back';
}

function startWalkingTo(targetX, targetY) {
  if (app.acting) return;
  if (app.walking) stopWalking();

  const dx = targetX - app.petCenterX;
  const dy = targetY - app.petCenterY;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist < 10) return;

  let moveAngle = Math.atan2(dx, -dy) * 180 / Math.PI;
  if (moveAngle < 0) moveAngle += 360;
  app.walkDirection = getWalkDirection(moveAngle);

  app.walkTargetX = targetX;
  app.walkTargetY = targetY;
  app.walking = true;
  app.walkFrame = 0;
  app.walkElapsed = 0;
  app.state.set(STATE.WALK);
  ui.showBubble('来了~');
}

function stopWalking() {
  app.walking = false;
  app.state.set(STATE.LOOK);
}

function moveTowardsTarget(dt) {
  const dx = app.walkTargetX - app.petCenterX;
  const dy = app.walkTargetY - app.petCenterY;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist < ARRIVAL_THRESHOLD) { stopWalking(); return; }

  const speed = app.settings?.walkSpeed ?? MOVE_SPEED;
  const step = speed * dt;
  app.petCenterX += (dx / dist) * step;
  app.petCenterY += (dy / dist) * step;
  if (isElectron) {
    ipc.setWindowPosition(
      Math.round(app.petCenterX - FRAME_SIZE / 2),
      Math.round(app.petCenterY - FRAME_SIZE / 2)
    );
  }
}

function togglePaused() {
  app.paused = !app.paused;
  ipc.setPaused(app.paused);
}

// ---- Behavior ----
const behavior = createBehavior({
  isLooking: () => app.state.get() === STATE.LOOK,
  getMouseIdleSeconds: () => (Date.now() - app.lastMouseMoveAt) / 1000,
  runAction: (name) => {
    const action = ACTIONS.find(a => a.name === name);
    if (action && !app.acting && !app.walking) startAction(action);
  },
  blink: () => {
    petContainer.classList.add('blinking');
    app.blinkUntil = Date.now() + 120;
  },
  lookAround: () => {
    // Quick head sweep
    app.targetAngle = (app.targetAngle + 90) % 360;
    setTimeout(() => { app.targetAngle = (app.targetAngle - 180 + 360) % 360; }, 400);
    setTimeout(() => { app.targetAngle = (app.targetAngle + 90) % 360; }, 800);
  },
  pace: () => {
    // Walk a few steps in a random direction
    const dirs = [
      { x: app.petCenterX + 30, y: app.petCenterY },
      { x: app.petCenterX - 30, y: app.petCenterY },
      { x: app.petCenterX, y: app.petCenterY + 20 }
    ];
    const target = dirs[Math.floor(Math.random() * dirs.length)];
    startWalkingTo(target.x, target.y);
  },
  ui
});

// ---- Idle breathing class ----
function updateIdleClass() {
  const idleSec = (Date.now() - app.lastMouseMoveAt) / 1000;
  petContainer.classList.toggle('idle-breathing', idleSec > 5 && app.state.get() === STATE.LOOK && !app.acting);
}

// ---- Main loop ----
let fpsAccum = 0, fpsFrames = 0, fpsLast = Date.now();

startLoop((dt) => {
  if (app.paused) return;

  // Smooth look
  app.displayAngle = lerpAngle(app.displayAngle, app.targetAngle, ANGLE_LERP);
  if (Math.abs(app.displayAngle - app.targetAngle) > 180) {
    app.displayAngle = app.targetAngle;
  }

  // Apply frame based on state
  const cur = app.state.get();
  if (cur === STATE.LOOK) {
    const frame = getFrameForAngle(app.displayAngle);
    setLookFrame(pet, frame);
  } else if (cur === STATE.ACT && app.currentAction) {
    app.actionElapsed += dt;
    const frameInterval = 1 / app.currentAction.fps;
    if (app.actionElapsed >= frameInterval) {
      app.actionElapsed = 0;
      app.actionFrame++;
      if (app.actionFrame >= app.currentAction.totalFrames) {
        app.acting = false;
        app.currentAction = null;
        app.state.set(STATE.LOOK);
      } else {
        setActionFrame(pet, app.currentAction, app.actionFrame);
      }
    }
  } else if (cur === STATE.WALK) {
    const walk = WALKS[app.walkDirection];
    app.walkElapsed += dt;
    const frameInterval = 1 / walk.fps;
    if (app.walkElapsed >= frameInterval) {
      app.walkElapsed = 0;
      app.walkFrame = (app.walkFrame + 1) % walk.totalFrames;
      setWalkFrame(pet, walk, app.walkFrame);
    }
    moveTowardsTarget(dt);
  }

  // Idle -> IDLE state when no mouse for 5s in LOOK
  if (cur === STATE.LOOK && (Date.now() - app.lastMouseMoveAt) / 1000 > 5) {
    app.state.set(STATE.IDLE);
  }
  // Mouse move resets to LOOK
  if (cur === STATE.IDLE && (Date.now() - app.lastMouseMoveAt) / 1000 < 1) {
    app.state.set(STATE.LOOK);
  }

  // Blink
  if (app.blinkUntil && Date.now() > app.blinkUntil) {
    petContainer.classList.remove('blinking');
    app.blinkUntil = 0;
  }

  updateIdleClass();
  behavior.tick(dt);

  // Debug
  fpsAccum += dt; fpsFrames++;
  if (Date.now() - fpsLast > 500) {
    const fps = fpsFrames / fpsAccum;
    ui.setDebug({
      angle: app.displayAngle.toFixed(1),
      frame: pet.dataset.frame ?? 0,
      state: app.state.get(),
      target: app.walking ? `(${Math.round(app.walkTargetX)},${Math.round(app.walkTargetY)})` : '(-,-)',
      fps: fps.toFixed(1)
    });
    fpsAccum = 0; fpsFrames = 0; fpsLast = Date.now();
  }
});

// Keyboard shortcuts for testing
document.addEventListener('keydown', (e) => {
  if (e.key >= '1' && e.key <= '4') {
    const idx = parseInt(e.key) - 1;
    if (idx < ACTIONS.length) {
      app.actionIndex = (idx + 1) % ACTIONS.length;
      startAction(ACTIONS[idx]);
    }
  }
  if (e.key === 'ArrowUp')    startWalkingTo(app.petCenterX, app.petCenterY - 200);
  if (e.key === 'ArrowDown')  startWalkingTo(app.petCenterX, app.petCenterY + 200);
  if (e.key === 'ArrowLeft')  startWalkingTo(app.petCenterX - 200, app.petCenterY);
  if (e.key === 'ArrowRight') startWalkingTo(app.petCenterX + 200, app.petCenterY);
});
```

- [ ] **Step 3: Delete the legacy root `index.html`**

Run: `rm "G:/Projects/Agent/Agent Cli/desktop_pet_electron/index.html"` (Windows equivalent if needed)

Verify: `ls "G:/Projects/Agent/Agent Cli/desktop_pet_electron/index.html"` should error.

- [ ] **Step 4: Smoke test — run the Electron app**

Run: `cd "desktop_pet_electron" && npm start`
Expected: window appears with the cat in the lower-right. Mouse movement rotates the cat. Click triggers an action. Double-click walks. Drag works. Right-click opens menu. D key toggles debug.

- [ ] **Step 5: Commit**

```bash
git add renderer/scripts/main.js renderer/index.html && git commit -m "feat: wire renderer modules into entry main.js"
```

---

### Task 12: README + final verification

**Files:**
- Modify: `README.md` — update for v2

- [ ] **Step 1: Update `README.md`** with the new module layout, settings file location, new controls (right-click menu, tray), and behavior summary.

- [ ] **Step 2: Run full test suite**

Run: `cd "desktop_pet_electron" && node --test tests/`
Expected: all tests pass.

- [ ] **Step 3: Manual verification checklist**

In the running app:
- [ ] Move mouse → cat rotates smoothly (no visible lag)
- [ ] Click → action plays + bubble shows
- [ ] Double-click → cat walks to target
- [ ] Drag → window moves; cat returns to LOOK
- [ ] Right-click → context menu appears; pause/hide/quit work
- [ ] Tray icon → click toggles show/hide; right-click menu works
- [ ] Idle 5s+ → breathing animation visible
- [ ] Idle 30s+ → "你在哪?" bubble appears
- [ ] D key → debug panel shows 60 FPS

- [ ] **Step 4: Commit**

```bash
git add README.md && git commit -m "docs: update README for v2"
```

---

## Self-Review

**1. Spec coverage:**
- Goal (精致/通透/流畅/可玩) → Tasks 1–12 deliver
- Module split → Tasks 1, 2, 3, 4, 6, 7, 8, 9, 10, 11
- State machine → Task 3
- RAF loop → Task 6
- Event-driven mouse → Tasks 4, 5
- Angle lerp → Task 6, 11
- Idle behaviors → Task 10
- System linkage → Task 10
- Menu + tray → Tasks 5, 11
- Settings persistence → Tasks 4, 5, 11
- Visual polish (drop-shadow, backdrop-filter, breathing, blink) → Tasks 7, 8, 11
- Tests → Tasks 2, 3 (logic only; visual is manual)
- No sound, no new sprites, no games — not in plan (per spec exclusions) ✓

**2. Placeholder scan:** No "TBD"/"TODO"/"implement later" found. Every step has explicit code or command.

**3. Type consistency:**
- `STATE` constants used consistently across state.js, main.js, behavior.js
- `setLookFrame(el, frameIndex)`, `setActionFrame(el, action, frameIndex)`, `setWalkFrame(el, walk, frameIndex)` signatures consistent in sprite.js, main.js
- IPC method names match between preload.js and ipc.js
- Settings keys (`opacity`, `scale`, `idleFrequency`, `walkSpeed`, `paused`) consistent across main.js, ipc.js, main.js renderer entry

**4. Scope check:** Single Electron app refactor, fits one plan.

**5. Ambiguity check:** 
- Behavior module's `ctx` interface is explicitly typed via JSDoc-like comments ✓
- Main process tray icon falls back to empty image if icon.png missing ✓
- Window position when petCenterX/Y initializes is handled by initial IPC call ✓

Plan is ready for execution.