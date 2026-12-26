// World coordinates repeat on (3,2), (-2,3). Each texel represents a
// parallelogram in that basis. Do the integration in world units, including
// across the four edges of the texture, so a bend has no privileged seam.
import { clamp, cos, min, rng, sin, sqrt } from '../shared/math.js';

/** @param {number} width @param {number} height @param {number} size */
export function field(width, height, size) {
  if (size < 8 || size & (size - 1)) throw Error('Expected power of two');
  const stride = size * 4,
    edge = size - 1;
  const plane = new Float32Array(stride * size);
  /** @param {number} x @param {number} y @param {number} rx @param {number} ry @param {number} channel @param {number} weight */
  function dab(x, y, rx, ry, channel, weight) {
    const u = (((3 * x) / width + (2 * y) / height) * size) / 13 - 0.5,
      v = (((3 * y) / height - (2 * x) / width) * size) / 13 - 0.5;
    const a = width / (size * rx),
      b = height / (size * ry);
    // Tight axis-aligned extents of the ellipse in texture space.
    const ex = sqrt(9 / (a * a) + 4 / (b * b)) / 13,
      ey = sqrt(4 / (a * a) + 9 / (b * b)) / 13;
    const left = Math.ceil(u - ex),
      right = Math.floor(u + ex);
    for (let j = Math.ceil(v - ey); j <= v + ey; j++) {
      const row = (j & edge) * stride + channel;
      let dx = (3 * (left - u) - 2 * (j - v)) * a,
        dy = (2 * (left - u) + 3 * (j - v)) * b;
      for (let i = left; i <= right; i++, dx += 3 * a, dy += 2 * b) {
        const r = 1 - dx * dx - dy * dy;
        if (r > 0) plane[row + (i & edge) * 4] += weight * r * r * r;
      }
    }
  }
  function print() {
    const bytes = new Uint8Array(plane.length);
    for (let i = 0; i < bytes.length; i++) bytes[i] = clamp(plane[i] * 255 + 0.5, 0, 255);
    return { size, bytes };
  }
  return { dab, print };
}

/** @param {number} width @param {number} height @param {Current[]} streams @param {WorldNode[]} nodes @param {Float32Array} coverage */
export function buildTerrain(width, height, streams, nodes, size = 512, coverage) {
  const { dab, print } = field(width, height, size);
  // R is the channel, B an offset ridge, A broken washes on the opposing
  // bank. Integrate by arc length rather than the sampling of the spline.
  for (const { kind, idx, p } of streams) {
    const side = idx % 2 ? 1 : -1;
    const weight = [0.72, 1, 0.48, 0.22][kind];
    for (let j = 0; j < p.length - 1; j += 3) {
      const q = p[j],
        step = p[min(j + 3, p.length - 1)].s - q.s;
      const tip = min(1, q.t * 10, 10 - q.t * 10);
      const r = 62 + q.w * 0.96;
      const gain = weight * tip * step;
      dab(q.x, q.y, r, r, 0, (gain * 0.91) / r);
      if (kind === 3) continue;
      const d = (178 + q.w * 0.84) * side * (0.91 + 0.34 * sin(q.s / 341 + idx));
      const wide = 284 + q.w * 1.64;
      dab(
        q.x + q.nx * d,
        q.y + q.ny * d,
        wide,
        wide,
        2,
        (gain * (0.68 + 0.32 * sin(q.s / 241 + idx))) / wide,
      );
      const rim = 72 + q.w * 1.33,
        shift = (q.w * 0.91 + 80) * side;
      const trace = 0.5 + 0.5 * cos(idx * 1.7 + q.s * 0.006 + sin(q.s * 0.0028));
      dab(q.x - q.nx * shift, q.y - q.ny * shift, rim, rim * 0.78, 3, (gain * trace) / rim);
    }
  }
  // G is optical density. This is a broad reserve for pigment, not the
  // moving mask for individual characters. Rebuild on a writing-mode change.
  for (const a of nodes) {
    const r = a.l === 2 ? 180 : a.l === 1 ? 116 : 83;
    const w =
      a.l === 2
        ? 0.39
        : a.l === 1
          ? 0.066
          : clamp(a.size * a.size * min(8, a.n.length) * 0.000007, 0.018, 0.068);
    const mass = coverage ? coverage[a.id] : 1;
    const extent = 1.13 + min(0.67, (a.n.length * a.size) / (3 * r));
    const opacity = 0.6 + (a.op ?? 0.72) * 0.52;
    dab(
      a.x,
      a.y,
      r * (a.vertical ? 1 : extent),
      r * (a.vertical ? extent : 1),
      1,
      (w * mass * opacity * 1.36) / extent,
    );
  }
  return print();
}

// A repeatable set of four different scales. The shader samples them through
// integer changes of basis. No per-fragment noise loops or external images.
export function makeTooth() {
  const n = 256,
    bytes = new Uint8Array(4 * n * n);
  const random = rng(93457);
  const field = new Float32Array(n * n);
  /** @param {number} step @param {number} amount */
  function octave(step, amount) {
    const w = n / step,
      mask = w - 1;
    const v = new Float32Array(w * w);
    for (let i = 0; i < v.length; i++) v[i] = random() * 2 - 1;
    for (let y = 0; y < n; y++) {
      const row = Math.floor(y / step);
      let t = (y % step) / step;
      t *= t * (3 - 2 * t);
      for (let x = 0; x < n; x++) {
        const col = Math.floor(x / step);
        let r = (x % step) / step;
        r *= r * (3 - 2 * r);
        const i = col + row * w,
          j = ((col + 1) & mask) + row * w;
        const top = v[i] * (1 - r) + v[j] * r;
        const bottom = v[(i + w) % v.length] * (1 - r) + v[(j + w) % v.length] * r;
        field[x + n * y] += amount * (top * (1 - t) + bottom * t);
      }
    }
  }
  for (const [ch, start, ratio] of [
    [0, 32, 0.53],
    [1, 8, 0.64],
    [2, 2, 0.81],
  ]) {
    field.fill(0);
    for (let step = start, amount = 0.81; step >= 1; step /= 2, amount *= ratio) octave(step, amount);
    for (let i = 0; i < field.length; i++) bytes[4 * i + ch] = clamp(127.5 + 115 * field[i], 0, 255);
  }
  // Distance between the nearest and next-nearest seeds, used only for
  // glaze crazing and mineral flakes. Jitter each kiln cell independently.
  const seed = new Float32Array(2 * 16 * 16);
  for (let i = 0; i < seed.length; i++) seed[i] = 0.08 + 0.84 * random();
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = x / 16,
        v = y / 16;
      let a = 9,
        b = 9;
      for (let j = (y >> 4) - 1; j <= (y >> 4) + 1; j++) {
        for (let i = (x >> 4) - 1; i <= (x >> 4) + 1; i++) {
          const h = ((i & 15) + (j & 15) * 16) * 2;
          const d = (i + seed[h] - u) ** 2 + (j + seed[h + 1] - v) ** 2;
          if (d < a) {
            b = a;
            a = d;
          } else if (d < b) b = d;
        }
      }
      bytes[(x + y * n) * 4 + 3] = min(255, (sqrt(b) - sqrt(a)) * 280);
    }
  return { size: n, bytes };
}
