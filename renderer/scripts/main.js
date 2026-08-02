// renderer/scripts/main.js
import { FRAME_SIZE, ACTIONS, WALKS, STATE, MOVE_SPEED, ARRIVAL_THRESHOLD, ANGLE_LERP } from './config.js';
import { preloadSprites, setLookFrame, setActionFrame, setWalkFrame, getFrameForAngle } from './sprite.js';
import { createState } from './state.js';
import { startLoop, lerpAngle } from './animation.js';
import { createUI } from './ui.js';
import { setupInteraction } from './interaction.js';
import { createBehavior } from './behavior.js';
import { ipc, isElectron } from './ipc.js';

// ---- App state ----
const app = {
  state: createState(STATE.LOOK),
  settings: { opacity: 1.0, scale: 1.0, idleFrequency: 1.0, walkSpeed: 80, paused: false },
  paused: false,
  petCenterX: window.innerWidth / 2,
  petCenterY: window.innerHeight / 2,
  targetAngle: 0,
  displayAngle: 0,
  walking: false,
  walkTargetX: 0,
  walkTargetY: 0,
  walkDirection: 'front',
  walkFrame: 0,
  walkElapsed: 0,
  acting: false,
  currentAction: null,
  actionFrame: 0,
  actionElapsed: 0,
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
}).catch((e) => {
  console.error('[sprite] preload failed:', e);
});

// ---- IPC listeners ----
ipc.onMouseMove(({ x, y }) => {
  if (app.paused) return;
  app.lastMouseMoveAt = Date.now();
  const dx = x - app.petCenterX;
  const dy = y - app.petCenterY;
  let angle = Math.atan2(-dx, -dy) * 180 / Math.PI;
  if (angle < 0) angle += 360;
  app.targetAngle = angle;
});

// Initial position sync
if (isElectron) {
  ipc.getWindowPosition().then((pos) => {
    if (pos) {
      app.petCenterX = pos.x + FRAME_SIZE / 2;
      app.petCenterY = pos.y + FRAME_SIZE / 2;
    }
  }).catch(() => {});
}

// Settings load
ipc.getSettings().then((s) => {
  app.settings = { ...app.settings, ...s };
  applySettings();
}).catch(() => {});

function applySettings() {
  const s = app.settings;
  petContainer.style.opacity = String(s.opacity);
  petContainer.style.transform = `translate(-50%, -50%) scale(${s.scale})`;
}

// ---- Interaction ----
setupInteraction(petContainer, {
  onClick() {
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
    const base = app.targetAngle;
    app.targetAngle = (base + 90) % 360;
    setTimeout(() => { app.targetAngle = (base - 90 + 360) % 360; }, 400);
    setTimeout(() => { app.targetAngle = base; }, 800);
  },
  pace: () => {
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

  // Idle transitions
  if (cur === STATE.LOOK && (Date.now() - app.lastMouseMoveAt) / 1000 > 5) {
    app.state.set(STATE.IDLE);
  }
  if (cur === STATE.IDLE && (Date.now() - app.lastMouseMoveAt) / 1000 < 1) {
    app.state.set(STATE.LOOK);
  }

  // Blink
  if (app.blinkUntil && Date.now() > app.blinkUntil) {
    petContainer.classList.remove('blinking');
    app.blinkUntil = 0;
  }

  updateIdleClass();
  behavior.tick();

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

// ---- Keyboard shortcuts ----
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