import { MH, MW, motion, portrait, viewState } from '../app/session.js';
import { classOf, mod } from '../engine/space.ts';
import { bead, commitStroke, draft, tide } from './strokes.js';
import { PI, TAU, abs, clamp, cos, ease, max, min, mix, rng, sin, sqrt } from '../shared/math.js';
import { skyWeight } from './flow-sky.js';

function initTide() {
  const tiers = portrait
    ? [
        [3, 5],
        [6, 11],
        [14, 25],
      ]
    : [
        [5, 4],
        [11, 8],
        [25, 17],
      ];
  for (let z = 0; z < tiers.length; z++) {
    const [nx, ny] = tiers[z],
      w = MW / nx,
      h = MH / ny,
      span = sqrt(w * h),
      maps = [];
    for (let id = 0; id < 13; id++) {
      const rand = rng(31987 + id * 87139 + z * 315937),
        sheet = [];
      for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx; i++) {
          const q = rand();
          const kind = q < 0.21 ? 0 : q < 0.47 ? 1 : q < 0.8 ? 2 : 3;
          const phase = TAU * rand(),
            turn = (rand() - 0.5) * 1.6 + 0.35 * sin(id * 3.76 + phase);
          const l = span * (0.45 + 0.57 * rand());
          sheet.push({
            x: 0.12 + rand() * 0.76,
            y: 0.09 + rand() * 0.82,
            kind,
            turn,
            l,
            hand: rand() > 0.5 ? 1 : -1,
            phase,
            tone: 0.5 + 0.5 * rand(),
            angle: 0.26 + 0.57 * rand(),
            speed: (0.13 + rand() * 0.25) * (rand() < 0.5 ? 1 : -1),
            n: Math.floor(4 + rand() * 8),
            seed: rand(),
            tilt: rand() * 1.75 - 0.9,
          });
        }
      maps.push(sheet);
    }
    tide.maps.push({ maps, nx, ny, w, h, span });
  }
}

