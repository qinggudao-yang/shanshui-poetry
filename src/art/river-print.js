import { required } from '../shared/required.js';
import { knife } from './knife.js';
import { tower, gate, garden, cottage } from './architecture.js';
import { sprig } from './sprig.js';
import { TAU } from '../shared/math.js';

// Oval glaze with a clear centre. Each wash is laid on transparent paper.
/** @param {Knife} options @param {number} x @param {number} y @param {number} rx @param {number} ry @param {string} rgb @param {number} opacity */
function air({ g }, x, y, rx, ry, rgb, opacity) {
  g.save();
  g.translate(x, y);
  g.scale(rx, ry);
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  const stops = [[0, 1], [0.42, 0.59], [0.74, 0.17], [1, 0]];
  for (const [pos, a] of stops)
    grad.addColorStop(pos, 'rgba(' + rgb + ',' + a * opacity + ')');
  g.fillStyle = grad;
  g.fillRect(-1, -1, 2, 2);
  g.restore();
}

/** @param {Knife} p @param {number} x @param {number} y @param {number} r @param {boolean} moon */
function sky(p, x, y, r, moon) {
  const { g, night, line, dot, random } = p;
  air(
    p,
    x,
    y,
    r * 3.9,
    Math.min(y - 2, r * 2.7),
    moon ? (p.tones?.blue || (night ? '79,135,170' : '98,140,160')) : (p.tones?.gold || '218,146,81'),
    moon ? 0.17 : 0.13,
  );
  const tint = moon ? p.tones.moon : p.tones.sun;
  // Layered circular overprint, silver at the rim, lightly stained below.
  g.save();
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.clip();
  const disk = g.createLinearGradient(x - r * 0.35, y - r, x + r * 0.2, y + r);
  for (const [at, a] of [
    [0, 1],
    [0.61, 0.75],
    [1, 0.27],
  ]) {
    const opacity = night ? (moon ? 0.37 : 0.26) : moon ? 0.98 : 0.32;
    disk.addColorStop(at, 'rgba(' + tint + ',' + opacity * a + ')');
  }
  g.fillStyle = disk;
  g.fillRect(x - r, y - r, r * 2, r * 2);
  g.restore();
  /** @param {number} from @param {number} to @param {number} w @param {number} a */
  const arc = (from, to, w, a) => {
    const pts = [];
    for (let i = 0; i <= 32; i++) {
      const t = from + ((to - from) * i) / 32;
      pts.push(x + Math.cos(t) * r, y + Math.sin(t) * r);
    }
    line(pts, w, moon ? 'soft' : 'gold', a);
  };
  arc(0.35, 4.36, 0.87, 0.77);
  arc(4.39, TAU + 0.18, 0.68, 0.58);
  // Brush skips where the two blocks meet along the horizon.
  for (let i = 0; i < 48; i++) {
    const t = random() * TAU,
      d = r * Math.sqrt(random());
    dot(x + d * Math.cos(t), y + d * Math.sin(t), random() * 0.82, 0.38, 'soft', 0.21);
  }
  for (const [dx, dy, w, rise] of [
    [-3.8, 0.27, 4.1, -0.14],
    [-2.9, 0.32, 2.72, -0.12],
    [-0.64, -0.29, 4.23, 0.12],
    [-0.08, -0.25, 2.3, 0.07],
    [-1.55, 0.74, 4.25, -0.06],
  ]) {
    const left = x + dx * r,
      top = y + dy * r;
    const pts = [
      left,
      top,
      left + w * r * 0.32,
      top - 1.4,
      left + w * r * 0.52,
      top + rise * r,
      left + w * r * 0.73,
      top + rise * r - 1.25,
      left + w * r,
      top - 2.4,
    ];
    line(pts, 0.83, 'soft', 0.64);
    if (w > 3) {
      washCloud(p, pts, moon);
      line(
        pts.map((v, i) => (i % 2 ? v + 2.1 : v + 6)),
        0.51,
        'soft',
        0.46,
      );
    }
  }
}

