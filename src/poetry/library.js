import { MH, MW, portrait } from '../app/session.js';
import { closestPointTo } from '../app/projection.js';
import { EDITION } from 'edition';
import { Catalog } from '../engine/content.ts';
import { cos, hypot, min, rng, sin } from '../shared/math.js';

const signatures = new Map([
  ['李白', 'moonRiver'],
  ['苏轼', 'redCliff'],
  ['杜甫', 'verse8'],
  ['王维', 'pine'],
  ['陶渊明', 'garden'],
  ['辛弃疾', 'lanterns'],
  ['白居易', 'pipa'],
  ['李清照', 'lotus'],
  ['李商隐', 'zither'],
  ['屈原', 'verse6'],
  ['杜牧', 'verse10'],
  ['纳兰性德', 'verse1'],
  ['诗经', 'verse5'],
]);
const catalog = new Catalog();
/** @type {WorldNode[]} */
const N = [];
/** @type {Map<string,WorldNode>} */
const lookup = new Map();
/** @type {AuthorNode[]} */
const domains = [];
/** @type {PoemNode[]} */
const textsInWorld = [];
/** @overload @param {string} uid @param {string} n @param {2} l @param {null} p @param {string} q @returns {AuthorNode} */
/** @overload @param {string} uid @param {string} n @param {1} l @param {AuthorNode} p @returns {PoemNode} */
/** @overload @param {string} uid @param {string} n @param {0} l @param {PoemNode} p @param {string} q @returns {LineNode} */
/** @param {string} uid @param {string} n @param {Tier} l @param {PageNode|null} p */
function create(uid, n, l, p, q = '') {
  catalog.define({ id: uid, kind: ['line', 'work', 'author'][l], title: n });
  const slot = catalog.place({ id: uid, content: uid, parent: p?.uid });
  const a = /** @type {WorldNode} */ ({
    uid,
    tier: l,
    id: slot,
    n,
    l,
    p,
    q,
    d: p ? p.d : domains.length,
    k: /** @type {WorldNode[]} */ ([]),
    rel: /** @type {WorldNode[]} */ ([]),
    x: 0,
    y: 0,
    size: 12,
    ang: 0,
    op: 1,
    px: 0,
    py: 0,
    z: 1,
    sw: 1,
    sh: 1,
    hot: 0,
    // Keep the mutable draw record in one shape for all three tiers. No
    // property additions in the projection, detail or GPU staging loops.
    baseX: 0, baseY: 0, baseSize: 0, baseAng: 0, column: /** @type {number[]|null} */ (null), region: 0,
    keyline: false, lit: 0, wave: 0, carmine: false, vertical: false,
    visibleAt: -1, setAt: 0, fs: 0, detail: 0, alpha: 0, relay: 0,
    vector: false, tile: null, box: /** @type {number[]|null} */ (null), gly: /** @type {AtlasGlyph[]|null} */ (null),
    atlasOffset: 0, atlasRatio: 1, atlasSide: 0,
    rot: 0, _rot: 0, _cos: 1, _sin: 0,
  });
  if (p?.l === 2 && a.l === 1) p.k.push(a);
  if (p?.l === 1 && a.l === 0) p.k.push(a);
  N.push(a);
  if (!lookup.has(n)) lookup.set(n, a);
  return a;
}
/** @param {WorldNode|null} a */
const lineage = (a) => (a ? (a.l === 2 ? a.n : a.l === 1 ? a.p.n : a.p.p.n + '  /  ' + a.p.n) : '');
/** @param {WorldNode} a */
const near = (a) => Array.from(new Set([...a.rel, ...a.k, ...(a.p ? [a.p] : [])]));
/** @param {WorldNode} a */
const cue = (a) => a.why || a.q || a.p?.q || '';
/** @param {WorldNode|null} a */
function coupletPeer(a) {
  if (!a || a.l !== 0) return null;
  const { begin, end } = a.p.units[a.unit];
  return begin === end ? null : a.p.k[a.row === begin ? begin + 1 : begin];
}
function addVerseRegions() {
  const groups = EDITION.books,
    coords = EDITION.layout[portrait ? 1 : 0],
    roll = rng(8326);
  for (const [m, { id, name, works: poems, era }] of groups.entries()) {
    const slots = coords[m];
    let k = 0;
    /** @template {WorldNode} T @param {T} a @returns {T} */
    function placeVerse(a) {
      const [x, y, f, ang, ix, iw] = slots[k++];
      Object.assign(a, {
        baseX: x,
        baseY: y,
        baseSize: f,
        baseAng: ang,
        column: EDITION.vertical[portrait ? 1 : 0][a.id],
        region: m + 1,
        x,
        y,
        size: f,
        ang,
        op: a.l === 2 ? 0.99 : a.l === 1 ? 0.91 + 0.08 * roll() : 0.48 + 0.31 * roll(),
      });
      if (a.l === 2) {
        if (ix == null || iw == null) throw Error('Missing author woodcut coordinates');
        Object.assign(a, { cx: x, cy: y, ix, iy: y, iw, ih: iw * 0.49 });
      }
      return a;
    }
    const d = placeVerse(
      create(
        id,
        name,
        2,
        null,
        poems
          .slice(0, 4)
          .map((p) => p.title)
          .join('　·　'),
      ),
    );
    d.era = era;
    d.art = signatures.get(name); // Remaining authors receive a print after placement.
    domains.push(d);
    for (const { id: wid, title, lines: items, marks, featured: famous, split, ends, prose } of poems) {
      const poem = placeVerse(create(wid, title, 1, d));
      poem.volume = textsInWorld.length;
      if (prose?.length) poem.prose = prose;
      poem.famous = new Set(famous || []);
      poem.split = split || 0;
      poem.units = [];
      let begin = 0;
      for (const end of ends) {
        const q = items
          .slice(begin, end + 1)
          .map((n, k) => n + marks[begin + k])
          .join('');
        poem.units.push({ begin, end, q });
        begin = end + 1;
      }
      poem.q = poem.units[0].q;
      let u = 0;
      poem.lit = 0.5 + 0.5 * cos(poem.x * 0.014 + 2.4 * sin(poem.y * 0.018) + poem.y * 0.009);
      poem.carmine = /绛|红|朱|赤|丹/.test(poem.n);
      textsInWorld.push(poem);
      for (let j = 0; j < items.length; j++) {
        const v = placeVerse(create(wid + '/' + j, items[j], 0, poem, poem.units[u].q));
        // Use part of the reserved 4.2-unit horizontal gutter for small type.
        if (v.size < 11.3) v.size += min(0.43, 2.45 / v.n.length, (11.3 - v.size) * 0.6);
        v.row = j;
        v.unit = u;
        v.end = marks[j];
        v.keyline = poem.famous.has(j);
        v.carmine = /绛|红|朱|赤|丹/.test(v.n);
        v.op = v.size > 15 ? 0.985 : v.keyline ? (v.size >= 12.4 ? 0.946 : 0.71) : 0.36 + v.op * 0.33;
        v.wave = 0.57 + 0.14 * poem.lit + 0.16 * sin(v.id * 77.17);
        if (j === poem.units[u].end) u++;
      }
    }
    if (k !== slots.length) throw Error('诗歌坐标与原文未对齐');
  }
}
// Maximise distance between repeated engravings in the cyclic plane.
function separatePrints() {
  /** @type {AuthorNode[]} */
  const given = [];
  for (const d of domains
    .filter((a) => a.iw)
    .sort((a, b) => +signatures.has(b.n) - Number(signatures.has(a.n)) || b.size - a.size)) {
    if (!signatures.has(d.n)) {
      let score = -1;
      for (let tag of [1, 0, 4, 5, 6, 7, 8, 10, 3]) {
        let near = 1.7,
          cnt = 0;
        const k = 'verse' + tag;
        for (const v of given)
          if (v.art === k) {
            cnt++;
            const p = closestPointTo(v.ix, v.iy, d.ix, d.iy);
            near = min(near, hypot((d.ix - p.x) / MW, (d.iy - p.y) / MH));
          }
        const weight = near - 0.026 * cnt + 0.02 * cos(tag * 37 + d.d);
        if (weight > score) {
          score = weight;
          d.art = k;
        }
      }
    }
    given.push(d);
  }
}

export {
  N,
  addVerseRegions,
  catalog,
  coupletPeer,
  cue,
  domains,
  lineage,
  lookup,
  near,
  separatePrints,
  textsInWorld,
};
