// All offsets use page units. Every layout contains the whole poem, in order.
// Two registers are used only if both fit; a moving scroll has a single reading axis.
import { createRevision } from '../shared/revision.js';
import { clamp, ease } from '../shared/math.js';
const { min, max, abs } = Math;
const STOP = /[，。；：、？！]/;

/** @param {PoemNode} poem @param {number} from @param {number} to @param {number} inner @param {number} outer @param {number} stanza */
function spacing(poem, from, to, inner, outer, stanza) {
  const gaps = [0];
  for (let i = from + 1; i < to; i++) {
    const d = i === poem.split ? stanza : poem.k[i].unit === poem.k[i - 1].unit ? inner : outer;
    gaps.push(gaps[gaps.length - 1] + d);
  }
  return gaps;
}
/** @param {PoemNode} poem @param {number} start @param {number} end */
function heights(poem, start, end) {
  let h = 1;
  for (let i = start; i < end; i++) h = max(h, poem.k[i].n.length);
  return h;
}

/** @param {PoemNode} poem @param {boolean} narrow @param {number} scale @param {string} face @param {number} faceScale @param {boolean} mini */
function rows(poem, narrow, scale, face, faceScale, mini) {
  const width = mini ? 326 : narrow ? 344 : 560,
    center = narrow || mini ? 0 : 66;
  const top = mini ? -78 : narrow ? -172 : -134,
    bottom = mini ? 80 : narrow ? 233 : 202;
  const height = bottom - top;
  const gap = spacing(poem, 0, poem.k.length, 1, 1.17, 1.62);
  const em = min(
    (mini ? 19 : narrow ? 29 : 36) * scale,
    (width - 12) / (heights(poem, 0, poem.k.length) + 1) / max(1, faceScale),
  );
  const fit = height / (1.48 * gap[gap.length - 1] + 1.26);
  const size = fit >= em * 0.69 ? min(em, fit) : em;
  const leading = size * (face === 'hand' ? 1.64 : 1.76);
  const step = size <= fit ? min(leading, (height - size * 1.26) / max(1, gap[gap.length - 1])) : leading;
  const length = step * gap[gap.length - 1];
  const limit = max(0, length + 2.16 * size - height);
  const overflow = size > fit ? limit : 0;
  const y0 = overflow ? top + size * 1.08 : (top + bottom - length) / 2;
  const cells = gap.map((g, i) => ({ i, x: center, y: y0 + g * step, len: poem.k[i].n.length }));
  const half = min(width / 2, (heights(poem, 0, cells.length) + 1) * size * faceScale * 0.5 + 32);
  return {
    vertical: /** @type {const} */ (false),
    mini,
    size,
    step,
    cells,
    limit: overflow,
    width,
    center,
    left: center - half,
    right: center + half,
    top: overflow ? top : y0 - size * 0.62,
    bottom: overflow ? bottom : y0 + length + size * 0.62,
  };
}

