import { detailOnset } from '../shared/geometry.js';
import { invalidateStyle, invalidateLayout } from '../app/invalidation.js';
import { clamp, abs, ease, mix } from '../shared/math.js';
import { motion, MW, MH, preferences, pointerState, stage, loop, $, drift } from '../app/session.js';
import { N } from '../edition/library.js';
import { composeAtlas } from './packing.js';
import { pressIndex, atlasRank } from '../edition/cadence.js';
import { deep, mounted } from '../app/depth-state.js';
import { setHover } from '../app/hover.js';
/** @type {Float32Array} */
let pressure;
export {
  pressure,
  atlasConfig,
  atlasState,
  nearbyLevel,
  atlasPatternX,
  atlasIndex,
  atlasTick,
  atlasPreload,
  setAtlas,
};
// The registration of every author, the book itself and the topology are fixed.
// The view may ask for a different distribution of the ink around those anchors.
const atlasConfig = { mask: 15, ranges: Array.from({ length: 4 }, () => [42, 1200]) };
const atlasState = {
  mask: 15,
  cache: /** @type {Map<number,AtlasLayout>} */ (new Map()),
  vertical: false,
  ready: false,
  z: NaN,
  fade: /** @type {AtlasFade|null} */ (null),
  raise: 0,
  pixelLimit: Infinity,
  detailLimit: Infinity,
  weights: [1, 1, 1, 1],
  flow: 1,
  scheduled: /** @type {Set<number>} */ (new Set()),
  warm: false,
};

