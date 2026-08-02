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
    tick() {
      if (!greeted && ctx.isLooking?.()) {
        greeted = true;
        ctx.ui?.showBubble(greeting(), 3000);
      }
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