import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { PeriodicPlane, owners, classOf, wheelFactor } from '../src/engine/space.ts';
import { Stage, FrameLoop } from '../src/engine/stage.ts';
import { atlasFits } from '../src/engine/renderer.ts';
import { Catalog } from '../src/engine/content.ts';
import { riverAtlas } from '../src/poetry/rivers.js';

const config = {
  plane: new PeriodicPlane(2640, 1360),
  initial: { x: 1320, y: 680, z: 1 },
  columns: 19,
  rows: 10,
  padding: [225, 115],
  zoom: [0.415, 12],
  maxPixels: 5490000,
};
function world(w = 1600, h = 900) {
  const stage = new Stage(config);
  stage.resize(w, h, 1, w < 740 ? 86 : 103, 3);
  return stage;
}
test('core and render passes never import the application or the edition', () => {
  for (const directory of ['engine', 'render', 'shared']) {
    const root = new URL('../src/' + directory + '/', import.meta.url);
    for (const f of readdirSync(root)) {
      const src = readFileSync(new URL(f, root), 'utf8');
      for (const [_, path] of src.matchAll(/(?:from\s*|import\s*\()\s*['"]([^'"]+)['"]/g)) {
        assert.match(path, /^\.\/(?!\.)|^\.\.\/(?:engine|render|shared)\//, f + ' imports ' + path);
      }
      assert.doesNotMatch(src, /\b(?:EDITION|poetry|addVerseRegions|deep|localStorage|topScene)\b/);
    }
  }
});
test('periods and negative seams are identical in the thirteen regions', () => {
  assert.equal(new Set(owners.map((o) => o.i)).size, 13);
  for (let i = -33; i <= 33; i++)
    for (let j = -31; j <= 31; j++) {
      const p = classOf(i, j);
      assert.equal(p, classOf(i + 3, j + 2));
      assert.equal(p, classOf(i - 2, j + 3));
      const { x, y } = owners[p];
      assert.equal(classOf(x, y), p);
      const a = config.plane.closest(2640 * i + 40, 1360 * j + 12, 0, 0);
      assert.deepEqual(a, { x: x * 2640 + 40, y: y * 1360 + 12 });
    }
});
test('zoom preserves the cursor anchor while interpolating and when clamped', () => {
  for (const [w, h] of [
    [1600, 900],
    [390, 844],
    [3440, 1440],
  ]) {
    const s = world(w, h),
      m = s.motion,
      v = s.view;
    const x = w * 0.32,
      y = h * 0.55;
    const point = { x: m.cam.x + (x - w * 0.5) / v.sx, y: m.cam.y + (y - v.vY) / v.sy };
    const pos = {};
    for (const f of [1.23, 4, 3, 0.1, 0.05, 1.42, 1e3]) {
      s.zoom(x, y, f);
      for (let i = 0; i < 30; i++) {
        s.advance(0.34);
        s.project(point.x, point.y, pos);
        assert.ok(Math.abs(pos.px - x) < 0.06 && Math.abs(pos.py - y) < 0.06);
      }
    }
    assert.equal(m.dest.z, 12);
  }
  for (const mode of [0, 1, 2])
    for (const d of [0.01, 15, 120, 10000]) {
      const f = wheelFactor(mode, d, false);
      assert.ok(Math.abs(f * wheelFactor(mode, -d, false) - 1) < 1e-12);
      assert.ok(f >= Math.exp(-0.2));
    }
});
test('each visible slot is present exactly once across viewport seams', () => {
  const a = world(),
    b = world();
  let seed = 123;
  const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const list = Array.from({ length: 3400 }, () => ({
    x: (rng() * 6 - 3) * 2640,
    y: (rng() * 6 - 3) * 1360,
  }));
  a.grid.rebuild(list);
  for (let i = 0; i < 32; i++) {
    a.motion.cam = { x: (rng() - 0.5) * 50000, y: (rng() - 0.5) * 50000, z: i % 2 ? 12 : 0.415 };
    const candidates = a.candidates(),
      seen = new Set(candidates);
    assert.equal(candidates.length, seen.size);
    const p = {};
    for (const n of list) {
      a.project(n.x, n.y, p);
      if (p.px >= 0 && p.px <= 1600 && p.py >= 0 && p.py <= 900) assert.ok(seen.has(n));
    }
  }
  assert.equal(b.candidates().length, 0);
  assert.deepEqual(b.motion.cam, config.initial);
  a.grid.rebuild([]);
  assert.equal(a.candidates().length, 0);
});
test('a stopped or covered scene consumes no more animation frames', () => {
  const jobs = new Map();
  let id = 0,
    painted = 0;
  const loop = new FrameLoop(
    (fn) => {
      jobs.set(++id, fn);
      return id;
    },
    (id) => jobs.delete(id),
  );
  loop.start(() => ++painted < 2, 0);
  loop.wake();
  loop.wake();
  assert.equal(jobs.size, 1);
  const job = jobs.get(id);
  jobs.delete(id);
  job(16);
  assert.equal(jobs.size, 0);
  loop.wake();
  loop.pause(true);
  loop.wake();
  assert.equal(jobs.size, 0);
  loop.pause(false);
  assert.equal(jobs.size, 1);
  loop.stop();
  assert.equal(jobs.size, 0);
});
test('content can have two positions, with independent paths', () => {
  const c = new Catalog();
  c.define({ id: 'item', kind: 'work', title: 'A' });
  c.place({ id: 'item', content: 'item' });
  c.place({ id: 'nearby', content: 'item', parent: 'item' });
  assert.deepEqual(c.positions('item'), [0, 1]);
  assert.equal(c.slot('nearby'), 1);
  assert.throws(() => c.place({ id: 'nearby', content: 'item' }));
  assert.throws(() => c.place({ id: 'unknown', content: 'detached' }));
});
test('both axes count for texture capacity', () => {
  assert.ok(atlasFits(4096, 3083, 4096));
  assert.ok(!atlasFits(4096, 4272, 4096));
  assert.ok(!atlasFits(6144, 2919, 4096));
});
test('the offline typesetter and map share the same authored curves', () => {
  for (const [w, h] of [
    [2640, 1360],
    [1380, 2640],
  ]) {
    const r = riverAtlas(w, h);
    assert.ok(r.length > 0 && r.every((row) => row.p.length > 2 && row.len > 0));
  }
});
