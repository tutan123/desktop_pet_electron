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
export const MOVE_SPEED = 80;
export const ARRIVAL_THRESHOLD = 5;

export const TARGET_FPS = 60;
export const FRAME_MS = 1000 / TARGET_FPS;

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

export const ANGLE_LERP = 0.2;

export const STATE = Object.freeze({
  IDLE: 'IDLE',
  LOOK: 'LOOK',
  WALK: 'WALK',
  ACT:  'ACT'
});