/** @param {Knife} p @param {number[]} pts @param {boolean} moon */
function washCloud(p, pts, moon) {
  const [x, y, a, b, c, d, e, f, u, v] = pts;
  p.wash([...pts, u - 26, v + 2, e + 5, f + 3, c - 8, d + 1.2, a - 12, b + 3, x, y], moon ? 'blue' : 'clay', 0.095);
}

/** @param {Knife} p @param {number} x @param {number} y @param {number} span */
function geese(p, x, y, span) {
  for (const [dx, dy, s] of [
    [0, 0, 1],
    [-24, 13, 0.76],
    [23, 7, 0.64],
    [-42, 16, 0.48],
  ]) {
    const w = span * s,
      u = x + dx,
      v = y + dy;
    p.line(
      [u - w, v - 1, u - 0.55 * w, v - 0.34 * w, u, v, u + w * 0.52, v - 0.45 * w, u + w, v - 0.41 * w],
      1.8 * s,
      'ink',
      0.87,
    );
    p.line([u - 0.16 * w, v - 1, u, v + 1, u + w * 0.38, v + 0.5], 1.27 * s, 'ink', 0.81);
  }
}

/** @param {Knife} p @param {number} x @param {number} y @param {number} span @param {number} depth @param {number} count */
function ripples(p, x, y, span, depth, count) {
  for (let i = 0; i < count; i++) {
    const v = p.random(),
      k = p.random(),
      d = v * v * depth;
    const a = x + (span - 30) * (k - 0.5),
      w = (5 + Math.min(80, span * 0.32) * p.random() ** 2) * (1 - v * 0.46);
    const b = y + d;
    p.line(
      [a - w * 0.6, b, a - w * 0.1, b + 0.45, a + w * 0.38, b - 0.13, a + w * 0.59, b + 0.09],
      0.5 + p.random() * 0.86,
      i % 5 ? 'soft' : 'gold',
      (0.19 + 0.56 * p.random()) * (1 - 0.81 * v) * (1 - (k * 2 - 1) ** 2),
    );
  }
}

// Receding strips of land. The skyline is cut in long, shallow sweeps;
// short upright strokes are poplars, not a second serrated contour.
/** @param {Knife} p @param {number} x @param {number} y @param {number} w @param {number} h */
function sandbar(p, x, y, w, h, trees = true) {
  const { g, line, wash, random, dot } = p;
  g.save();
  g.translate(x, y);
  g.scale(w / 360, h / 42);
  const shore = [
    0, 0, 46, -5, 70, -9, 80, -7, 105, -12, 131, -11, 156, -16, 181, -18, 205, -15, 242, -16, 265, -9, 301, -6, 360,
    0,
  ];
  wash(shore, 'jade', 0.15);
  line(shore, 1.1, 'soft', 0.58);
  wash([16, 1, 78, -3, 99, -6, 167, -4, 187, -7, 202, -6, 220, -8, 275, -5, 321, 0], 'blue', 0.16);
  line([-12, 0.5, 85, -0.5, 207, 0.8, 272, -0.5, 366, 0], 1.45, 'ink', 0.63);
  line([24, 3, 201, 2, 315, 4], 1, 'soft', 0.63);
  if (trees)
    for (const [u, v, h, n] of [
      [69, -7, 8, 6],
      [101, -10, 15, 6],
      [117, -11, 26, 4],
      [144, -13, 7, 5],
      [208, -11, 12, 9],
      [243, -8, 7, 4],
    ]) {
      for (let i = 0; i < n; i++) {
        const x = u + random() * 20 - 10,
          y = v + random() * 4,
          size = h * (0.41 + random() * 0.68);
        const lean = (random() - 0.48) * 0.29 * size;
        line([x, y, x + lean * 0.55, y - size * 0.54, x + lean, y - size], 0.91, 'soft', 0.76);
        for (let j = 0; j < 5; j++) {
          const a = x + lean + (random() - 0.5) * size * 0.48,
            b = y - size * (0.38 + random() * 0.57);
          line([x + lean * 0.46, y - size * 0.37, a, b], 0.8, 'soft', 0.56);
          dot(a, b, 1 + random() * 3, 0.65 + random() * 1.22, 'shade', 0.2);
        }
      }
    }
  g.restore();
}

