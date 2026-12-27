import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { marginWeight } from '../src/shared/margin.js';
import { motifFor } from '../src/poetry/motif.js';
import books from '../data/books.json' with { type: 'json' };

const poems = books
  .flat()
  .flatMap(([, entries]) => entries.map(([n, lines]) => ({ n, k: lines.map((n) => ({ n })) })));
const find = (name) => poems.find((p) => p.n === name || p.n.startsWith(name + '·'));
const samples = {
  'moon-boat': ['静夜思', '宿建德江', '枫桥夜泊', '问刘十九'],
  'high-tower': ['登高', '念奴娇·赤壁怀古', '水调歌头·黄州快哉亭赠张偓佺'],
  'city-gate': ['送友人', '出塞'],
  'garden-pavilion': ['女冠子·蕙花香也', '江南春', '清明'],
  'cottage-hill': ['山居秋暝', '归园田居', '过故人庄'],
  'shizhuzhai-sprig': ['竹里馆', '相思', '江畔独步寻花'],
  'snow-crag': ['江雪', '白雪歌送武判官归京', '逢雪宿芙蓉山主人'],
  'scroll-folio': ['长安古意', '蜀道难', '九歌·湘君'],
};
test('eight subjects and poem-specific details', () => {
  for (const [key, names] of Object.entries(samples))
    for (const name of names) {
      const poem = find(name);
      assert.ok(poem, name);
      assert.equal(motifFor(poem).motif, key, name);
    }
  assert.equal(motifFor(find('竹里馆')).sprig, 'bamboo');
  assert.equal(motifFor(find('静夜思')).lamp, false);
  assert.equal(motifFor(find('蜀道难')).scene, 'snow-crag');
  for (const title of ['枫桥夜泊', '问刘十九', '水调歌头·黄州快哉亭赠张偓佺'])
    assert.equal(motifFor(find(title)).lamp, true);
});
test('the entire edition dispatches and scrolling always clears the page', () => {
  assert.equal(poems.length, 1189);
  for (const p of poems) {
    assert.ok(Object.hasOwn(samples, motifFor(p).motif));
    assert.equal(motifFor(p, 0.01).motif, 'scroll-folio');
    if (p.k.reduce((n, l) => n + l.n.length, 0) >= 140) assert.equal(motifFor(p).motif, 'scroll-folio');
  }
});
test('printing tools have no application or edition dependency', () => {
  for (const path of [
    'poetry/motif',
    'art/knife',
    'art/architecture',
    'art/river-print',
    'art/sprig',
    'art/plate-worker',
  ]) {
    const src = readFileSync(new URL('../src/' + path + '.js', import.meta.url), 'utf8');
    assert.doesNotMatch(
      src,
      /from ['"](?:edition|\.\.\/(?:app|winter|press)\/)|\b(?:document|window|localStorage)\b/,
    );
  }
});

test('all four banks remain visible while a single touching glyph clears the print', () => {
  const field = {
    width: 1536,
    height: 864,
    margin: 82,
    reserve: [620, 135, 1260, 620],
    plate: [112, 310, 610, 681],
  };
  for (const [x, y] of [
    [0, 100],
    [768, 0],
    [1536, 450],
    [800, 864],
  ])
    assert.ok(marginWeight(field, x, y) > 0.9);
  assert.equal(marginWeight(field, 100, 350, 14, 6), 0);
  assert.equal(marginWeight(field, 954, 129, 55, 8), 0);
  assert.equal(marginWeight(field, 710, 319), 0);
  assert.ok(marginWeight(field, 48, 390) > marginWeight(field, 82, 390));
});
