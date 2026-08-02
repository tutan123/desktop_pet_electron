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
    img.onerror = (e) => reject(new Error(`Failed to load ${url}: ${e}`));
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

function applyFrame(el, url, width, height, cols, frameIndex) {
  const col = frameIndex % cols;
  const row = Math.floor(frameIndex / cols);
  el.style.backgroundImage = `url('${url}')`;
  el.style.backgroundSize = `${width}px ${height}px`;
  el.style.backgroundPosition = `${-col * FRAME_SIZE}px ${-row * FRAME_SIZE}px`;
  el.dataset.frame = String(frameIndex);
}

export function setLookFrame(el, frameIndex) {
  if (frameIndex < 0 || frameIndex >= LOOK_SPRITE.totalFrames) return;
  applyFrame(el, LOOK_SPRITE.url, LOOK_SPRITE.width, LOOK_SPRITE.height, LOOK_SPRITE.cols, frameIndex);
}

export function setActionFrame(el, action, frameIndex) {
  if (frameIndex < 0 || frameIndex >= action.totalFrames) return;
  applyFrame(el, action.url, action.width, action.height, action.cols, frameIndex);
}

export function setWalkFrame(el, walk, frameIndex) {
  if (frameIndex < 0 || frameIndex >= walk.totalFrames) return;
  applyFrame(el, walk.url, walk.width, walk.height, walk.cols, frameIndex);
}