/** @param {Knife} p @param {number} x @param {number} y @param {number} scale */
function reeds(p, x, y, scale) {
  const { line, random, g, wash } = p;
  g.save();
  g.translate(x, y);
  g.scale(scale, scale);
  wash([-65, 1, -32, -5, -10, -6, 19, -3, 78, 2, 4, 5], 'jade', 0.17);
  for (let i = 0; i < 37; i++) {
    const a = (random() - 0.5) * 94,
      h = (0.4 + Math.sin(a * 0.135 + 0.7) ** 2 * 0.6) * (11 + random() * 49);
    const lean = 12 + a * 0.19 + random() * 21 - 8;
    const base = random() * 5 - 2,
      end = a + lean;
    line([a, base, a + lean * 0.3, -h * 0.63, end, -h], 0.76, 'ink', 0.72);
    if (i % 4 === 0) line([end, -h, end + lean * 0.28, -h - 5, end + lean * 0.69, -h - 7], 2.2, 'clay', 0.78);
    else
      line([a, base, a + lean * 0.61, -h * 0.56, a + lean * 1.4, -h * 0.58], 0.7 + random() * 1.1, 'shade', 0.67);
  }
  for (let i = 0; i < 13; i++) {
    const a = random() * 105 - 86,
      b = random() * 8 - 2;
    line([a, b, a + 27, b - 0.7, a + 35 + random() * 41, b + 0.2], 0.4 + random(), 'ink', 0.63);
  }
  g.restore();
}

/** @param {Knife} p @param {PlateSpec} spec @param {number} x @param {number} y @param {number} k */
function boat(p, spec, x, y, k, fishing = false) {
  const { g, line, dot, wash, night } = p;
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  const hull = [-57, -8, -48, -5, -21, -3, 7, -3, 38, -5, 58, -11, 49, -3, 39, 1, -29, 2, -45, 0, -53, -4];
  wash(hull, 'shade', night ? 0.68 : 0.46);
  line(hull, 1.95, 'ink', 1);
  line([-51, -4, -15, 0, 30, -1, 50, -6], 1.1, 'gold', 0.93);
  line([-45, -9, -8, -6, 21, -7, 54, -10], 0.94, 'ink', 0.92);
  // Bamboo hoops, mat canopy, dark interior, then the two end faces.
  wash([-34, -6, -32, -17, -27, -21, 0, -20, 7, -16, 11, -6], 'clay', 0.24);
  wash([-7, -6, -6, -14, -3, -18, 2, -19, 7, -17, 10, -6], 'shade', 0.66);
  for (let i = 0; i < 10; i++) {
    const a = -35 + i * 3.13;
    line(
      [a, -6, a + 1.7, -16, a + 5, -20, a + 9, -20.6, a + 13, -18, a + 16.1, -7],
      i % 3 ? 0.62 : 1.42,
      i % 3 ? 'soft' : 'ink',
      0.95,
    );
  }
  line([-29, -21, 2, -20.7, 7, -17], 1.52, 'ink');
  line([-36, -11, -10, -10], 1.25, 'ink');
  for (let i = 0; i < 3; i++) line([-33, -14 - i * 1.5, -7, -13.3 - i * 1.42], 0.6, 'soft', 0.79);
  // The boatman's hat, sleeve, bent knee and long scull.
  dot(25, -20.3, 2.55, 3.2, 'ink', 0.94);
  wash([18, -22, 24, -27, 28, -26, 34, -22, 29, -21, 20, -21], 'clay', 0.84, 0);
  line([17, -21.8, 25, -26.8, 34, -22, 27, -21, 17, -21.8], 1.2, 'ink', 1, 0.16);
  wash([24, -18, 20, -16, 16, -8, 21, -6, 33, -6, 30, -10, 26, -11, 30, -15], 'ink', 0.82);
  line([20, -7, 22, -16, 25, -17, 29, -13, 35, -13], 1.56, 'ink');
  line([20, -7, 24, -13, 28, -9], 0.96, 'paper', 0.8);
  line(fishing ? [30, -11, 53, -29, 73, -32, 86, -25] : [24, -19, 36, -11, 66, 9], 1.48, 'ink');
  if (fishing) line([86, -25, 87, 1], 0.75, 'soft');
  else line([56, 3, 68, 11], 2.6, 'ink', 0.87);
  line([-42, -6, -42, -17, -38, -17], 1.12, 'ink', 0.96, 0.08);
  if (spec.lamp) spec.lampPos = { x: x - 39 * k, y: y - 14 * k, k };
  g.restore();
  ripples(p, x, y + 3, 174 * k, 31 * k, 52);
}

