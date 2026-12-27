import { latticeToTile } from '../shared/geometry.js';
import { T } from '../art/paint.js';
import { MH, MW, motion, viewState } from '../app/session.js';
import { mod } from '../engine/space.ts';
import { currents } from './currents.js';
import { bead, commitStroke, draft, tide } from './strokes.js';
import { PI, abs, atan2, clamp, cos, ease, max, min, mix, sin, sqrt } from '../shared/math.js';

// Clusters drift in and out of phase with the line work. The seed is tied to a
// location in the world, so moving the camera does not drag dust across the glass.
/** @param {number} x @param {number} y @param {number} angle @param {number} scale @param {number} beat @param {number} value */
function swimmer(x, y, angle, scale, beat, value) {
  const c = cos(angle) * scale,
    s = sin(angle) * scale;
  /** @param {number} u */
  const bend = (u) => u * u * (1.34 + 5 * max(0, u - 0.7) * 3) * sin(6.4 * u - beat);
  /** @param {number} u @param {number} v @param {number} width @param {number} exposure */
  const mark = (u, v, width, exposure) => {
    const xx = 16 - 36 * u,
      yy = bend(u) + v;
    draft(x + c * xx - s * yy, y + s * xx + c * yy, width, exposure * value);
  };
  const high = scale > 1.7;
  for (let j = -3; j <= 3; j++) {
    const q = j / 3,
      primary = abs(j) === 3;
    const steps = high ? 42 : 22;
    for (let k = 0; k <= steps; k++) {
      const u = k / steps,
        fin = max(0, (u - 0.738) / 0.262);
      const edge =
        4.65 * sqrt(max(0, sin(PI * min(1, u * 1.4)))) * (1 - 0.71 * u) + 0.39 * sin(PI * u) + fin * 4.95;
      const v = edge * q * (1 + 0.17 * sin(beat) * fin);
      mark(u - 0.1 * fin * (1 - q * q), v, primary ? 1.14 : 0.76, (primary ? 0.86 : 0.39) * (1 - 0.27 * fin));
    }
    commitStroke();
  }
  for (let sign of [-1, 1]) {
    const lines = high ? 4 : 2;
    for (let j = 0; j < lines; j++) {
      const q = j / (lines - 1);
      for (let k = 0; k <= 12; k++) {
        const u = k / 12;
        mark(
          0.275 + 0.31 * u + 0.054 * sin(u * PI) * q,
          sign * (2.96 + u * (3.73 + sin(beat * 0.83)) * (1 - q * 0.64) + 2.1 * sin(PI * u)),
          0.91,
          0.76 * (1 - 0.73 * q) * (1 - 0.47 * u),
        );
      }
      commitStroke();
    }
    bead(
      x + 11 * c - sign * 1.3 * s,
      y + 11 * s + sign * 1.3 * c,
      Math.min(scale * 0.72 + 0.31, 1.7),
      0.94 * value,
    );
  }
  for (let i = 0; i < 7; i++) {
    const a = mod(beat * 0.12 + i / 7, 1),
      u = 1.04 + 0.64 * a;
    const xx = 16 - 36 * u,
      yy = 4 * sin(a * 6 + beat * 0.84 + i * 0.17);
    bead(x + c * xx - s * yy, y + s * xx + c * yy, 0.76 + 0.51 * (1 - a), value * 0.71 * (1 - a));
  }
}

const skyWeight = () => 1 - ease((motion.cam.z - 0.43) / 0.64);