/** @param {FanCell} cell @param {number} x @param {number} y @param {number} l @param {number} opacity @param {number} level */
function eddy(cell, x, y, l, opacity, level) {
  const { phase: p, hand: sign, kind, n, seed } = cell;
  const t = cell.speed * motion.clock;
  const angle = cell.turn + 0.13 * sin(p + t);
  const c = cos(angle),
    s = sin(angle),
    aspect = cell.angle;
  const loops = kind === 0;
  const count = loops ? n + 3 : n;
  const samples = clamp(Math.ceil(l * (loops ? 0.136 : 0.071)), loops ? 24 : 14, loops ? 112 : 72);
  // Project the viewport onto the two axes of this fan. The cell circle
  // admits partial cells with most of their strokes off-screen at close zoom.
  // Bound whole curves (including their highlights), never individual samples.
  // During page displacement and pointer impulses keep the full geometry.
  const crop = !(tide.aperture || tide.impulse);
  const halfW = viewState.W * 0.5,
    halfH = viewState.H * 0.5;
  const cx = halfW - x,
    cy = halfH - y;
  const mx = (cx * c + cy * s) / l,
    my = (cy * c - cx * s) / l;
  const pad = tide.hand ? 77 : 31;
  const rx = (halfW * abs(c) + halfH * abs(s) + pad) / l;
  const ry = (halfW * abs(s) + halfH * abs(c) + pad) / l;
  const xMin = mx - rx,
    xMax = mx + rx;
  const yMin = (my * sign - ry) / aspect,
    yMax = (my * sign + ry) / aspect;
  const fineWeight = ease((motion.cam.z - 0.54) / 0.4);
  // Long and short strokes alternate with deliberate gaps inside each fan.
  for (let j = 0; j < count; j++) {
    const q = j / (count - 1),
      h = q * q;
    const weight = j > 1 && j % 2 === 0 ? fineWeight : 1;
    if (weight < 0.015) continue;
    const a = t + p + q * 1.85;
    const ink =
      opacity * weight * (j === 1 ? 1.28 : j === count - 3 ? 1.07 : 0.69 + 0.31 * cos(1.68 * j + t * 0.73));
    const width = j === 1 ? 1.36 : j % 3 === 0 ? 1.05 : 0.88;
    const start = clamp(0.05 + 0.18 * sin(j * 3.89 + p) + q * 0.1, 0, 0.34);
    const end = 1 - 0.25 * (0.5 + 0.5 * cos(3.31 * j + q * 2 + t * 0.81 + p));
    const r0 = 0.12 + 0.76 * (0.29 * q + 0.71 * h),
      bend = 0.6 + cell.tilt * 0.55;
    const evolve = cos(0.67 * a + q * 1.33);
    const broken = j === 3 && seed < 0.44;
    const offset = kind === 3 ? 0.6 * sin(a * 0.86) : 0;
    const driftX = kind === 2 ? 0.16 * sin(q * 2 + t * 0.62) : 0;
    if (crop) {
      const v0 = 2 * start - 1,
        v1 = 2 * end - 1;
      if (loops) {
        const radius = r0 * (0.617 + 0.38 * end);
        if (
          xMin > 0.88 * radius + 0.36 ||
          xMax < -0.88 * radius - 0.12 ||
          abs(my) > ry + 0.82 * aspect * radius + 0.13 * abs(cell.tilt)
        )
          continue;
      } else if (kind === 1) {
        // x(e) is monotone on [-1.12,1.12]. Bound both oscillations in y.
        const a0 = v0 + 0.12 * evolve,
          a1 = v1 + 0.12 * evolve;
        if (
          xMin > 1.19 * a1 - 0.37 * q * a1 * a1 + 0.24 * h ||
          xMax < 1.19 * a0 - 0.37 * q * a0 * a0 + 0.24 * h
        )
          continue;
        const span = 0.34 + 0.58 * h;
        if (yMin > span + 0.22 * q + 0.27 * max(a0 * a0, a1 * a1) || yMax < 0.22 * q - span) continue;
      } else if (kind === 2) {
        const mid = (h - 0.28) * 0.62,
          span = abs(h - 0.28) * 0.47 + 0.44;
        if (xMin > 1.35 * v1 + driftX || xMax < 1.35 * v0 + driftX || yMin > mid + span || yMax < mid - span)
          continue;
      } else {
        if (xMin > 1.14 * v1 + 0.48 * q * (1 - start) ** 2 || xMax < 1.14 * v0 - 0.6 * h) continue;
        const span = 0.62 + 0.69 * q + 0.1 * h;
        if (yMin > span + 0.59 * q * end * end || yMax < 0.59 * q * start * start - span) continue;
      }
    }
    for (let i = 0; i <= samples; i++) {
      if (broken && i % 3 !== 0 && j !== count - 3) continue;
      const u = i / samples,
        f = mix(start, end, u),
        v = f * 2 - 1;
      let xx, yy;
      if (loops) {
        const theta = sign * (f * 5.58 + 0.6 * evolve - 0.74 * q + cell.tilt);
        const rad = r0 * (0.55 + 0.38 * f + 0.067 * sin(theta * 3 + a * 0.43));
        xx = 0.88 * rad * cos(theta) + 0.24 * v * v + 0.12 * f * evolve;
        yy = 0.82 * aspect * rad * sin(theta) + 0.13 * v * v * cell.tilt;
      } else if (kind === 1) {
        // The individual barbs fold under a moving crest.
        const e = v + 0.12 * evolve;
        xx = 1.19 * e - 0.37 * q * e * e + 0.24 * h;
        yy =
          aspect *
          sign *
          (0.21 * cos(e * 3.7 + a * 0.33) +
            (0.13 + 0.58 * h) * sin(e * 2.34 + bend + t * 0.43) +
            0.22 * q +
            0.27 * e * e);
      } else if (kind === 2) {
        xx = 1.35 * v + driftX;
        yy =
          sign *
          aspect *
          ((h - 0.28) * (0.62 + 0.47 * cos(v * 3.13 + p + t)) +
            0.28 * sin(2.84 * v + 0.54 * q + t * 0.74) +
            0.16 * sin(4.7 * v + p - 0.31 * t));
      } else {
        const m = 1 - f;
        xx = 1.14 * v + 0.48 * q * m * m - 0.6 * sin(2.9 * f) * h;
        yy =
          sign *
          aspect *
          ((0.62 + q * 0.69) * cos(f * 2.3 + offset) + 0.59 * q * f * f + 0.1 * h * sin(f * 4.21 + a));
      }
      const px = x + l * (c * xx - s * yy),
        py = y + l * (s * xx + c * yy);
      const edge = min(1, u * 5, (1 - u) * 4.6);
      const crest = max(0, cos(u * 6.81 - t * 2.9 + q * 1.6 + p));
      const crest2 = crest * crest,
        crest4 = crest2 * crest2;
      const light = ink * edge * (0.61 + 0.31 * crest + 0.51 * crest4 * crest4);
      if ((j === 1 || j === count - 3) && i % 2 === 0) {
        const dust = cos(i * 41 + p + j * 17);
        const glow = light * max(0, 0.29 + 0.71 * cos(u * 9 - p - t * 1.7 + j));
        const dist = 4 + 4 * evolve + 13 * dust;
        bead(px - s * dist, py + c * dist, 0.53 + 0.77 * dust * dust, glow * 1.28);
      }
      if (broken) {
        if (i % 3 === 0) bead(px, py, 0.84, light * 1.9);
      } else draft(px, py, width * min(1, 0.52 + edge), light);
    }
    if (!broken) commitStroke();
  }
  // Flecks echo a fraction of a curve. Uneven spacing keeps even a still frame legible.
  const k = level === 0 ? 20 : 12;
  for (let i = 0; i < k; i++) {
    const age = mod(seed * 29 + i * 0.61803 + t * 0.109, 1),
      v = 2 * age - 1;
    const xx = v * (1.23 + 0.27 * sin(i)),
      yy = aspect * (0.18 * cos(v * 3.11 + t) + 0.44 * sin(37 * i + p) + 0.28 * cell.tilt * v * v);
    const px = x + l * (c * xx - s * yy),
      py = y + l * (s * xx + c * yy);
    const light = opacity * (0.76 + 1.16 * cos(p + 2.43 * i + t * 2.8) ** 2) * sin(PI * age);
    bead(px, py, 0.61 + (i % 5 === 0 ? 0.88 : 0.31), light);
    if (i % 6 === 0 && light > 0.065) {
      draft(px - c * 9, py - s * 9, 0.72, 0);
      draft(px, py, 0.94, light);
      commitStroke();
    }
  }
}