/** @param {Knife} p @param {PlateSpec} spec */
function moonBoat(p, spec) {
  sky(p, 309, 93, 48, true);
  // Two offset, barely printed banks leave an opening under the moon.
  air(p, 186, 203, 174, 31, p.tones?.jade || (p.night ? '52,131,128' : '95,140,153'), 0.11);
  p.wash([14, 214, 57, 212, 83, 203, 114, 198, 144, 201, 168, 198, 221, 206, 253, 207, 292, 213], 'blue', 0.105);
  p.line([16, 214, 48, 213, 95, 209, 144, 210, 184, 208, 228, 212, 293, 213], 0.78, 'soft', 0.38);
  sandbar(p, 32, 223, 271, 44);
  sandbar(p, 245, 229, 320, 27, false);
  air(p, 298, 253, 240, 34, p.tones?.blue || (p.night ? '60,117,136' : '123,169,176'), 0.115);
  ripples(p, 290, 233, 532, 93, 99);
  for (let i = 0; i < 39; i++) {
    const dy = p.random() * 91,
      x = 319 + (p.random() - 0.5) * (62 - dy * 0.38);
    p.line(
      [x - 2 - p.random() * 12, 231 + dy, x + 8, 231 + dy + 0.4],
      0.7 + p.random() * 1.35,
      p.night ? 'soft' : '255,254,236',
      0.72,
    );
  }
  reeds(p, 102, 298, 0.78);
  reeds(p, 157, 291, 0.49);
  boat(p, spec, 389, 278, 0.92);
}

/** @param {Knife} p @param {PlateSpec} spec */
function coldShore(p, spec) {
  const { line, wash, random, g } = p;
  sandbar(p, 85, 258, 474, 51, false);
  ripples(p, 333, 267, 456, 61, 99);
  const bank = [26, 293, 78, 269, 137, 230, 158, 227, 188, 236, 211, 256, 226, 282, 265, 297, 347, 307];
  wash(bank, 'paper', 0.96);
  wash(bank, 'blue', 0.15);
  for (let i = 0; i < 54; i++) {
    const x = 65 + random() * 225,
      y = 276 + random() * 27;
    line([x - 10, y, x, y - random() * 2, x + 1 + random() * 24, y - 0.75], 0.84, 'soft', 0.43);
  }
  line(bank, 2.2, 'soft', 0.84);
  for (let i = 0; i < 42; i++) {
    const x = 64 + random() * 151,
      y = 290 - Math.sin(((x - 55) / 173) * Math.PI) * (33 + random() * 21);
    line([x, y, x - 8, y + 12, x - 11 - random() * 17, y + 23], 0.5 + random(), 'soft', 0.55);
  }
  /** @param {number} x @param {number} y @param {number} angle @param {number} len @param {number} r */
  function branch(x, y, angle, len, r) {
    const dx = Math.cos(angle) * len,
      dy = Math.sin(angle) * len;
    const a = x + dx * 0.49 + dy * 0.16,
      b = y + dy * 0.49 - dx * 0.16;
    line([x, y, a, b, x + dx, y + dy], r, 'ink', 0.92, 0.24);
    if (r > 1.5) line([x - r * 0.51, y, a - r * 0.5, b, x + dx - 1, y + dy], r * 0.31, 'soft', 0.94);
    if (r < 0.95) return;
    branch(x + dx, y + dy, angle + 0.49 * random() - 0.24, len * 0.73, r * 0.66);
    branch(a, b, angle + (0.39 + random() * 0.53) * (random() < 0.5 ? -1 : 1), len * 0.62, r * 0.59);
  }
  branch(132, 245, -1.43, 71, 9);
  branch(169, 245, -1.12, 49, 6);
  for (const [x, y] of [
    [132, 245],
    [169, 245],
  ]) {
    for (let i = 0; i < 6; i++) {
      const dx = (random() - 0.5) * 58;
      line([x, y - 12, x + dx * 0.21, y - 2, x + dx * 0.64, y + 2, x + dx, y + random() * 11], 1.46, 'soft', 0.93);
    }
  }
  for (let i = 0; i < 116; i++) {
    const x = 43 + random() * 478,
      y = 44 + random() * 228;
    p.dot(x, y, 0.6 + random() * 0.79, 0.76, p.night ? 'soft' : 'paper', 0.7);
  }
  g.save();
  g.translate(192, 125);
  wash([-6, -3, -1, -1, 2, -4, 6, -4, 4, 0, 7, 1, -4, 1], 'ink', 0.8, 0);
  g.restore();
  boat(p, spec, 378, 290, 0.84, true);
}

