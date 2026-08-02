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

test('setting same state returns false (no-op)', () => {
  const s = createState();
  assert.equal(s.set(STATE.LOOK), false);
});