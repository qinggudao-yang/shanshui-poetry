import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planReading, lineAt, offsetAt, visibleCells } from '../src/poetry/verse-layout.js';

const data = (name) => JSON.parse(readFileSync(new URL('../data/' + name + '.json', import.meta.url)));
const marks = data('breaks');
const works = data('books')
  .flat()
  .flatMap(([, works]) => works)
  .map(([title, lines, , split], idx) => {
    const units = marks[idx][1].map((end, i, ends) => ({ begin: i ? ends[i - 1] + 1 : 0, end }));
    return { title, k: lines.map((n, i) => ({ n, unit: units.findIndex((u) => u.end >= i) })), units, split };
  });

for (const narrow of [false, true]) {
  test('all works maintain their order and fit ' + (narrow ? 'narrow' : 'wide') + ' paper', (t) => {
    let whole = 0,
      smallest = Infinity;
    for (const p of works) {
      const v = planReading(p, narrow, true);
      if (!v.limit) whole++;
      smallest = Math.min(smallest, v.size);
      assert.ok(v.size >= (narrow ? 19 : 20), p.title);
      assert.ok(v.pitch >= v.size * 1.15 && v.pitch <= v.size * 1.26);
      assert.ok(v.cells.length === p.k.length, p.title);
      if (v.divider) {
        assert.equal(v.limit, 0);
        const i = v.cells.findIndex((c) => c.y > v.divider.y);
        assert.ok(i === p.split || p.k[i - 1].unit !== p.k[i].unit, p.title);
      }
    }
    t.diagnostic(whole + ' of ' + works.length + ' fit on one surface. Minimum type ' + smallest.toFixed(2));
  });
}

test('only the empty space between groups expands at a couplet or stanza break', () => {
  const p = works.find((p) => p.title === '静夜思');
  for (const narrow of [false, true]) {
    const [a, b, c] = planReading(p, narrow, true).cells;
    assert.ok(b.x - c.x > a.x - b.x);
  }
  const ci = works.find((p) => p.title === '念奴娇·赤壁怀古');
  const v = planReading(ci, false, true);
  assert.ok(v.cells[ci.split - 1].y < v.divider.y && v.cells[ci.split].y > v.divider.y);
});

test('every phrase is reachable at full ink across directions, faces and sizes', () => {
  for (const poem of works)
    for (const narrow of [false, true])
      for (const vertical of [true, false])
        for (const pct of [75, 90, 100, 105, 110, 125, 135])
          for (const [name, em] of [
            ['hand', 1.09],
            ['noto', 0.955],
          ]) {
            const v = planReading(poem, narrow, vertical, pct, name, em);
            const msg = [poem.title, narrow, vertical, pct, name].join(' ');
            assert.equal(v.cells.length, poem.k.length, msg);
            assert.ok(v.limit >= 0 && Number.isFinite(v.limit), msg);
            if (vertical && !narrow && pct === 75) assert.equal(v.limit, 0, msg);
            assert.equal(offsetAt(v, 0), 0, msg);
            assert.equal(offsetAt(v, poem.k.length - 1), v.limit, msg);
            for (const [i, c] of v.cells.entries()) {
              assert.equal(c.i, i, msg);
              const at = offsetAt(v, i);
              assert.ok(at >= 0 && at <= v.limit, msg);
              if (v.limit) {
                const visible = visibleCells(v, at);
                const full = visible.find((cell) => cell.i === i);
                assert.ok(full && full.opacity === 1, msg);
                if (at > 0 && at < v.limit) assert.equal(lineAt(v, at), i, msg);
              }
              const prev = v.cells[i - 1];
              if (vertical) {
                assert.ok(c.y - v.size * 0.55 >= (narrow ? -281 : -244), msg);
                assert.ok(c.y + (c.len - 1) * v.pitch + v.size * 0.61 <= (narrow ? 216 : 204), msg);
                assert.ok(c.x + at - v.size * 0.55 > (narrow ? -196 : -555), msg);
                assert.ok(c.x + at + v.size * 0.8 <= (narrow ? 80 : 332), msg);
                if (prev && prev.y === c.y) {
                  assert.ok(prev.x - c.x >= v.colW, msg);
                  assert.ok(prev.x - c.x >= 1.34 * v.size, msg);
                }
                if (prev && c.y !== prev.y)
                  assert.ok(c.y - prev.y - (prev.len - 1) * v.pitch > v.pitch * 1.45, msg);
              } else {
                assert.ok((c.len + 1) * v.size * em < v.width, msg);
                assert.ok(c.y - at - v.size * 0.56 >= (narrow ? -173 : -135), msg);
                assert.ok(c.y - at + v.size * 0.56 <= (narrow ? 234 : 203), msg);
                if (prev) assert.ok(c.y - prev.y > v.size * 1.46, msg);
              }
            }
          }
});

test('offsets move continuously, with no wrap at either end', () => {
  const poem = works.find((p) => p.title === '长安古意');
  for (const vertical of [false, true]) {
    const v = planReading(poem, false, vertical);
    assert.ok(v.limit > 0 && v.cells.length === 68);
    const a = visibleCells(v, 0),
      b = visibleCells(v, 3);
    assert.equal(a[0].i, 0);
    assert.equal(b[0].i, 0);
    assert.equal(vertical ? b[0].x - a[0].x : a[0].y - b[0].y, 3);
    assert.equal(visibleCells(v, v.limit).at(-1).i, 67);
    assert.equal(lineAt(v, v.limit), 67);
  }
});

test('legacy reading positions open in the right part of the scroll', async () => {
  const { legacyLine } = await import('../src/poetry/legacy-position.js');
  const poem = works.find((p) => p.title === '长安古意');
  assert.equal(legacyLine(poem, 2, 67, false, true, 100), 67);
  assert.ok(legacyLine(poem, 2, -1, false, true, 100) > 40);
  assert.equal(legacyLine(poem, -1, 37, false, true, 100), 37);
});