// One low block runs the length of the roll. Tiny roofs break the horizontal.
/** @param {Knife} p @param {PlateSpec} spec */
function folio(p, spec) {
  const { line, wash, random } = p;
  sandbar(p, 17, 75, 468, 48);
  sandbar(p, 312, 70, 309, 30, false);
  sandbar(p, 734, 77, 419, 36, false);
  ripples(p, 561, 78, 1010, 34, 154);
  if (spec.scene === 'snow-crag') {
    line([38, 22, 96, 5, 116, 18, 147, 11, 175, 24, 243, 26, 284, 59, 366, 73], 1.5, 'soft');
    line([40, 44, 136, 33, 211, 48, 283, 45, 345, 67], 2.25, 'ink');
    for (let i = 0; i < 23; i++) {
      const x = 53 + i * 10,
        y = 34 + Math.abs(x - 124) * 0.089;
      line([x, y - 3, x + 1, y + 12], 1, 'ink');
    }
  } else {
    for (const [x, y, k] of [
      [92, 60, 0.53],
      [136, 57, 0.72],
      [217, 56, 1.12],
      [283, 57, 0.67],
      [331, 64, 0.71],
      [838, 69, 0.49],
      [866, 68, 0.52],
    ]) {
      for (let i = 0; i < (k > 1 ? 3 : 1); i++) {
        const h = y - i * 11 * k,
          w = (22 - i * 3) * k;
        const roof = [
          x - w,
          h - 8 * k,
          x - w * 0.5,
          h - 9 * k,
          x - w * 0.32,
          h - 13 * k,
          x + w * 0.35,
          h - 13 * k,
          x + w * 0.63,
          h - 9 * k,
          x + w,
          h - 8 * k,
        ];
        wash(
          [x - w * 0.62, h - 8 * k, x + w * 0.62, h - 8 * k, x + w * 0.62, h + 2, x - w * 0.62, h + 2],
          'clay',
          0.19,
          0,
        );
        wash(roof, 'shade', 0.22);
        line([x - w * 0.76, h, x + w * 0.73, h], 1.4, 'soft');
        for (let j = -4; j < 5; j++) {
          line([x + w * 0.084 * j, h - 13 * k, x + w * 0.156 * j, h - 8 * k], 0.69, 'soft', 0.9);
        }
        line(roof, 1.5, 'ink', 0.83);
        line([x - w, h - 8 * k, x, h - 7 * k, x + w, h - 8 * k], 1.14, 'soft');
        for (let j = -2; j <= 2; j++) line([x + j * w * 0.31, h - 8 * k, x + j * w * 0.31, h], 1.1, 'ink', 0.78);
      }
    }
    wash([70, 63, 185, 61, 199, 55, 231, 55, 238, 61, 357, 63, 368, 72, 66, 73], 'shade', 0.15, 0.04);
    line([64, 71, 156, 70, 189, 71, 193, 56, 238, 56, 242, 71, 355, 72], 1.2, 'soft', 0.95, 0.08);
    line([208, 71, 209, 64, 214, 60, 219, 60, 224, 64, 224, 71], 1.51, 'ink', 0.87);
    for (let i = 0; i < 25; i++) {
      const x = 87 + i * 10;
      line([x, 63, x, 61, x + 6, 61, x + 6, 63, x + 10, 63], 0.82, 'soft', 0.8, 0);
    }
  }
  sandbar(p, 544, 79, 352, 18, false);
  reeds(p, 727, 85, 0.36);
  for (let i = 0; i < 8; i++) {
    const x = 400 + random() * 380;
    line([x - 36, 72, x, 72.55, x + 58, 72], 0.8, 'soft', 0.7);
  }
}

