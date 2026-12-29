import { N } from '../edition/library.js';
import { MW, MH } from '../app/session.js';
import { riverAtlas } from '../edition/rivers.js';
import { currents } from '../edition/currents.js';
export { composeAtlas };
// All coordinates are world units. The poem book, its spatial index and the camera stay immutable here.
// 1 poet, 2 title, 4 anthologised verse, 8 other verse. 15 retains the original imprint.
/** @param {number} mask @param {boolean} vertical */
function composeAtlas(mask, vertical) {
  const { abs, min, max, floor, sqrt, sin, cos } = Math;
  const out = new Float32Array(N.length * 3),
    v = !!vertical;
  /** @param {WorldNode} a */
  const kind = (a) => (a.l === 2 ? 1 : a.l === 1 ? 2 : a.keyline ? 4 : 8);
  for (const a of N) {
    const i = a.id * 3,
      col = a.column;
    out[i] = a.baseX + (v ? col[0] : 0);
    out[i + 1] = a.baseY + (v ? col[1] : 0);
    out[i + 2] = v ? col[2] : a.baseSize;
  }
  mask &= 15;
  if (!mask || mask === 15) return out;

  // A period has 13 sheets. Hashing must include the sheet, even at a negative origin.
  /** @param {number} i @param {number} j @param {number} w @param {number} h */
  const hash = (i, j, w, h) => {
    const u = floor(i / w),
      z = floor(j / h),
      c = u + 5 * z;
    return ((c - 13 * floor(c / 13)) * h + j - z * h) * w + i - u * w;
  };
  const poets = mask & 1,
    titles = mask & 2,
    picked = mask & 4,
    ordinary = mask & 8;
  const thin = !ordinary && !picked,
    sparse = !(picked && ordinary) && !(titles && ordinary);
  const versesOnly = picked && !ordinary && !titles;
  const scale = (poets ? 0.015 : 0) + (titles ? 0.056 : 0) + (picked ? 0.081 : 0) + (ordinary ? 0.084 : 0);
  const growth = sqrt(0.237 / scale);

  // A blurred measure of original ink guides expansion into adjacent openings. It is
  // deliberately local: voids that belonged to the old river are not erased.
  const fx = 25,
    fy = 13,
    nn = fx * fy * 13;
  const ax = fx / MW,
    ay = fy / MH;
  const ink = new Float32Array(nn),
    bg = new Float32Array(nn),
    tmp = new Float32Array(nn);
  for (const a of N) {
    const i = 3 * a.id;
    const k = hash(floor(out[i] * ax), floor(out[i + 1] * ay), fx, fy);
    const s = out[i + 2];
    const mass = s * s * a.n.length + (a.l === 2 && a.iw ? a.iw * a.ih : 0);
    bg[k] += mass;
    if (mask & kind(a)) ink[k] += mass;
  }
  /** @param {Float32Array} source @param {Float32Array} dest @param {number} dx @param {number} dy */
  function blur(source, dest, dx, dy) {
    for (let y = 0; y < fy; y++) {
      for (let x = 0; x < 13 * fx; x++) {
        let value = 0;
        for (let j = -3; j <= 3; j++) value += source[hash(x + j * dx, y + j * dy, fx, fy)] * (4 - abs(j));
        dest[hash(x, y, fx, fy)] = value / 16;
      }
    }
  }
  blur(ink, tmp, 1, 0);
  blur(tmp, ink, 0, 1);
  blur(bg, tmp, 1, 0);
  blur(tmp, bg, 0, 1);
  for (let i = 0; i < nn; i++) {
    // 1 signals an area of average relative density.
    const held = ink[i] / scale;
    ink[i] = ((held + 10000) / (bg[i] / 0.236 + 10000)) * 0.54 + ((held + 4200) / 15300) * 0.46;
  }
  /** @param {number} x @param {number} y */
  function density(x, y) {
    const X = x * ax - 0.5,
      Y = y * ay - 0.5,
      i = floor(X),
      j = floor(Y),
      dx = X - i,
      dy = Y - j;
    const top = ink[hash(i, j, fx, fy)] * (1 - dx) + ink[hash(i + 1, j, fx, fy)] * dx;
    const low = ink[hash(i, j + 1, fx, fy)] * (1 - dx) + ink[hash(i + 1, j + 1, fx, fy)] * dx;
    return top * (1 - dy) + low * dy;
  }

  // Coarse overlap index. Each stored coordinate is relative to the intersected cell;
  // an edge can touch a neighbour via either generator of the periodic plane.
  const nx = thin ? 20 : 36,
    ny = thin ? 10 : 19,
    dx = nx / MW,
    dy = ny / MH;
  const head = new Int32Array(nx * ny * 13);
  const entries = new Float64Array(5 * (N.length * 9 + 512));
  let tail = 0;
  /** @param {number} x @param {number} y @param {number} rx @param {number} ry */
  function reserve(x, y, rx, ry) {
    const l = floor((x - rx) * dx),
      r = floor((x + rx) * dx),
      t = floor((y - ry) * dy),
      b = floor((y + ry) * dy);
    for (let j = t; j <= b; j++)
      for (let i = l; i <= r; i++) {
        const k = hash(i, j, nx, ny),
          g = ++tail * 5;
        entries[g] = x - i / dx;
        entries[g + 1] = y - j / dy;
        entries[g + 2] = rx;
        entries[g + 3] = ry;
        entries[g + 4] = head[k];
        head[k] = g;
      }
  }
  /** @param {number} x @param {number} y @param {number} rx @param {number} ry */
  function free(x, y, rx, ry, rejectWater = false) {
    const l = floor((x - rx) * dx),
      r = floor((x + rx) * dx),
      t = floor((y - ry) * dy),
      b = floor((y + ry) * dy);
    for (let j = t; j <= b; j++)
      for (let i = l; i <= r; i++) {
        const cx = x - i / dx,
          cy = y - j / dy;
        for (let g = head[hash(i, j, nx, ny)]; g; g = entries[g + 4]) {
          if (!rejectWater && g <= waterEnd) break;
          if (abs(entries[g] - cx) < rx + entries[g + 2] && abs(entries[g + 1] - cy) < ry + entries[g + 3])
            return false;
        }
      }
    return true;
  }

  // Test for strong streams against the actual projected width of each label;
  // thin branches may cross the lines. These are soft obstacles and never force
  // a reduction in type size. All 13 sheets use the same periodic coordinates.
  const route = thin || versesOnly;
  let waterEnd = 0;
  if (route) {
    const paths = currents.length ? currents : riverAtlas(MW, MH);
    for (const path of paths) {
      const { kind, p } = path;
      if (kind === 3) continue;
      let s = -100;
      for (const q of p) {
        if (q.s - s < 22 || q.w < 8) continue;
        s = q.s;
        const r = (kind === 1 ? 1 : kind === 0 ? 0.73 : 0.58) * (thin ? 1 : 0.57);
        const space = 8 + r * (q.w * 0.43 + 3);
        reserve(q.x, q.y, space, space);
      }
    }
    waterEnd = tail * 5;
  }
  if (poets) {
    const factor = mask === 1 ? 1.69 : thin ? 1.19 : sparse && !titles ? 1.105 : 1;
    // Set the name first. Its engraving stays alongside it, never on top of it.
    // Progressively enlarge within the remaining space after reserving neighbours.
    const authors = N.filter((a) => a.l === 2);
    const hfactor = /** @param {WorldNode} a */ (a) => (v ? 1.14 : a.n.length),
      vfactor = /** @param {WorldNode} a */ (a) => (v ? a.n.length : 1.14);
    /** @param {WorldNode} a @param {number} s @param {boolean} commit */
    const placeName = (a, s, commit) => {
      const j = 3 * a.id,
        x = out[j],
        y = out[j + 1],
        w = hfactor(a);
      if (!commit && !free(x, y, w * s * 0.565, vfactor(a) * s * 0.565)) return false;
      if (commit) reserve(x, y, w * s * 0.565, vfactor(a) * s * 0.565);
      if (a.l === 2 && a.iw) {
        const ix = a.ix + Math.sign(a.ix - x) * (s - out[j + 2]) * w * 0.53;
        if (commit) reserve(ix, a.iy, a.iw * 0.515, a.ih * 0.57);
        else if (!free(ix, a.iy, a.iw * 0.515, a.ih * 0.57)) return false;
      }
      return true;
    };
    for (const a of authors) {
      const i = a.id * 3,
        base = out[i + 2];
      let f = min(365 / hfactor(a), 395 / vfactor(a), base * factor);
      while (f > base && !placeName(a, f, false)) f *= 0.95;
      f = max(f, base);
      placeName(a, f, true);
      out[i + 2] = f;
    }
  }
  if (mask === 1) return out;

  // Larger and structurally important labels are settled first. A famous couplet
  // close enough to share a reading axis is given one softly stepped footprint.
  const tasks = [];
  const common = ordinary && !titles && !picked;
  /** @type {Set<number>|null} */
  const ordinaryAnchors = common ? new Set() : null;
  for (const a of N) {
    if (a.l === 2 || !(mask & kind(a))) continue;
    const i = a.id * 3,
      named = a.l === 1;
    if (versesOnly && a.l === 0 && a.row > 0) {
      const prev = N[a.id - 1];
      if (prev.l === 0 && prev.keyline && prev.unit === a.unit && prev.p === a.p && prev.row === a.p.units[a.unit].begin)
        continue;
    }
    let mate = null;
    if (versesOnly && a.l === 0 && a.row === a.p.units[a.unit].begin && a.row < a.p.units[a.unit].end) {
      const next = N[a.id + 1];
      if (next.keyline) mate = next;
    }
    let x = out[i],
      y = out[i + 1],
      f = out[i + 2];
    const p = named ? a : a.p,
      author = p.p,
      anchor = ordinaryAnchors ? !ordinaryAnchors.has(p.id) : a.l === 0 && a.keyline && a.row === p.famous.values().next().value;
    if (ordinaryAnchors) ordinaryAnchors.add(p.id);
    if (mate) {
      x = 0.56 * x + 0.44 * out[i + 3];
      y = 0.56 * y + 0.44 * out[i + 4];
      f = 0.72 * max(f, out[i + 5]) + 0.28 * min(f, out[i + 5]);
    }
    if (!titles && anchor) {
      const t = common ? 0.64 : versesOnly ? 0.58 : 0.85;
      x += (out[p.id * 3] - x) * t;
      y += (out[p.id * 3 + 1] - y) * t;
    }
    const load = density(x, y),
      room = max(0.7, min(1.55, 1 / sqrt(load)));
    const profile = sin(a.id * 67.58 + 1.63) + sin(a.region * 1.78 + y * 0.008) * 0.37;
    const gain = thin ? 0.285 : sparse ? 0.128 : 0.057;
    const push = (thin ? 140 : sparse ? 76 : 27) / max(1, load);
    const gx = density(x - 66, y) - density(x + 66, y),
      gy = density(x, y - 66) - density(x, y + 66);
    x += (x - author.baseX) * gain + push * gx;
    y += (y - author.baseY) * gain + push * gy;
    let boost = named
      ? thin
        ? 1 + 0.074 * profile
        : 1.012
      : anchor && !titles
        ? common
          ? 1.92
          : ordinary
            ? 1.29
            : 1.11
        : !a.keyline
          ? !titles && !picked
            ? 1 + 0.103 * profile
            : 0.99
          : 1;
    const span = max(a.n.length, mate ? mate.n.length : 0);
    const metric = common ? 1.23 : thin ? 0.82 : sparse ? 0.63 : 0.37;
    f = min(355 / span, f * max(0.995, growth * (1 + (room - 1) * metric) * boost));
    const rank = f * (named ? 1.43 : 1) * (mate ? 1.26 : 1) * (anchor ? 1.1 : 1) * (1 + 0.041 * span);
    tasks.push({ a, mate, x, y, f, rank });
  }
  tasks.sort((a, b) => b.rank - a.rank);

  const samples = 92;
  const U = new Float64Array(samples),
    V = new Float64Array(samples);
  for (let k = 1; k < samples; k++) {
    const n = k * 0.94 + 0.013 * k * k,
      r = sqrt(n);
    U[k] = cos(2.39996323 * k) * r * 0.81;
    V[k] = sin(2.39996323 * k) * r * 0.5;
  }
  for (const { a, mate, x, y, f } of tasks) {
    const i = a.id * 3,
      n = a.n.length,
      n2 = mate ? mate.n.length : 0;
    const turn = v ? 0 : abs(a.baseAng),
      turn2 = v || !mate ? 0 : abs(mate.baseAng);
    const sk = sin(a.id * 41.41);
    const center = mate ? 0.34 * (n2 - n) + sk * 0.81 : 0;
    const step = mate ? 1.43 + abs(sk) * 0.22 + max(turn * n, turn2 * n2) * 0.52 : 0;
    const inset = sparse ? 0.29 : 0.163;
    const width = max(n, n2) + (mate ? abs(center) : 0) + inset * 2;
    const height = 1 + max(turn * n, turn2 * n2) + step + inset * 0.87;
    let size = f,
      tx = x,
      ty = y;
    let success = false;
    const mx = sparse ? 1.09 : 0.91;
    const spread = min(35, max(out[i + 2], size * 0.78));
    for (let r = 0; r < 7 && !success; r++) {
      const count =
        r === 0 ? (thin ? 44 : sparse ? 20 : 7) : r === 1 ? (sparse ? 53 : 16) : r === 2 ? 35 : 92;
      size = f * (1 - r * 0.083);
      const rx = 0.5 * size * (v ? height : width),
        ry = 0.5 * size * (v ? width : height);
      let pickX = x,
        pickY = y,
        first = -1;
      for (let j = 0; j < count; j++) {
        const u = U[j] * spread * mx,
          z = V[j] * spread * mx;
        tx = x + (v ? z : u);
        ty = y + (v ? u : z);
        if (free(tx, ty, rx, ry)) {
          if (first < 0) {
            pickX = tx;
            pickY = ty;
            first = j;
          }
          if (!route || free(tx, ty, rx * 0.83, ry * 0.84, true)) {
            success = true;
            break;
          }
        }
        if (first >= 0 && j - first > (thin ? 18 : 7)) break;
      }
      if (!success && first >= 0) {
        tx = pickX;
        ty = pickY;
        success = true;
      }
    }
    // Last resort for rare pockets that did not admit a full couplet.
    if (!success) {
      for (let r = 1; r < 34 && !success; r++) {
        for (let j = 0; j < 36; j++) {
          const t = j * 0.174532925 + 1.91 * r;
          tx = x + cos(t) * r * 12;
          ty = y + sin(t) * r * 12;
          if (free(tx, ty, 0.5 * size * (v ? height : width), 0.5 * size * (v ? width : height))) {
            success = true;
            break;
          }
        }
      }
    }
    reserve(tx, ty, 0.5 * size * (v ? height : width), 0.5 * size * (v ? width : height));
    const da = 0.5 * size * center,
      db = 0.5 * size * step;
    out[i] = tx + (v ? db : -da);
    out[i + 1] = ty - (v ? da : db);
    out[i + 2] = size;
    if (mate) {
      out[i + 3] = tx + (v ? -db : da);
      out[i + 4] = ty + (v ? da : db);
      out[i + 5] = size;
    }
  }
  return out;
}
