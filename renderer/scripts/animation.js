// renderer/scripts/animation.js
let rafId = null;
let lastTs = 0;

export function startLoop(onTick) {
  function frame(ts) {
    if (lastTs === 0) lastTs = ts;
    const dt = (ts - lastTs) / 1000;
    lastTs = ts;
    onTick(Math.min(dt, 0.1));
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

export function lerpAngle(current, target, t) {
  let diff = ((target - current + 540) % 360) - 180;
  return ((current + diff * t) % 360 + 360) % 360;
}