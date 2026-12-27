import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTerrain, field, makeTooth } from '../src/poetry/terrain.js';
import { register, weigh } from '../src/poetry/register.js';
import { packLabels } from '../src/render/small-type.js';
import { pressIndex, readingCue } from '../src/poetry/cadence.js';
import { specimen } from '../src/poetry/specimens.js';
import { THEMES } from '../src/poetry/palettes.js';
import { scoreReaches, brushGroups } from '../src/poetry/reaches.js';

test('small-type sheets retain a centred one-em advance in both directions, including a sheet break', () => {
  const runs = Array.from({ length: 2304 }, () => ({ tier: 0, gly: Array(11).fill({ ratio: 1.3 }) }));
  const skip = [
    { tier: 2, gly: runs[0].gly },
    { tier: 0, gly: [] },
    { tier: 1, gly: Array(192).fill({ ratio: 1.3 }) },
  ];
  for (const vertical of [true, false]) {
    let sheet = 0;
    const marks = [];
    const labels = packLabels(
      [...skip, ...runs],
      vertical,
      (limit) => ({ num: ++sheet, limit }),
      (s, f, x, y, size) => marks.push([s, x + size / 2, y + size / 2]),
    );
    assert.ok(sheet > 1);
    assert.equal(labels.size, runs.length);
    for (const [i, a] of runs.entries()) {
      const { surface, x, y, w, h } = labels.get(a);
      assert.ok(x >= 0 && y >= 0 && x + w <= surface.limit && y + h <= surface.limit);
      for (let j = 0; j < a.gly.length; j++) {
        const [g, u, v] = marks[11 * i + j];
        assert.equal(g, surface);
        assert.ok(Math.abs(u - x - w / 2 - (vertical ? 0 : (j - 5) * 8)) < 1e-6);
        assert.ok(Math.abs(v - y - h / 2 - (vertical ? (j - 5) * 8 : 0)) < 1e-6);
      }
    }
  }
});
const W = 2640,
  H = 1360;