/** @param {PoemNode} poem @param {boolean} narrow @param {number} scale @param {string} face */
function columns(poem, narrow, scale, face) {
  const n = poem.k.length,
    short = n <= 4;
  const longest = heights(poem, 0, n);
  const regular = n <= 8 && !poem.split && !(n % 2) && poem.k.every((a) => a.n.length === longest);
  const letter =
    {
      hand: -0.018,
      mao: -0.015,
      script: -0.008,
      qiji: 0.012,
      zhen: 0.016,
      heavy: 0.026,
      kai: 0.012,
      noto: 0.022,
      wei: 0.014,
      song: 0.008,
    }[face] || 0;
  const rightBound = narrow ? 79 : 331;
  const fullWidth = narrow
    ? min(263, 243 + 12 * scale)
    : n <= 12
      ? 594
      : n <= 26
        ? 665
        : scale <= 0.75
          ? 846
          : 758;
  const maxHeight = narrow ? 484 : 434;
  const center = narrow ? -33 : -20;
  const gap = max(narrow ? 28 : 26, 0.8 * (narrow ? 25 : 28) * scale);
  const desired = (narrow ? (short ? 30 : 27) : short ? 41 : n <= 8 ? 36 : 32) * scale;
  const minEm = (narrow ? 19 : 20) * scale;
  /** @param {number} a @param {number} b */
  function register(a, b) {
    const offsets = spacing(poem, a, b, 1, regular ? 1.3 : 1.18, 1.64);
    return { from: a, to: b, offsets, span: offsets[offsets.length - 1], len: heights(poem, a, b) };
  }
  /** @param {Band[]} bands */
  function measure(bands) {
    const single = bands.length === 1;
    const advance = clamp((short ? 1.25 : single ? 1.21 : 1.17) + letter, 1.15, 1.26);
    const span = max(...bands.map((b) => b.span));
    const h = bands.reduce((sum, b) => sum + (b.len - 1) * advance + 1, 0);
    const em = min(
      single ? desired : (narrow ? 25 : 28) * scale,
      (maxHeight - (single ? 0 : gap)) / h,
      fullWidth / (span * 1.35 + 1.42),
    );
    return { bands, em, span, advance, h };
  }
  const one = measure([register(0, n)]);
  let chosen = one;
  const split = poem.split;
  if (n >= (narrow ? 7 : 9) || (split && n >= 6)) {
    // A complete stanza or sentence is never cut between the two registers.
    let best = 0,
      pair;
    for (let cut = 2; cut < n - 1; cut++) {
      if (cut !== split && poem.k[cut - 1].unit === poem.k[cut].unit) continue;
      const option = measure([register(0, cut), register(cut, n)]);
      const score = option.em * (1 - (0.24 * abs(2 * cut - n)) / n + (cut === split ? 0.13 : 0));
      if (score > best) {
        best = score;
        pair = option;
      }
    }
    if (
      pair &&
      pair.em >= minEm &&
      (one.em < minEm ||
        pair.em > one.em * 1.12 ||
        (split && pair.bands[0].to === split && pair.em >= one.em * 0.84))
    )
      chosen = pair;
  }
  // For long poems the drawing retreats to the shore. Text never shrinks
  // to fit an arbitrary number of leaves. The end of the roll is reachable.
  const flow = chosen.em < minEm;
  if (flow) chosen = one;
  const { bands, em, span, advance, h } = chosen;
  const size = flow ? min(desired, maxHeight / h) : em;
  const pitch = size * advance;
  const leading = size * (short ? 1.96 : bands.length > 1 ? 1.68 : 1.76) * (1 + letter);
  const step = flow ? leading : min(leading, (fullWidth - 1.42 * size) / max(1, span));
  const width = span * step;
  const origin = narrow ? -58 : short ? 96 : n <= 8 ? 54 : 20;
  let right = flow
    ? rightBound - 1.12 * size
    : min(narrow ? 51 : 292, rightBound - 0.84 * size, origin + width / 2);
  const left = flow ? (narrow ? -190 : -418) : right - width - size * 0.66;
  const bound = flow ? rightBound : right + size * 0.8;
  const limit = flow ? max(0, left + 1.12 * size + width - right) : 0;
  if (flow && !limit) right = (rightBound + left + width) / 2;
  const height = h * size + (bands.length - 1) * gap;
  const top = center - height / 2;
  const cells = [];
  let y = top + size / 2,
    divider;
  for (const b of bands) {
    for (let i = b.from; i < b.to; i++)
      cells.push({ i, x: right - step * b.offsets[i - b.from], y, len: poem.k[i].n.length });
    if (b !== bands.at(-1)) {
      y += pitch * (b.len - 1) + size + gap;
      divider = { left: right - width - size * 0.5, right: right + size * 0.5, y: y - (gap + size) / 2 };
    }
  }
  return {
    vertical: /** @type {const} */ (true),
    cells,
    size,
    step,
    pitch,
    colW: min(0.96 * step, 1.62 * size),
    top,
    bottom: top + height,
    left,
    right: bound,
    limit,
    divider,
  };
}

// The key is part of saved reading positions. Serialize the original fields
// only on a change, keeping both old saves and the per-poem plan cache valid.
export function createReadingKey() {
  const revision = createRevision();
  let last = -1, key = '';
  /** @type {(...fields: (string|number|boolean)[]) => string} */
  const readingKey = function () {
    const current = Reflect.apply(revision, null, arguments);
    if (current !== last) {
      key = Array.prototype.join.call(arguments, '/');
      last = current;
    }
    return key;
  };
  return readingKey;
}

