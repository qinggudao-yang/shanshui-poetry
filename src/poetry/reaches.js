// The same river has long quiet expanses, narrow chutes and reversals.
// The atlas owns the banks, these scores only change the brushwork inside.
import { TAU, abs, cos, ease, max, min, mix, rng, sin, sqrt } from '../shared/math.js';

/** @param {River} options */
export function scoreReaches({ p, idx, kind }) {
  const length = p.length,
    score = new Float32Array(length * 3);
  for (let j = 0; j < length; j++) {
    const a = p[max(0, j - 6)],
      b = p[min(length - 1, j + 6)],
      q = p[j];
    const s = q.s;
    const round = ease(((a.nx - b.nx) ** 2 + (a.ny - b.ny) ** 2) * 17);
    const bend = a.nx * b.ny - b.nx * a.ny;
    const ray = 0.5 + 0.5 * cos(0.0035 * s + idx * 1.475 + 0.58 * sin(0.006 * s + idx));
    const open = ease((q.w - 20) / 67);
    const fall = ease(0.53 + 0.51 * sin(s * 0.0061 + 2.7 * idx + 0.81 * sin(0.004 * s + idx)));
    // Keep one long wash through each reach. Short marks answer the
    // curvature, and the inner and outer edges never receive equal ink.
    score[j * 3] = (0.46 + 0.54 * ray) * (0.87 + 0.39 * round) * (kind === 3 ? 0.73 : 1);
    score[j * 3 + 1] = fall * 0.56 + round * 0.37 + open * 0.42;
    score[j * 3 + 2] = bend * (1.1 - 0.5 * open);
  }
  return score;
}

// A fast fold, a flat ripple or a group of glints is placed in selected
// broad reaches. Position is measured along the path, never on screen.
// Positive and negative scales turn the stroke to the two different banks.
/** @type {[string,number,number][][]} */
const placements = [
  [
    ['fold', 0.282, -1.28],
    ['pool', 0.439, 0.94],
    ['fold', 0.58, 0.94],
    ['glint', 0.776, -1.18],
  ],
  [
    ['glint', 0.43, 1.24],
    ['pool', 0.74, -0.88],
  ],
  [
    ['pool', 0.203, -1.01],
    ['glint', 0.45, 0.76],
    ['fold', 0.65, -0.92],
  ],
  [
    ['glint', 0.153, 1.16],
    ['fold', 0.39, -1.21],
    ['pool', 0.605, 1.24],
    ['fold', 0.85, 0.86],
  ],
  [
    ['pool', 0.16, 1.12],
    ['glint', 0.425, -0.86],
  ],
  [
    ['fold', 0.4, 1.33],
    ['pool', 0.74, -1.04],
  ],
  [
    ['glint', 0.2, -1.19],
    ['fold', 0.4, -1.31],
    ['pool', 0.7, 1.43],
  ],
  [
    ['pool', 0.204, 0.96],
    ['fold', 0.8, 0.97],
  ],
  [
    ['glint', 0.206, 1.33],
    ['pool', 0.416, -1.16],
  ],
  [
    ['pool', 0.19, 0.9],
    ['fold', 0.45, 1.21],
    ['glint', 0.646, 1.44],
  ],
  [
    ['fold', 0.45, 1.05],
    ['glint', 0.724, -0.9],
  ],
  [
    ['glint', 0.46, 1.5],
    ['fold', 0.843, -0.9],
  ],
];

// Draw across the tangent. The centre turns twice, but the outlying
// filaments only answer the first turn. Both tails rejoin the parent reach.
/** @param {()=>number} rand @param {BrushPath} path */
function loopFolds(rand, path) {
  const turn = 0.64 + 0.44 * rand(),
    hook = 0.78 + 0.31 * rand();
  const offset = (rand() - 0.5) * 0.32;
  for (let j = 0; j < 14; j++) {
    const z = (j / 13) * 2 - 1,
      r = z * (0.38 + 0.62 * abs(z));
    const spine = j === 4 || j === 9;
    const start = spine ? 0 : rand() * 0.27,
      end = 1 - (spine ? 0 : rand() * 0.24);
    const ink = spine ? 0.7 : 0.18 + rand() * 0.26;
    path(74, r * 0.74, ink, spine ? 1.36 : 0.71 + 0.22 * rand(), (t) => {
      const f = mix(start, end, t),
        u = f * 2 - 1;
      const v = (u - offset) * 6.35 + r * 0.93;
      const belly = Math.exp(-((u - offset) ** 2) * 5.3);
      const side = 0.29 + 0.58 * (1 - belly) + 0.19 * sin(7 * u + r * 0.9);
      const x = u * 3.31 + 0.91 * turn * belly * sin(v) * (1 - 0.31 * r);
      const y = r * side + belly * (cos(v) * hook * (1 - 0.29 * r) - 0.13) + 0.14 * sin(5 * u);
      return [x, y, 0.68 + 0.28 * cos(9 * u + 2.2 * r) + 0.16 * belly];
    });
  }
}

