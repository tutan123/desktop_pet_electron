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

test('getFrameForAngle: wraps negative (-90 -> 270 left)', () => {
  // -90 normalizes to 270 (cat's left side), which is frame 25
  assert.equal(getFrameForAngle(-90), 25);
});

test('getFrameForAngle: 45 degrees returns upper-right frame', () => {
  assert.equal(getFrameForAngle(45), 75);
});

test('getFrameForAngle: picks closest key near boundary', () => {
  // 22.5 should match exactly the 22.5 key
  assert.equal(getFrameForAngle(22.5), 78);
  // 11 should match the 0 key (closest)
  assert.equal(getFrameForAngle(11), 9);
});