/** @param {PoemNode} poem @param {boolean} narrow @param {number} scale @param {number} faceScale @param {boolean} mini */
function proseRows(poem, narrow, scale, faceScale, mini) {
  const width = mini ? 326 : narrow ? 344 : 560,
    left = mini ? -150 : narrow ? -156 : -214,
    top = mini ? -78 : narrow ? -150 : -118,
    bottom = mini ? 80 : narrow ? 233 : 214;
  const size = min((mini ? 16 : narrow ? 20 : 24) * scale, (width - 16) / (12 * max(1, faceScale)));
  const step = size * 1.72;
  const budget = Math.max(8, Math.floor((width - 12) / (size * faceScale)));
  /** @type {Cell[]} */
  const cells = [];
  let y = 0;
  for (const paragraph of poem.prose ?? []) {
    let line = '';
    const flush = () => {
      if (!line) return;
      cells.push({ i: 0, x: left, y, len: line.length, text: line });
      y += step;
      line = '';
    };
    for (const ch of paragraph) {
      if (/\s/.test(ch)) continue;
      if (line.length >= budget && !STOP.test(ch)) flush();
      line += ch;
    }
    flush();
    y += step * 0.38;
  }
  const height = bottom - top;
  const length = Math.max(step, y);
  const limit = Math.max(0, length - height);
  const y0 = limit ? top + size : (top + bottom - length) / 2;
  for (const cell of cells) cell.y += y0;
  return {
    vertical: /** @type {const} */ (false),
    mini,
    size,
    step,
    cells,
    limit,
    width,
    center: left + width / 2,
    left,
    right: left + width,
    top: limit ? top : y0 - size * 0.62,
    bottom: limit ? bottom : y0 + length + size * 0.62,
  };
}

const compactKey = createReadingKey();
/** @param {PoemNode} poem @param {boolean} narrow @param {boolean} vertical */
export function planReading(
  poem,
  narrow,
  vertical,
  percent = 100,
  face = 'fang',
  faceScale = 1.02,
  mini = false,
) {
  /** @type {Map<string,ReadingPlan>} */
  const cache = (poem.readingPlans ??= new Map());
  const key = compactKey(narrow, vertical, percent, face, faceScale, mini);
  const cached = cache.get(key);
  if (cached && !cached.lines) return cached;
  /** @type {CompactPlan} */
  const plan = Object.assign(
    poem.prose?.length
      ? proseRows(poem, narrow, percent / 100, faceScale, mini)
      : vertical && !mini
        ? columns(poem, narrow, percent / 100, face)
        : rows(poem, narrow, percent / 100, face, faceScale, mini),
    { key },
  );
  const oldest = cache.size >= 12 ? cache.keys().next().value : undefined;
  if (oldest !== undefined) cache.delete(oldest);
  cache.set(key, plan);
  return plan;
}

/** @param {ReadingPlan} plan @param {number} index */
export function offsetAt(plan, index) {
  const c = plan.cells[index];
  if (!plan.limit || !c) return 0;
  return clamp(
    plan.vertical ? (plan.right + plan.left) / 2 - c.x : c.y - (plan.top + plan.bottom) / 2,
    0,
    plan.limit,
  );
}
/** @param {ReadingPlan} plan @param {number} offset */
export function lineAt(plan, offset) {
  if (offset <= 0.01) return 0;
  if (offset >= plan.limit - 0.01) return plan.cells.length - 1;
  let best = 0,
    score = Infinity;
  for (const c of plan.cells) {
    const d = abs(
      plan.vertical
        ? c.x + offset - (plan.left + plan.right) / 2
        : c.y - offset - (plan.top + plan.bottom) / 2,
    );
    if (d < score) {
      score = d;
      best = c.i;
    }
  }
  return best;
}
// Use one geometry for drawing, clicks and scroll capture. Fade only the
// entering/leaving margin, never the other lines of a couplet.
/** @overload @param {InkLayout} plan @param {number} offset @returns {(BodySlot & SlotMetrics)[]} */
/** @overload @param {ReadingPlan} plan @param {number} offset @returns {Cell[]} */
/** @param {ReadingPlan} plan @param {number} offset */
export function visibleCells(plan, offset) {
  const runs = plan.runs ?? plan.cells;
  if (!plan.limit) return runs;
  const { vertical, left, right, top, bottom, size } = plan;
  const cells = [];
  for (const c of runs) {
    const x = vertical ? c.x + offset : c.x,
      y = vertical ? c.y : c.y - offset;
    const gap = vertical ? min(x - left, right - x) : min(y - top, bottom - y);
    if (gap < size * 0.15) continue;
    const opacity = ease((gap / size - 0.15) / (plan.lines ? 0.46 : 0.87));
    cells.push({ ...c, x, y, opacity });
  }
  return cells;
}
