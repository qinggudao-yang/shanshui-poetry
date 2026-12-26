import test from 'node:test';
import assert from 'node:assert/strict';
import { WheelStroke, WHEEL_REST, READING_DELAY, followRoll, rollProgress, openingLayers } from '../src/engine/opening.ts';

test('inertial wheel packets extend the same layer lock until the last packet has rested', () => {
  const stroke = new WheelStroke();
  stroke.begin(0);
  assert.ok(stroke.fresh);
  stroke.consume(0);
  for (let t = 25; t <= 900; t += 25) {
    stroke.begin(t);
    assert.ok(stroke.blocked && !stroke.fresh);
  }
  stroke.begin(900 + WHEEL_REST);
  assert.ok(stroke.fresh && !stroke.blocked);
  assert.equal(READING_DELAY, 300);
});

test('a partial roll can be held, reversed and resumed across wheel units', () => {
  const first = rollProgress(0, -120, 0);
  const next = rollProgress(first, -120, 0);
  assert.equal(first, 1 / 3);
  assert.equal(rollProgress(next, 120, 0), first);
  assert.equal(rollProgress(next, -120, 0), 1);
  assert.equal(rollProgress(first, 1, 2), 0);
  assert.equal(rollProgress(0, -3, 1), 0.3);
  let p = 0;
  for (let i = 0; i < 30; i++) p = followRoll(p, first, 1 / 60);
  assert.equal(p, first);
  assert.equal(followRoll(p, first, 90), first);
  const retreat = followRoll(p, 0, 1 / 60);
  assert.ok(retreat < p && retreat > 0);
  assert.ok(followRoll(retreat, 1, 1 / 60) > retreat);
});

test('neighbours give way first, the sky and ink follow, all layers retrace the same path', () => {
  const first = openingLayers(0.18);
  assert.ok(first.space > first.water && first.water > first.sky && first.sky > first.relief);
  const path = Array.from({ length: 101 }, (_, i) => openingLayers(i / 100));
  for (const layer of Object.keys(first)) {
    assert.equal(path[0][layer], 0);
    assert.equal(path[100][layer], 1);
    for (let i = 100; i > 0; i--) {
      assert.ok(path[i][layer] >= path[i - 1][layer]);
      assert.equal(openingLayers(i / 100)[layer], path[i][layer]);
    }
  }
});