/** @param {number} level @param {number} strength @param {CollectFan} [collect] */
function windTier(level, strength, collect) {
  if (strength < 0.008) return;
  const { maps, w, h, span, nx, ny } = tide.maps[level];
  const { dx, dy, xs, ys } = tide,
    scale = sqrt(xs * ys);
  const extent = (span * 2.2 * max(xs, ys)) / scale;
  const maxJ = Math.floor((dy + viewState.H / ys + extent) / h),
    maxI = Math.floor((dx + viewState.W / xs + extent) / w);
  for (let j = Math.floor((dy - extent) / h); j <= maxJ; j++) {
    const row = Math.floor(j / ny),
      off = mod(j, ny) * nx;
    for (let i = Math.floor((dx - extent) / w); i <= maxI; i++) {
      const col = Math.floor(i / nx);
      const cell = maps[classOf(col, row)][off + mod(i, nx)];
      const x = ((i + cell.x) * w - dx) * xs,
        y = ((j + cell.y) * h - dy) * ys;
      const size = cell.l * scale,
        d = size * (cell.kind === 0 ? 1.23 : 1.93);
      if (x < -d || x > viewState.W + d || y < -d || y > viewState.H + d) continue;
      if (collect) collect(cell, x, y, size, strength * cell.tone, level);
      else eddy(cell, x, y, size, strength * cell.tone, level);
    }
  }
}

/** @param {CollectFan} [collect] */
function fans(collect) {
  const z = motion.cam.z, far = skyWeight();
  const one = ease((z - 1.1) / 1.92), two = ease((z - 2.86) / 3.2), third = ease((z - 6) / 5.2);
  windTier(0, 0.215 * (1 - 0.9 * one) * (1 - two) * (1 - ease((far - 0.75) * 4)), collect);
  windTier(1, 0.26 * one * (1 - 0.79 * two) * (1 - third), collect);
  windTier(2, 0.34 * two, collect);
}

export { fans, initTide };