// These smaller strokes move with a common breeze within each reach. The
// endpoints travel with the water while light passes across them. Both the
// main stroke and the glancing marks use the existing strip buffer.
/** @param {BrushGroup} group @param {number} ox @param {number} oy @param {number} far @param {number} unit */
function reflect(group, ox, oy, far, unit) {
  const { xs, ys } = tide;
  const { radius, kind, strokes, span, c, s } = group;
  const x = ox + group.x,
    y = oy + group.y;
  if (
    (x + radius) * xs < 0 ||
    (x - radius) * xs > viewState.W ||
    (y + radius) * ys < 0 ||
    (y - radius) * ys > viewState.H
  )
    return;
  const spark = kind === 'glint',
    fold = kind === 'fold';
  const k = motion.clock * group.rate;
  const clock = k * (spark ? 1.12 : 0.73);
  const st = sin(clock),
    ct = cos(clock);
  const contrast = spark ? T.ripple : fold ? T.curl : 1;
  const gain =
    (spark ? 1.63 : fold ? 1.13 : 1.51) *
    contrast *
    (1 - (spark ? 0.54 : 0.34) * far) *
    (1 - 0.38 * ease((unit - 1.44) / 2.75));
  for (let j = 0; j < strokes.length; j++) {
    const { data, phase, width } = strokes[j];
    const light = 0.5 + 0.5 * cos(phase + k * (spark ? 1.8 : 0.93));
    const power = gain * (spark ? light ** 2 : 0.64 + 0.36 * light);
    if (power < 0.044) continue;
    const v = phase + clock;
    const dx = span * sin(v) * (spark ? 0.24 : fold ? 0.035 : 0.19),
      dy = span * cos(v) * (spark ? 0.038 : 0.026);
    const u = x + dx * c - dy * s,
      w = y + dy * c + dx * s;
    const amp = span * (fold ? 0.105 : spark ? 0.042 : 0.087);
    for (let i = 0; i < data.length; i += 5) {
      const f = data[i + 3] * ct - data[i + 4] * st;
      const flash = spark ? 0.81 + 0.23 * f : 0.82 + 0.57 * max(0, f) ** 3;
      draft(
        (u + data[i] - s * amp * f) * xs,
        (w + data[i + 1] + c * amp * f) * ys,
        width * (0.94 + 0.24 * f),
        data[i + 2] * power * flash,
      );
    }
    commitStroke();
  }
}

const tile = { i: 0, j: 0 };

