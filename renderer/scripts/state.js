// renderer/scripts/state.js
import { STATE } from './config.js';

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