import test from 'node:test';
import assert from 'node:assert/strict';
import { nearestEnd, snapStop, stopLimits, zoomStops } from '../src/press/zoom-rule.js';

test('zoom ruler reaches every original stop and separates adjacent handles', () => {
  const last = zoomStops.length - 1;
  assert.deepEqual([zoomStops[0], zoomStops[12], zoomStops[last], last], [42, 100, 1200, 32]);
  for (let i = 0; i < last; i++) {
    assert.ok(zoomStops[i] < zoomStops[i + 1]);
    const adjacent = [i, i + 1];
    assert.equal(nearestEnd(adjacent, i + 0.45), 0);
    assert.equal(nearestEnd(adjacent, i + 0.55), 1);
    assert.equal(snapStop(adjacent, 0, last), i);
    assert.equal(snapStop(adjacent, 1, 0), i + 1);
    assert.equal(snapStop([0, last], 0, i + 0.4), i);
    assert.equal(snapStop([0, last], 1, i + 0.6), i + 1);
  }
});

test('ruler bounds follow the opposite handle, including pointer drags past either edge', () => {
  const range = [10, 22];
  assert.deepEqual(stopLimits(range, 0), [0, 21]);
  assert.deepEqual(stopLimits(range, 1), [11, 32]);
  assert.equal(snapStop(range, 0, -5), 0);
  assert.equal(snapStop(range, 1, 40), 32);
  assert.equal(snapStop(range, 0, 40), 21);
  assert.equal(snapStop(range, 1, -5), 11);
});
