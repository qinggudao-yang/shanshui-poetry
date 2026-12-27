import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { adjacent, capacity, contents } from '../src/poetry/catalogue.js';

const authors = JSON.parse(readFileSync(new URL('../data/books.json', import.meta.url)))
  .flat()
  .map(([n, works]) => ({ n, k: works.map(([n]) => ({ n })) }));

for (const narrow of [false, true]) {
  test('Title order, bands, and ink bounds across the anthology, narrow=' + narrow, () => {
    const per = capacity(narrow);
    assert.equal(per, narrow ? 14 : 28);
    for (const author of authors) {
      const seen = [];
      for (let i = 0; i < author.k.length; i += per) {
        const plan = contents(author, i, narrow);
        assert.equal(plan.pages, Math.ceil(author.k.length / per));
        assert.equal(plan.start, i);
        assert.ok(plan.step >= 42);
        for (const [j, c] of plan.cells.entries()) {
          assert.equal(contents(author, i + j, narrow), plan);
          seen.push(c.work);
          const last = plan.cells[j - 1];
          const width = c.step ?? plan.step;
          if (last && last.y === c.y) {
            assert.ok(Math.abs(last.x - c.x - ((last.step ?? plan.step) + width) / 2) < 0.01);
          } else {
            assert.ok(Math.abs(c.x + width / 2 - plan.right) < 0.01);
            if (last) assert.ok(c.y - last.y > plan.band);
          }
          assert.ok(c.x - width / 2 >= plan.left - 0.01);
          assert.equal(c.lines.join('').replaceAll('·', ''), c.work.n.replaceAll('·', ''));
          const offset = plan.notes ? 0.19 * width : 0;
          assert.ok(offset + (c.lines.length - 1) * 0.59 * c.size + 0.545 * c.size < width / 2, c.work.n);
          for (const [k, t] of c.lines.entries()) {
            assert.ok(t.length);
            const end = 4 + (t.length - 0.45 + 0.34 * k) * c.pitch + 0.545 * c.size;
            assert.ok(end < plan.band, c.work.n);
          }
        }
      }
      assert.deepEqual(seen, author.k, author.n);
    }
  });
}
test('Reading in a loop skips the other open poem and never offers itself', () => {
  const [a, b, c] = authors;
  assert.equal(adjacent([a, b, c], a, -1), c);
  assert.equal(adjacent([a, b, c], a, 1, b), c);
  assert.equal(adjacent([a, b, c], a, -1, c), b);
  assert.equal(adjacent([a, b], a, 1, b), undefined);
  assert.equal(adjacent([a], a, -1), undefined);
});