/** @param {number} far @param {number} withdraw */
function drawSky(far, withdraw) {
  const { dx, dy, xs, ys } = tide,
    xmax = dx + viewState.W / xs,
    ymax = dy + viewState.H / ys,
    unit = sqrt(xs * ys);
  const nowX = motion.cam.x / MW,
    nowY = motion.cam.y / MH;
  const old = tide.gain;
  const strength = old * (0.84 + 0.16 * far);
  // Transform the camera into the oblique lattice. Test true stroke bounds
  // in each neighbouring copy instead of clipping paths on a cell boundary.
  for (const flow of currents) {
    const { idx, p, kind, rays, chunks, speed, groups } = flow;
    tide.gain = kind >= 2 ? strength * (1 - withdraw) : strength;
    if (!tide.gain) continue;
    for (const group of groups) {
      const du = nowX - group.x / MW,
        dv = nowY - group.y / MH;
      const { i: a, j: b } = latticeToTile(du, dv, tile);
      // Near a corner of a wide viewport a second copy may be visible.
      for (let i = a - 1; i <= a + 1; i++)
        for (let j = b - 1; j <= b + 1; j++)
          reflect(group, (3 * i - 2 * j) * MW - dx, (2 * i + 3 * j) * MH - dy, far, unit);
    }
    const phase = motion.clock * (0.24 + 0.046 * sin(2.4 * idx)),
      st = sin(phase),
      ct = cos(phase);
    const tone = kind === 3 ? 0.43 + 0.49 * far : 1 - (kind === 1 ? 0.025 : 0.17) * far;
    for (const c of chunks) {
      const U = nowX - ((c.r + c.l) * 0.5) / MW,
        V = nowY - ((c.u + c.d) * 0.5) / MH;
      const { i: A, j: B } = latticeToTile(U, V, tile);
      for (let a = A - 1; a <= A + 1; a++)
        for (let b = B - 1; b <= B + 1; b++) {
          const xx = (3 * a - 2 * b) * MW,
            yy = (2 * a + 3 * b) * MH;
          if (c.r + xx < dx || c.l + xx > xmax || c.d + yy < dy || c.u + yy > ymax) continue;
          const ox = xx - dx,
            oy = yy - dy;
          const range = c.i + c.n;
          for (const r of rays) {
            const ar = r.seq,
              travel = motion.clock * speed * r.current + r.delay,
              period = r.repeat,
              half = period * 0.5,
              tint = tone * (r.dots ? 0.91 - 0.36 * far : 1),
              weight = r.w * (0.91 + 0.09 * min(2, unit));
            let n = 0;
            const step = far > 0.68 && c.coarse && !r.dots ? 2 : 1;
            for (let i = c.i; i < range; i = i === range - 1 ? range : min(i + step, range - 1)) {
              const next = min(i + step, range - 1);
              if (r.dots && r.seq[i * 5 + 2] === 0) continue;
              const k = i * 5,
                q = p[i],
                s = q.s;
              const oscillate = r.sin[i] * ct - r.cos[i] * st;
              const x = (ar[k] + ox + ar[k + 3] * oscillate) * xs,
                y = (ar[k + 1] + oy + ar[k + 4] * oscillate) * ys;
              if (x < -45 || x > viewState.W + 45 || y < -45 || y > viewState.H + 45) {
                if (n > 0) commitStroke();
                n = 0;
                continue;
              }
              const tau = mod(s - travel + half, period) - half;
              const accent = max(0, 1 - abs(tau) / r.spread);
              const alpha = ar[k + 2] * tint * (0.92 + 0.17 * oscillate + 1.14 * accent * accent);
              if (r.dots) {
                if (i < range - 1) bead(x, y, 0.84 + alpha * 2, alpha * 1.43);
              } else {
                draft(x, y, weight * (0.95 + 0.16 * oscillate + 0.17 * accent), alpha);
                n++;
              }
              if (
                r.hero &&
                i < range - 1 &&
                tau <= 0 &&
                p[next].s - s + tau > 0 &&
                q.t > 0.02 &&
                q.t < 0.98
              ) {
                const blend = -tau / (p[next].s - s);
                const off = next * 5,
                  flutter = r.sin[next] * ct - r.cos[next] * st;
                const X = mix(x, (ar[off] + ox + ar[off + 3] * flutter) * xs, blend),
                  Y = mix(y, (ar[off + 1] + oy + ar[off + 4] * flutter) * ys, blend);
                // Interpolate the glint as well as its position. A bead
                // should not flash as it crosses a subdivision boundary.
                const shine = mix(ar[k + 2], ar[off + 2], blend) * tint;
                bead(X, Y, (1.28 + min(0.91, shine)) * (1 - 0.23 * far), shine * 2.24);
              }
            }
            if (n) commitStroke();
          }
          if (kind === 1 || kind === 0) {
            for (let j = c.i; j < range - 1; j++) {
              const q = p[j],
                o = p[j + 1];
              let t = mod(q.s - motion.clock * speed * 1.7 + idx * 152, 1307);
              if (t + o.s - q.s < 1307 || q.t < 0.02 || q.t > 0.98 || q.w < 7) continue;
              const v = (1307 - t) / (o.s - q.s),
                x = (ox + mix(q.x, o.x, v)) * xs,
                y = (oy + mix(q.y, o.y, v)) * ys;
              if (x < -85 || y < -85 || x > viewState.W + 85 || y > viewState.H + 85) continue;
              const strength = min(1, (q.w - 7) / 23) * min(1, 11 * q.t, 11 * (1 - q.t));
              const turn = atan2(-q.nx * ys, q.ny * xs) + (speed > 0 ? 0 : PI);
              if (far < 0.99)
                swimmer(
                  x,
                  y,
                  turn,
                  clamp(unit ** 0.74, 0.45, 3.22),
                  motion.clock * 3.78 + idx,
                  strength * (1 - far) * 0.88,
                );
              if (far > 0.02) {
                const size = far * strength * (0.38 + 0.29 * sin(q.s * 0.0051 + idx));
                const rx = cos(turn) * 8,
                  ry = sin(turn) * 8;
                bead(x, y, 1.48, size * 1.46);
                draft(x - rx, y - ry, 0.72, 0);
                draft(x, y, 1.3, size);
                draft(x + rx, y + ry, 0.72, 0);
                commitStroke();
              }
            }
          }
        }
    }
  }
  tide.gain = old;
}

export { skyWeight, drawSky };