test('the same period retains local tones and never attenuates an author', () => {
  function readings(dx, dy) {
    const a = { ...author, x: -66 + dx, y: 73 + dy };
    const title = { id: 1, n: '静夜思', l: 1, lit: 0.84, x: a.x + 21, y: a.y + 18, size: 18, op: 0.95 };
    const line = { id: 2, n: '床前明月光', l: 0, p: title, x: a.x + 41, y: a.y + 37, size: 12, op: 0.71 };
    const marked = { ...line, id: 3, keyline: true };
    return pressIndex([a, title, line, marked], W, H);
  }
  const weights = readings(0, 0);
  assert.equal(weights[0], 0);
  assert.ok(weights[1] > 0 && weights[1] < weights[3] && weights[3] < weights[2] && weights[2] < 1);
  for (const [u, v] of [
    [3, 2],
    [-2, 3],
  ])
    assert.deepEqual(readings(u * W, v * H), weights);
});
test('title and featured half-lines share a single real couplet, even away from the opening', () => {
  const p = {
    l: 1,
    units: [
      { begin: 0, end: 1, q: '日照香炉生紫烟，遥看瀑布挂前川。' },
      { begin: 2, end: 3, q: '飞流直下三千尺，疑是银河落九天。' },
    ],
  };
  p.k = [0, 0, 1, 1].map((unit, i) => ({ l: 0, p, unit, keyline: i === 2 }));
  assert.equal(readingCue(author), null);
  assert.equal(readingCue(p), p.units[1]);
  assert.equal(readingCue(p.k[3]), readingCue(p.k[2]));
  assert.equal(readingCue(p.k[1]), p.units[0]);
  p.k[2].keyline = false;
  assert.equal(readingCue(p), p.units[0]);
});
test('theme previews have distinct drawings even when colour and lighting are removed', () => {
  const themes = Object.values(THEMES);
  const drawings = themes.map((t) =>
    specimen(t)
      .match(/class="proof-drawing">([\s\S]+?)<\/g>/)[1]
      .replace(/#[a-f0-9]+/gi, ''),
  );
  assert.equal(new Set(drawings).size, themes.length);
});
function bend(dx = 0, dy = 0) {
  return {
    kind: 1,
    idx: 0,
    p: Array.from({ length: 81 }, (_, j) => ({
      x: 128 * Math.cos(j * 0.04) + dx,
      y: 128 * Math.sin(j * 0.04) + dy,
      w: 58,
      s: j * 5.12,
      t: j / 80,
      nx: -Math.cos(j * 0.04),
      ny: -Math.sin(j * 0.04),
    })),
  };
}
const author = { id: 0, n: '李白', l: 2, x: -40, y: 0, size: 72, op: 0.99 };

test('water, both banks, ink density and painted passages share both oblique periods', () => {
  const base = buildTerrain(W, H, [bend()], [author], 256);
  const local = register(W, H, [author]);
  for (const [u, v] of [
    [3, 2],
    [-2, 3],
    [-1, -5],
  ]) {
    const dx = u * W,
      dy = v * H;
    const person = { ...author, x: author.x + dx, y: author.y + dy };
    const tile = buildTerrain(W, H, [bend(dx, dy)], [person], 256);
    assert.ok(Buffer.from(tile.bytes).equals(Buffer.from(base.bytes)));
    assert.ok(Buffer.from(register(W, H, [person]).bytes).equals(Buffer.from(local.bytes)));
  }
  assert.throws(() => field(W, H, 300), /power of two/);
  for (let i = 0; i < 4; i++) assert.ok(base.bytes.some((v, j) => j % 4 === i && v > 0));
});

test('layout and the ink actually printed affect density, without moving a bank', () => {
  const atlas = { width: 4, mask: Uint8Array.from([255, 10, 0, 0, 255, 255, 0, 0]) };
  const light = { ...author, gly: [{ x: 2, y: 0, cell: 2, sz: 2 }] };
  const dark = { ...author, gly: [{ x: 0, y: 0, cell: 2, sz: 2 }] };
  const a = weigh([light], atlas),
    b = weigh([dark], atlas);
  assert.ok(a[0] < b[0]);
  assert.equal(weigh([dark], null)[0], 1);
  const x = buildTerrain(W, H, [bend()], [light], 256, a);
  const y = buildTerrain(W, H, [bend()], [dark], 256, b);
  const z = buildTerrain(W, H, [bend()], [{ ...dark, vertical: true }], 256, b);
  let more = false,
    turned = false;
  for (let i = 0; i < x.bytes.length; i++) {
    if (i % 4 === 1) {
      more ||= x.bytes[i] < y.bytes[i];
      turned ||= y.bytes[i] !== z.bytes[i];
    } else {
      assert.equal(x.bytes[i], y.bytes[i]);
      assert.equal(y.bytes[i], z.bytes[i]);
    }
  }
  assert.ok(more && turned);
});

test('brushwork is deterministic with tapered ends and a conservative culling radius', () => {
  const points = bend();
  const score = scoreReaches(points);
  assert.ok(score.every(Number.isFinite));
  assert.equal(score.length, points.p.length * 3);
  const groups = brushGroups(points);
  assert.deepEqual(groups, brushGroups(points));
  assert.deepEqual(new Set(groups.map((b) => b.kind)), new Set(['pool', 'glint', 'fold']));
  for (const group of groups)
    for (const { data } of group.strokes) {
      assert.ok(data.every(Number.isFinite));
      assert.equal(data[2], 0);
      assert.equal(data[data.length - 3], 0);
      for (let i = 0; i < data.length; i += 5) {
        assert.ok(Math.hypot(data[i], data[i + 1]) + 0.32 * group.span <= group.radius);
      }
    }
  assert.ok(Buffer.from(makeTooth().bytes).equals(Buffer.from(makeTooth().bytes)));
});
