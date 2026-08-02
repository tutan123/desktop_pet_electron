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
    if (window.electronAPI?.getWindowPosition) {
      const pos = await window.electronAPI.getWindowPosition();
      if (pos) { windowStartX = pos.x; windowStartY = pos.y; }
    }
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