/** @type {Record<string,(p:Knife)=>void>} */
const scenes = { 'high-tower': tower, 'city-gate': gate, 'garden-pavilion': garden, 'cottage-hill': cottage };
/** @param {PlateSpec} spec @param {HTMLCanvasElement|OffscreenCanvas} canvas @param {PlatePalette} palette */
export function carvePlate(spec, canvas, palette) {
  const inlet = spec.layoutSig === 'inlet' && spec.scene === 'high-tower';
  const long = spec.motif === 'scroll-folio';
  const plate = Object.assign(spec, { w: long && !inlet ? 1200 : 600, h: inlet ? 168 : long ? 116 : 360 });
  canvas.width = plate.w * 2;
  canvas.height = plate.h * 2;
  const g = required(canvas.getContext('2d'), '2D context');
  g.scale(2, 2);
  const p = knife(g, spec, palette);
  if (inlet) {
    // Scrollable lyrics on the narrow sheet retain their small river tower.
    // The lower horizon is level with the full-width watermark.
    sandbar(p, 142, 119, 401, 30);
    ripples(p, 309, 131, 455, 28, 67);
    g.save();
    g.translate(42, 1);
    g.scale(0.455, 0.455);
    tower(p);
    g.restore();
    geese(p, 324, 65, 8);
    reeds(p, 402, 136, 0.49);
  } else if (long) folio(p, spec);
  else if (spec.motif === 'shizhuzhai-sprig') {
    // Alternate the direction of growth and the reach of the lateral shoots.
    // Shape, leaf veins and registration marks remain in the same print space.
    const reach = 0.9 + (spec.seed % 11) * 0.01;
    g.translate(300, 180);
    g.scale(spec.seed & 16 && spec.sprig !== 'bamboo' ? -reach : reach, 0.95 + (spec.seed % 6) * 0.01);
    g.translate(-300, -180);
    sprig(p, spec.sprig);
  } else if (spec.motif === 'moon-boat') moonBoat(p, spec);
  else if (spec.motif === 'snow-crag') coldShore(p, spec);
  else {
    const high = spec.motif === 'high-tower';
    if (high || spec.moon) sky(p, high ? 398 : 379, high ? 119 : 130, high ? 36 : 27, spec.moon || spec.rain);
    if (high || spec.motif === 'cottage-hill') {
      // Distant river bend in two transparent impressions, broken by a mist belt.
      const bank = [
        30, 246, 66, 206, 136, 167, 182, 179, 247, 145, 305, 175, 329, 171, 382, 204, 414, 197, 468, 229, 538, 247,
      ];
      p.wash(bank, 'blue', 0.097);
      p.line(bank, 0.91, 'soft', 0.27);
      p.wash(
        [
          77, 250, 148, 220, 189, 208, 255, 190, 284, 192, 319, 207, 357, 202, 399, 221, 428, 232, 470, 240, 540,
          248,
        ],
        'jade',
        0.115,
      );
      air(p, 301, 238, 240, 26, p.night ? (p.tones?.shade || '34,68,76') : (p.tones?.paper || '249,246,232'), 0.32);
      p.line([239, 244, 334, 242, 417, 244, 505, 243, 578, 247], 0.89, 'soft', 0.45);
    }
    if (high && !spec.rain) geese(p, 337, 156, 9);
    sandbar(p, 204, 262, 340, 42);
    ripples(p, 351, 285, 429, 61, 80);
    scenes[spec.motif](p);
    if (high && spec.lamp) boat(p, spec, 442, 296, 0.85);
  }
  return plate;
}