/** @param {()=>number} rand @param {BrushPath} path */
function riffles(rand, path) {
  const tilt = (rand() - 0.5) * 0.46,
    lead = rand() * 0.6;
  for (let j = 0; j < 12; j++) {
    const h = (j / 11) * 2 - 1,
      side = h * (0.28 + 0.72 * abs(h));
    const spine = j === 3 || j === 7;
    const start = rand() * 0.17,
      end = 1 - rand() * 0.25;
    path(47, side * 1.36, spine ? 0.55 : 0.16 + rand() * 0.22, spine ? 1.36 : 0.76 + rand() * 0.26, (t) => {
      const u = mix(start, end, t) * 2 - 1;
      const width = 0.27 + 0.61 * sin(u * 3.4 + 0.71 + lead) ** 2;
      const y = 0.38 * sin(u * 5.38 + lead) + 0.14 * sin(u * 9.3 + 1.36) + tilt * u;
      return [
        u * 3.74,
        y + width * side + 0.064 * sin(8 * u + 2 * h),
        0.69 + 0.26 * cos(7 * u + 1.46 + h * 2),
      ];
    });
  }
}

// Clusters are fragments of one reflected wave. The inclinations and
// lifetimes vary. Where it drops into shadow, leave a wide open interval.
/** @param {()=>number} rand @param {BrushPath} path */
function glints(rand, path) {
  const phase = rand() * TAU,
    bend = 0.45 + 0.3 * rand();
  /** @param {number} x */
  const wave = (x) => bend * sin(1.44 * x + phase) + 0.23 * cos(2.95 * x + 0.4);
  for (let j = 0; j < 96; j++) {
    const h = rand() * 2 - 1,
      x = rand() * 5.75 - 2.87;
    const y = h * (0.89 - 0.31 * cos(x * 1.8));
    const span = (0.042 + rand() ** 3 * 0.53) * (1 - 0.41 * abs(h));
    const w = 0.74 + rand() ** 2 * 1.48;
    const light = 0.39 + 0.77 * (0.5 + 0.5 * cos(x * 2.62 + 0.53)) ** 2;
    path(5, x * 1.47 + h * 3.88, (0.55 + 0.51 * rand()) * light, w, (t) => {
      const u = x + (t - 0.5) * span;
      return [u, y + wave(u) + 0.04 * sin(t * 3 + h * 6.2) * span, 1];
    });
  }
}

/** @param {River} options */
export function brushGroups({ idx, p }) {
  const rand = rng(983113 + idx * 13);
  return (placements[idx] || []).map(([kind, at, size]) => {
    const q = p.find((q) => q.t >= at) ?? p[p.length - 1];
    const scale = (23 + 0.77 * q.w) * abs(size);
    const angle = kind === 'glint' ? (rand() - 0.5) * 0.29 : Math.atan2(-q.nx, q.ny);
    const c = cos(angle),
      s = sin(angle),
      span = scale * 0.9;
    const flip = Math.sign(size);
    let radius = 0;
    /** @type {{data:Float32Array,phase:number,width:number}[]} */
    const strokes = [];
    const seed = rand() * TAU;
    /** @param {number} n @param {number} phase @param {number} alpha @param {number} width @param {(t:number)=>number[]} xy */
    const path = (n, phase, alpha, width, xy) => {
      const data = new Float32Array((n + 1) * 5);
      for (let i = 0; i <= n; i++) {
        const t = i / n,
          [u, v, tone] = xy(t);
        const a = phase * 0.32 + t * 3.56 + seed;
        const off = 5 * i;
        data[off] = span * (u * c - v * s * flip);
        data[off + 1] = span * (u * s + v * c * flip);
        radius = max(radius, u * u + v * v);
        data[off + 2] = i === 0 || i === n ? 0 : tone * alpha * sqrt(max(0, sin(t * Math.PI)));
        data[off + 3] = sin(a);
        data[off + 4] = cos(a);
      }
      strokes.push({ data, phase: phase + seed, width });
    };
    if (kind === 'fold') loopFolds(rand, path);
    else if (kind === 'pool') riffles(rand, path);
    else glints(rand, path);
    return {
      kind,
      x: q.x,
      y: q.y,
      radius: (sqrt(radius) + 0.47) * span,
      c,
      s,
      span,
      strokes,
      rate: 0.61 + rand() * 0.45,
    };
  });
}
