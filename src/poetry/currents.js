import { MH, MW, portrait } from '../app/session.js';
import { riverAtlas } from './rivers.js';
import { brushGroups, scoreReaches } from './reaches.js';
import { PI, TAU, abs, clamp, cos, ease, hypot, max, min, rng, sin } from '../shared/math.js';

/** @type {Current[]} */
let currents = [];
function prepareSky() {
  currents = /** @type {Current[]} */ (riverAtlas(MW, MH));
  const eddies = [
    [0.52, 0.41, 173, 0.13, 1.29],
    [1.248, 0.26, 258, 0.61, 1.72],
    [-0.745, 0.62, 290, -0.79, 0.88],
    [-0.64, 1.38, 126, -0.27, 1.52],
    [0.352, -0.636, 260, 0.85, 1.05],
    [1.384, -0.856, 134, 0.73, 1.91],
    [1.9, 1.85, 255, -0.29, 1.33],
    [0.248, 1.689, 344, -1.2, 0.81],
    [-1.643, 0.31, 184, 0.58, 1.67],
  ];
  for (const [i, [cx, cy, r, phi, turns]] of eddies.entries()) {
    const p = [],
      a = cos(phi),
      b = sin(phi);
    let len = 0;
    for (let j = 0; j <= 244; j++) {
      const t = j / 244,
        theta = turns * t * TAU + phi,
        rad = (0.068 + t ** 1.5) * r;
      const X = rad * cos(theta),
        Y = rad * sin(theta) * (0.65 + 0.12 * cos(phi * 4));
      const x = (portrait ? cy : cx) * MW + X * a - Y * b,
        y = (portrait ? cx : cy) * MH + X * b + Y * a;
      if (j) len += hypot(x - p[p.length - 1].x, y - p[p.length - 1].y);
      p.push(/** @type {RiverPoint} */ ({ x, y, w: r * (0.05 + 0.24 * t) * sin(t * PI), s: len, t }));
    }
    for (let i = 0; i < p.length; i++) {
      const l = p[i - 1] || p[i],
        u = p[i + 1] || p[i],
        v = hypot(l.x - u.x, l.y - u.y) || 1;
      p[i].nx = (l.y - u.y) / v;
      p[i].ny = (u.x - l.x) / v;
    }
    currents.push(/** @type {Current} */ ({ kind: 3, idx: 20 + i, p, len }));
  }
  for (const v of currents) {
    const { kind, idx, p } = v,
      roll = rng(9372 + idx * 1103);
    const count = [10, 19, 6, 11][kind];
    v.speed = (12.5 + roll() * 12.5) * (roll() > 0.27 ? 1 : -1);
    const phrasing = scoreReaches(v);
    v.groups = brushGroups(v);
    v.chunks = [];
    v.rays = [];
    for (let i = 0; i < p.length; i += 47) {
      const seg = p.slice(i, i + 48);
      if (seg.length < 2) continue;
      const l = min(...seg.map((q) => q.x - q.w * 2.9)) - 20,
        r = max(...seg.map((q) => q.x + q.w * 2.9)) + 20;
      const u = min(...seg.map((q) => q.y - q.w * 2.9)) - 20,
        d = max(...seg.map((q) => q.y + q.w * 2.9)) + 20;
      // At a distance the chord error for 2 steps may be a fraction
      // of a screen pixel. Only decimate gentle arcs and preserve every joint.
      const coarse = seg.every(
        (q, j) =>
          !j ||
          j === seg.length - 1 ||
          abs(2 * q.x - seg[j - 1].x - seg[j + 1].x) + abs(2 * q.y - seg[j - 1].y - seg[j + 1].y) < 1.65,
      );
      v.chunks.push({ l, r, u, d, i, n: seg.length, coarse });
    }
    for (let i = 0; i < count; i++) {
      const u = (i / (count - 1) - 0.5) * 2,
        offset = u * (0.35 + 0.64 * abs(u)),
        hero = i === Math.floor(count * 0.36) || i === Math.floor(count * 0.66);
      const ribbon = /** @type {Ray} */ ({
        hero,
        dots: i % 6 === 1 && !hero,
        w: hero ? 1.1 + roll() * 0.52 + (kind === 1 ? 0.37 : 0) : 0.77 + roll() * 0.29,
        phase: roll() * TAU,
        delay: roll() * 385,
        repeat: 481 + 177 * sin(i * 2.67 + idx * 1.13) + 212 * (kind === 1 ? 1 : 0.53),
        spread: 53 + 37 * (0.5 + 0.5 * cos(1.67 * i + idx)),
        current: 0.85 + 0.15 * cos(1.92 * i + idx * 0.71),
      });
      const seq = (ribbon.seq = new Float32Array(p.length * 5));
      const phaseSin = (ribbon.sin = new Float32Array(p.length)),
        phaseCos = (ribbon.cos = new Float32Array(p.length));
      let nextSpeck = roll() * 18;
      for (let j = 0; j < p.length; j++) {
        const q = p[j],
          s = q.s,
          iv = j * 5;
        const phi = s * 0.007 - idx + ribbon.phase * 0.19;
        phaseSin[j] = sin(phi);
        phaseCos[j] = cos(phi);
        const shift =
          offset * (0.68 + 0.24 * cos(s * 0.005 + idx)) +
          sin(s * 0.0046 + idx + u * 0.83) * 0.24 +
          sin(s * 0.0025 - 2.73 * u) * 0.27;
        const taper = min(1, q.t * 10, (1 - q.t) * 10);
        const envelope = 0.5 + 0.5 * sin(s * 0.0069 - idx * 2.3);
        const fan =
          kind === 1
            ? 0.94 + 0.85 * envelope
            : kind === 3
              ? 1.07
              : kind === 2
                ? 0.46 + 1.43 * envelope
                : 1.36;
        const cross = sin(s * 0.009 + idx + u * 0.78) * u * (kind === 1 ? 0.42 : kind === 2 ? 0.66 : 0.35);
        const turn = phrasing[j * 3 + 2],
          bloom = phrasing[j * 3 + 1];
        const h = shift * fan + cross;
        const w = q.w * (h * (0.78 + bloom * 0.38) + turn * (0.44 + u * 0.38));
        const accent = hero ? 0.77 : 0.22 + 0.2 * sin(1.4 * i + s * 0.012) ** 2;
        const fade =
          0.17 + 0.83 * (0.5 + 0.5 * cos(s * (hero ? 0.0034 : 0.0096) + ribbon.phase + idx)) ** 0.64;
        seq[iv] = q.x + q.nx * w;
        seq[iv + 1] = q.y + q.ny * w;
        const stroke = 0.5 + 0.5 * sin(s * 0.0102 + ribbon.phase + sin(s * 0.005 + idx));
        const touch = hero ? 1.22 + 0.14 * bloom : 0.27 + 0.52 * bloom + 1.02 * stroke * stroke;
        const bank = clamp(1 + turn * u * 1.67, 0.18, 1.71);
        const wash = kind === 1 ? (idx === 0 ? 1.18 : 0.93) : kind === 0 ? 0.83 : kind === 3 ? 0.94 : 0.76;
        seq[iv + 2] = accent * taper * fade * wash * touch * bank * phrasing[j * 3];
        if (kind !== 1) {
          const breakAt = 0.5 + 0.5 * sin(s * 0.008 + idx * 5.12);
          seq[iv + 2] *= 0.12 + 0.88 * ease(breakAt * 1.57);
        }
        if (ribbon.dots) {
          if (s < nextSpeck) seq[iv + 2] = 0;
          else nextSpeck = s + 6 + roll() ** 2 * 21 + (roll() < 0.14 ? 66 : 0);
        }
        seq[iv + 3] = q.nx * (2 + q.w * 0.063);
        seq[iv + 4] = q.ny * (2 + q.w * 0.063);
      }
      v.rays.push(ribbon);
    }
  }
}

export { currents, prepareSky };