/** @param {number} z */
function atlasVisible(z) {
  const pc = clamp(z * 100, 42, 1200);
  let visible = 0;
  for (let i = 0; i < 4; i++) {
    const bit = 1 << i;
    if (!(atlasConfig.mask & bit)) continue;
    const [lo, hi] = atlasConfig.ranges[i];
    if (pc >= lo - 1e-6 && pc <= hi + 1e-6) visible |= bit;
  }
  return visible;
}
// Deliberately empty zoom intervals belong to the reader. Offer one gesture
// back to the nearest active interval rather than overriding their switches.
function nearbyLevel() {
  const pc = motion.dest.z * 100;
  let dist = Infinity,
    target = null;
  for (let i = 0; i < 4; i++)
    if (atlasConfig.mask & (1 << i)) {
      const [lo, hi] = atlasConfig.ranges[i];
      const start = Math.max(lo, stage.view.minimumZoom * 100), end = Math.min(hi, 1200);
      if (start > end) continue;
      const z = clamp(pc, start, end),
        d = abs(Math.log(z / pc));
      if (d < dist) {
        dist = d;
        target = z;
      }
    }
  return target;
}
/** @param {number} mask @param {boolean} vertical */
function atlasLayout(mask, vertical) {
  const store = atlasState.cache,
    key = mask + (vertical ? 16 : 0);
  const cached = store.get(key);
  if (cached) return cached;
  let data;
  if (mask === 15) {
    // Preserve even the sub-pixel precision of the book's original layout.
    data = new Float64Array(3 * N.length);
    for (const a of N) {
      const j = 3 * a.id;
      data[j] = a.baseX + (vertical ? a.column[0] : 0);
      data[j + 1] = a.baseY + (vertical ? a.column[1] : 0);
      data[j + 2] = vertical ? a.column[2] : a.baseSize;
    }
  } else data = composeAtlas(mask, vertical);
  const layout = { data, pressure: pressIndex(N, MW, MH, mask, data) };
  store.set(key, layout);
  return layout;
}
function atlasPreload() {
  if (!atlasState.ready) return;
  const queue = atlasState.scheduled;
  const dir = preferences.mapVertical ? 16 : 0;
  /** @param {number} m */
  const add = (m) => {
    if (!atlasState.cache.has(dir + m)) queue.add(dir + m);
  };
  // The thresholds are a short list, so we can warm adjacent configurations too.
  for (const [lo, hi] of atlasConfig.ranges) {
    if (lo > 42) {
      add(atlasVisible(lo * 0.00999));
      add(atlasVisible(lo * 0.01001));
    }
    if (hi < 1200) {
      add(atlasVisible(hi * 0.00999));
      add(atlasVisible(hi * 0.01001));
    }
  }
  for (const m of [3, 5, 13]) add(m);
  if (!queue.size || atlasState.warm) return;
  atlasState.warm = true;
  const next = () => {
    if (!queue.size) {
      atlasState.warm = false;
      return;
    }
    const f = () => {
      if (
        !atlasState.fade &&
        !pointerState.drag &&
        !drift.active &&
        !deep.box &&
        motion.now > motion.moveUntil + 230
      ) {
        const k = queue.values().next().value;
        if (k !== undefined) {
          queue.delete(k);
          atlasLayout(k & 15, k >= 16);
        }
      } else if (deep.box) {
        queue.clear();
      } else {
        setTimeout(next, 190);
        return;
      }
      next();
    };
    if (typeof window.requestIdleCallback === 'function') requestIdleCallback(f, { timeout: 570 });
    else setTimeout(f, 260);
  };
  next();
}
/** @param {AuthorNode} author */
function atlasPatternX(author) {
  const v = author.vertical;
  const gain = author.size - (v ? author.column[2] : author.baseSize);
  return author.ix + Math.sign(author.ix - author.x) * gain * (v ? 1.14 : author.n.length) * 0.53;
}
/** @param {number} mask */
function atlasFlow(mask) {
  return mask === 15 ? 1 : mask === 1 ? 1.084 : !(mask & 12) ? 1.04 : mask & 8 ? 0.94 : 0.976;
}
/** @param {number} mask @param {AtlasLayout} layout */
function atlasFinal(mask, layout) {
  const data = layout.data,
    state = atlasState;
  state.fade = null;
  state.mask = mask;
  for (let i = 0; i < 4; i++) state.weights[i] = (mask >> i) & 1;
  state.pixelLimit = state.detailLimit = Infinity;
  state.flow = atlasFlow(mask);
  state.raise = mask === 8 ? 0.27 : mask === 9 ? 0.21 : 0;
  for (const a of N) {
    const j = 3 * a.id;
    a.x = data[j];
    a.y = data[j + 1];
    a.size = data[j + 2];
    if (a.size > 0 && (mask & (1 << atlasRank(a)))) {
      state.pixelLimit = Math.min(state.pixelLimit, a.box[4] * 1.05 / a.size);
      if (a.l) {
        const onset = detailOnset(a.l, a.n.length);
        state.detailLimit = Math.min(state.detailLimit, onset / a.size);
      }
    }
    a.pressure = layout.pressure[a.id] || 0;
    a.setAt = 0;
  }
  stage.grid.rebuild(N, a => {
    // Cover the inverse lens (minimum radial slope .772), rotation and hot type.
    const along = a.size * a.n.length, across = a.size * 1.13;
    const w = a.vertical ? across : along, h = a.vertical ? along : across;
    return [.88 * (w + Math.abs(a.ang) * h), .88 * (h + Math.abs(a.ang) * w)];
  });
  // Pressure belongs to this exact layout. Never count ink the reader hid.
  pressure = layout.pressure;
  invalidateLayout();
}
function atlasIndex() {
  const s = atlasState;
  s.ready = true;
  s.vertical = preferences.mapVertical;
  s.z = motion.cam.z;
  const mask = atlasVisible(s.z);
  atlasFinal(mask, atlasLayout(mask, s.vertical));
}
/** @param {number} mask */
function atlasSwitch(mask, immediate = false) {
  const s = atlasState,
    layout = atlasLayout(mask, s.vertical);
  if (pointerState.hover) setHover(null);
  if (immediate || preferences.paused) {
    atlasFinal(mask, layout);
    return;
  }
  // A second choice takes the positions actually on screen as its origin.
  // Hide departing layers where they were. Open new ones from their own neighbourhood.
  const from = new Float64Array(N.length * 3),
    to = layout.data;
  for (const a of N) {
    const j = a.id * 3,
      rank = atlasRank(a);
    if (s.weights[rank] === 0) {
      from[j] = to[j] + (a.x - to[j]) * 0.12;
      from[j + 1] = to[j + 1] + (a.y - to[j + 1]) * 0.12;
      from[j + 2] = to[j + 2] * 0.93;
    } else {
      from[j] = a.x;
      from[j + 1] = a.y;
      from[j + 2] = a.size;
    }
  }
  s.mask = mask;
  s.fade = {
    origin: from,
    oldInk: pressure,
    layout,
    weights: s.weights.slice(),
    flow: s.flow,
    raise: s.raise,
    start: performance.now(),
  };
  pressure = pressure.slice();
  invalidateStyle();
}
/** @param {number} mask @param {number[][]} ranges */
function setAtlas(mask, ranges, immediate = false) {
  atlasConfig.mask = mask & 15 || 15;
  atlasConfig.ranges = Array.from({ length: 4 }, (_, i) => {
    const row = ranges?.[i];
    if (
      !Array.isArray(row) ||
      row.length !== 2 ||
      !row.every(Number.isFinite) ||
      row[0] < 42 ||
      row[1] > 1200 ||
      row[0] >= row[1]
    )
      return [42, 1200];
    return row.slice();
  });
  if (!atlasState.ready) return;
  const visible = atlasVisible(motion.cam.z);
  if (visible !== atlasState.mask || (immediate && atlasState.fade)) atlasSwitch(visible, immediate);
  loop.wake();
  atlasPreload();
}
function atlasTick() {
  const s = atlasState;
  if (s.z !== motion.cam.z) {
    s.z = motion.cam.z;
    const mask = atlasVisible(s.z);
    if (mask !== s.mask) atlasSwitch(mask);
  }
  const gap = $('returnToInk');
  const blank = !s.mask && !mounted() && !pointerState.mode && !pointerState.peek;
  if (blank) {
    const level = nearbyLevel();
    const label = level == null ? '回到有字处' : '回到有字处　' + Math.round(level) + '%';
    if (gap.textContent !== label) gap.textContent = label;
  }
  if (gap.hidden === blank) gap.hidden = !blank;
  const t = s.fade;
  if (!t) return;
  const time = clamp((motion.now - t.start) / 385, 0, 1);
  if (time >= 1 || preferences.paused) {
    atlasFinal(s.mask, t.layout);
    return;
  }
  const move = ease(time),
    exits = ease(time / 0.54),
    entries = ease((time - 0.215) / 0.785);
  const gain = atlasFlow(s.mask);
  s.raise = mix(t.raise, s.mask === 8 ? 0.27 : s.mask === 9 ? 0.21 : 0, move);
  s.flow = mix(t.flow, gain, move) * (1 - 0.105 * 4 * move * (1 - move));
  for (let i = 0; i < 4; i++) {
    const now = (s.mask >> i) & 1;
    s.weights[i] = mix(t.weights[i], now, now ? entries : exits);
  }
  const from = t.origin,
    to = t.layout.data;
  for (const a of N) {
    const j = a.id * 3,
      rank = atlasRank(a);
    if (s.mask & (1 << rank)) {
      a.x = mix(from[j], to[j], move);
      a.y = mix(from[j + 1], to[j + 1], move);
      a.size = mix(from[j + 2], to[j + 2], move);
    }
    a.pressure = pressure[a.id] = mix(t.oldInk[a.id] || 0, t.layout.pressure[a.id] || 0, move);
  }
  invalidateStyle();
}
