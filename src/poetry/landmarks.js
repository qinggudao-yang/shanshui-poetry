import { canvasContext, printDot, rectLine, stroke } from '../art/drawing.js';
import { T, rgba } from '../art/paint.js';
import { cos, sin, rng, TAU, PI } from '../shared/math.js';
import { fleckRgb, reflectionRgb } from './palettes.js';

// Each engraving fits the 160 × 80 block reserved by the typesetter.
// Carve the contour once, vary the reflected ink and the fine movements
// within it. No font glyphs or bitmap illustrations are used as signs.
/** @type {Map<string,Path2D>} */
const cuts = new Map();
/** @param {string} path */
function linework(path, alpha = 1, width = 1.4, color = T.etchRgb, wash = 0) {
  let p = cuts.get(path);
  if (!p) cuts.set(path, (p = new Path2D(path)));
  const g = canvasContext.ctx;
  if (wash) {
    g.fillStyle = rgba(color, wash);
    g.fill(p);
  }
  if (alpha > 0) {
    stroke(alpha, width, color);
    g.stroke(p);
  }
}
const gilt = () => fleckRgb(T);
const reed = () => reflectionRgb(T);
/** @param {number} t @param {number} x @param {number} y @param {number} w @param {number} n */
function water(t, x, y, w, n, seed = 9, alpha = 0.65) {
  const r = rng(seed),
    g = canvasContext.ctx;
  for (let i = 0; i < n; i++) {
    const f = r(),
      a = t * (0.52 + f) + i * 2.4;
    const left = x + (r() - 0.5) * w + 1.8 * cos(a);
    const span = w * (0.035 + r() ** 2 * 0.26),
      h = y + 12 * f;
    g.beginPath();
    g.moveTo(left - span * 0.5, h);
    g.quadraticCurveTo(left, h + 1.8 * sin(a), left + span * 0.5, h - 0.45 * cos(a));
    stroke(alpha * (0.9 - 0.57 * f + 0.17 * sin(a)), 0.75 + 0.94 * r(), i % 6 ? T.etchRgb : gilt());
    g.stroke();
  }
}

/** @param {number} t @param {number} x @param {number} y @param {number} scale @param {number} seed */
function plover(t, x, y, scale, seed) {
  const g = canvasContext.ctx;
  g.save();
  g.translate(x + 6 * sin(0.38 * t + seed), y + 2.4 * cos(0.65 * t + seed));
  g.scale(scale, scale);
  const flap = 4.3 * sin(1.78 * t + seed);
  g.beginPath();
  g.moveTo(-12, -3 - flap);
  g.quadraticCurveTo(-5, -6 - 0.4 * flap, 0, 0.5);
  g.quadraticCurveTo(4, -6 - 0.4 * flap, 10, -4 - flap);
  g.quadraticCurveTo(3, -4 - 0.4 * flap, -0.4, 3);
  g.quadraticCurveTo(-5, -4 - 0.4 * flap, -12, -3 - flap);
  g.fillStyle = rgba(T.etchRgb, 0.97);
  g.fill();
  g.restore();
}
/** @param {number} x @param {number} y @param {number} radius @param {string} phase @param {number} alpha */
function ringLight(x, y, radius, phase, alpha) {
  const g = canvasContext.ctx;
  const rg = g.createRadialGradient(x, y, 0, x, y, radius);
  rg.addColorStop(0, rgba(phase, alpha));
  rg.addColorStop(1, rgba(phase, 0));
  g.fillStyle = rg;
  g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

/** @param {number} t */
function moonRiver(t) {
  const g = canvasContext.ctx,
    hue = T.light ? T.etchRgb : T.moonRgb;
  ringLight(-6, -7, 36, hue, 0.19 + 0.03 * sin(0.62 * t));
  // One uninterrupted edge and the lower half in broken silver.
  g.beginPath();
  g.arc(-6, -7, 28, 0.87, 2.35, true);
  stroke(0.89, 1.7, hue);
  g.stroke();
  g.fillStyle = rgba(hue, 0.13);
  g.fill();
  for (let i = 0; i < 11; i++) {
    const a = 4.32 + 0.21 * i;
    g.beginPath();
    g.arc(-6, -7, 26.5 - i * 0.42, a - 2.24 + 0.12 * cos(t * 0.27), a + 0.08 * sin(i));
    stroke(0.58 - 0.034 * i, 1.2, hue);
    g.stroke();
  }
  linework('M-74 14Q-53 10-38 13T-4 13Q3 11 12 12M18 12Q38 11 47 13T72 10', 0.94, 1.2);
  linework('M-60 18Q-27 15-19 17M15 17Q31 15 50 18T72 17M-56 24L-27 22M2 27L31 27', 0.67, 1.04, reed());
  water(t, -8, 14, 48, 19, 44, 0.95);
  water(t, -4, 26, 32, 9, 4, 0.7);
  plover(t, 34, -20, 0.83, 0.8);
  plover(t, 53, -12, 0.67, 2.1);
  plover(t, -52, 1, 0.48, 1.6);
}

/** @param {number} t */
function redCliff(t) {
  const g = canvasContext.ctx;
  linework(
    'M-78 14L-66 8L-59 9L-53 6L-47 6L-36-5L-32-11L-27-6L-20-7L-7 1L4 2L19 12',
    0.55,
    1.15,
    reed(),
    0.14,
  );
  linework('M-54 14L-43 12L-25-2L-21 2L-17 0L-5 6L-3 10L15 15M-66 15L-47 15M-13 13L9 12', 0.62, 1.1, reed());
  linework(
    'M-4 19L5 15L11 10L15-13L22-12L21-22L29-19L37-32L43-31L45-37L50-36L57-21L61-23L63-16L60-8L71 5L69 10L77 17',
    0.96,
    1.57,
    T.etchRgb,
    0.13,
  );
  linework(
    'M-4 19L10 19L17 15L23 16L27 12L47 13L58 9L70 11L74 15L58 16M37-32L33-14L36-11L31 1L30 10M47-35L41-13L42-6L37 4L37 10M56-23L47 0L46 9M20-10L18 8L11 17M29-18L24-5L25 2L18 13',
    0.84,
    1.14,
  );
  linework(
    'M43-31L36-11L40-16L36 7L32 9L43 5L43-12L50-34M25-16L17 7L18 12L23 3L28-13',
    0.66,
    0.83,
    reed(),
    0.42,
  );
  const rand = rng(1918);
  g.beginPath();
  for (let i = 0; i < 32; i++) {
    const x = 21 + rand() * 42;
    const y = (x < 31 ? -14 : x < 52 ? -27 : -15) + rand() * 16;
    g.moveTo(x, y);
    g.lineTo(x - rand() * 5 - 1, y + rand() * 11 + 4);
  }
  stroke(0.42, 0.83);
  g.stroke();
  // Small pine crowns on the exposed lip.
  linework(
    'M35-26L35-36M30-34L39-35M29-37L36-38M53-26L57-33L62-33M54-30L65-30M17-13L14-20L5-19M11-16L22-17',
    0.87,
    1.33,
  );
  water(t, 35, 19, 70, 20, 114);
  water(t, -27, 25, 69, 12, 503);
  g.save();
  g.translate(-22 + 5 * sin(t * 0.36), 19 + 1.1 * cos(t * 0.92));
  g.rotate(0.027 * cos(0.67 * t));
  linework('M-34-4Q-20 1 17-2L29-5Q22 4 15 4L-23 4Z', 0.98, 1.6, T.etchRgb, 0.22);
  linework(
    'M-18-2Q-18-13-11-13L3-13Q10-12 9-2M-11-13Q-5-10-6-1M0-12L0-1M16-1L16-9L20-11L22-6L20-2M18-6L32 5',
    0.95,
    1.21,
  );
  printDot(19, -12, 1.7);
  printDot(-12, -5.4, 2, 0.95, gilt());
  ringLight(-12, -5.4, 8, gilt(), 0.41);
  g.restore();
  plover(t, -17, -23, 0.56, 1.8);
  plover(t, -39, -29, 0.75, 0.42);
}

/** @param {number} t */
function lanterns(t) {
  const g = canvasContext.ctx;
  linework(
    'M-76-22Q-60-19-47-21L-70-16Q-39-11-15-18Q24-28 32-27Q61-24 73-29M-37-15L-27-8Q-10-7 11-17L46-25L65-22',
    0.78,
    1.35,
  );
  linework('M-55-22Q-33-24-12-27L14-33M-7-17L4-11M-19-15L-12-10M4-21L10-16M26-24L33-20', 0.78, 1.1, reed());
  for (const [x, y, k, phase] of [
    [43, -25, 0.78, 1.3],
    [-28, -10, 0.7, 0.1],
    [6, -14, 1, 0.6],
  ]) {
    g.save();
    g.translate(x, y);
    g.rotate(0.042 * sin(t * 1.14 + phase) + 0.09);
    g.scale(k, k);
    const flame = 0.68 + 0.12 * sin(2 * t + phase) + 0.07 * cos(4 * t - phase);
    const c = T.light ? T.sealRgb : T.lanternRgb;
    ringLight(0, 24, 26, c, flame * 0.54);
    linework('M0-1V10M-6 10H6V13H-6ZM-6 35H6V38H-6ZM0 38V43M-2 39L-3 49M2 39L1 48', 0.94, 1.24);
    linework('M-6 13C-20 18-18 32-6 35L6 35C18 32 20 18 6 13Z', 0.98, 1.46, c, flame * 0.39);
    linework('M-5 13Q-14 23-5 35M5 13Q14 23 5 35M0 13V35M-14 20Q0 16 14 20M-14 29Q0 32 14 29', 0.81, 1.08);
    printDot(0, 25, 2.3, flame + 0.16, c);
    g.restore();
  }
  const rand = rng(1427);
  for (let i = 0; i < 21; i++) {
    const v = (rand() + t * (0.036 + 0.044 * rand())) % 1;
    const x = rand() * 134 - 67;
    printDot(x + 5 * sin(i + v * 4), 37 - v * 52, 0.64 + rand() * 0.81, sin(v * PI) * 0.82, gilt());
  }
}

/** @param {number} t */
function lotus(t) {
  const g = canvasContext.ctx;
  const red = gilt();
  water(t, -3, 20, 118, 22, 45);
  linework(
    'M-24 24C-33 8-12 4-21-9M-18 22C-8 1 7 3 4-13M-31 21Q-54 16-55 6M35 25Q51 4 61 10',
    0.94,
    1.3,
    reed(),
  );
  linework(
    'M-60 12Q-54 9-61 4Q-39-2-33 5Q-28 9-37 14Q-55 19-69 12ZM13 20Q12 12 28 11Q36 7 42 12L32 16L49 14Q66 19 41 22L20 23Z',
    0.83,
    1.17,
    reed(),
    0.23,
  );
  linework('M-52 10L-42 7M-54 12L-49 14M25 21L29 16M19 16L28 16M29 13L31 15M32 18L44 20', 0.67, 0.9);
  g.save();
  g.translate(-21 + 1.38 * sin(0.87 * t), -9);
  g.rotate(0.061 * sin(0.72 * t));
  linework(
    'M-1 0Q-18 1-28-16Q-16-16-12-10Q-17-21-15-27Q-7-23-4-15Q-4-26 0-31Q8-24 9-14Q14-22 20-22L17-12Q21-15 27-13Q18 2-1 0Z',
    0.95,
    1.55,
    T.etchRgb,
    0.13,
  );
  linework(
    'M0 0Q-14-10-5-23Q1-17 2-10Q6-20 11-22Q14-6 0 0M-1 0Q-4-11-20-17Q-18-7-1 0Q4-11 21-16Q15-5-1 0',
    0.91,
    1.45,
    red,
    0.26,
  );
  linework('M-2-1Q-12-2-18-8M0-1L2-11M4-2L12-10M-5-3L-9-11', 0.84, 1.1);
  g.restore();
  linework('M4-11Q-3-15 5-28Q14-16 4-11Z', 0.94, 1.15, red, 0.4);
  plover(t, 30, -13, 0.96, 0.76);
  plover(t, 49, -23, 0.62, 1.73);
  plover(t, 57, -2, 0.72, 2.35);
}
/** @param {number} t */
function pine(t) {
  const g = canvasContext.ctx;
  linework(
    'M-17 16L-6 6L1 8L18-9L21-6L28-13L34-11L42-27L45-24L51-27L55-12L62-8L73 14M39-19L32-5L28-3L24 8M55-10L52 6M19-7L12 12',
    0.74,
    1.14,
    reed(),
    0.16,
  );
  linework(
    'M-75 28Q-59 21-56 15L-40 9L-28 18L-11 21L0 28M-63 25L-42 16L-47 25M-38 13L-31 24L-19 26M9 18L21 16L30 10L42 13L46 16L69 18',
    0.92,
    1.36,
    T.etchRgb,
    0.14,
  );
  // An old pine has live bark on the outside of a bend, and long
  // unbroken bare twigs. Let the smaller fans overlap, with sky between.
  linework(
    'M-48 15Q-37 6-40-4L-41-9Q-42-14-38-16Q-27-21-27-25L-13-30M-54 17Q-43 5-45-3L-46-11Q-46-15-42-17Q-32-21-31-26L-12-32',
    0.96,
    1.36,
    T.etchRgb,
    0.24,
  );
  linework(
    'M-44-7Q-58-8-65-20M-52-9L-61-10M-36-17Q-40-22-39-26M-32-21L-23-21Q-20-21-14-26M-41-9Q-27-5-13-12Q-8-16-6-20M-25-8Q-9-1 2-9L13-10M-4-6L4-15M-40 1Q-26 5-19 1',
    0.94,
    1.24,
  );
  linework(
    'M-47 10Q-41 5-42-2M-43-6L-44-11L-42-14M-44-13Q-32-18-29-24M-25-26L-13-29M-61-17L-55-14M-20-4L-11-5M-38 1L-28 1M-51 13L-57 21',
    0.7,
    0.83,
    gilt(),
  );
  const rd = rng(77);
  for (const [x, y, w] of [
    [-63, -18, 11],
    [-57, -13, 8],
    [-40, -26, 9],
    [-29, -29, 12],
    [-16, -31, 14],
    [-15, -23, 9],
    [-5, -18, 12],
    [11, -10, 10],
    [5, -14, 7],
    [-20, 0, 9],
  ]) {
    const pend = rd() * 2 - 1;
    for (let j = 0; j < 3; j++) {
      const u = x + (j - 1) * w * 0.49,
        v = y + pend * (j - 1) * 1.61 - rd() * 3;
      const hue = rd() > 0.48 ? reed() : T.etchRgb;
      const curl = sin(t * 0.76 + x) * 0.45;
      g.beginPath();
      for (let i = 0; i < 12; i++) {
        const f = rd() * 2 - 1;
        const px = u + w * (0.44 + rd() * 0.22) * f + curl;
        const py = v - (1 - f * f) * (rd() * 5 + 1.6) - f * pend;
        g.moveTo(u, v + 1.4);
        g.quadraticCurveTo((u + px) * 0.5 - 1, (v + py) * 0.5 - 1.45, px, py);
      }
      stroke(0.45 + 0.39 * rd(), 0.61 + rd() * 0.39, hue);
      g.stroke();
    }
  }
  // The waterfall runs between the two flanks of a cleft.
  linework('M43-19Q40-15 39-9L33-5Q29 2 29 9L32 4L38-4L39-6Z', 0.86, 0.78, T.etchRgb, 0.39);
  for (let i = 0; i < 10; i++) {
    const f = (i * 0.29 + t * 0.41) % 1;
    printDot(40 - 10 * f + sin(6 * f), -15 + 24 * f, 0.6 + 0.21 * sin(f * PI), sin(PI * f) * 0.96);
  }
  water(t, 20, 19, 95, 27);
  plover(t, 22, -24, 0.48, 1.7);
}
/** @param {number} t */
function zither(t) {
  const g = canvasContext.ctx;
  g.save();
  g.rotate(-0.16);
  linework(
    'M-66-13L51-18L64-12L66 10L52 14L-65 16L-71 12V-8ZM-67 10L57 5L62-8M-58-9L-58 9M48-12L48 4M-71-5L-66-9L50-14L64-8',
    0.89,
    1.54,
    T.etchRgb,
    0.12,
  );
  linework('M-62-6L-61 6', 0.77, 1);
  for (let j = 0; j < 7; j++) {
    const y = -6 + 2.13 * j,
      x = -21 + 3.87 * j;
    rectLine(-60, y, 52, y - 3, 0.77, 0.86, j === 1 || j === 5 ? gilt() : T.etchRgb);
    rectLine(x, y - 2, x + 2, y + 1, 0.78, 1.27);
  }
  for (let i = 0; i < 12; i++) printDot(i * 8 - 50, 12 - i * 0.32, 0.95, 0.78, gilt());
  g.restore();
  // A butterfly lights on the far shoulder of the instrument.
  g.save();
  g.translate(4 + 13 * cos(t * 0.59), -24 + 4 * sin(t * 0.73));
  g.rotate(0.18 * sin(t * 0.41));
  g.scale(1, 0.53 + 0.42 * cos(1.32 * t) ** 2);
  linework('M0 0C-17-13-16-1-10 1C-15 6-9 13 0 2C5 14 16 10 11 1C23-11 12-13 0 0Z', 0.96, 1.5, gilt(), 0.36);
  linework('M0-5V6M-7 1L0 2L8 0', 0.93, 1.3);
  g.restore();
}
/** @param {number} t */
function pipa(t) {
  const g = canvasContext.ctx;
  water(t, 0, 21, 119, 17, 41);
  g.save();
  g.rotate(-0.45);
  g.scale(1.15, 1.15);
  linework(
    'M-22-21C-5-21-1-7 18-5H43L54-10L55-5L46 0L54 6L43 5H20C-1 6-6 21-24 20C-55 19-55-22-22-21Z',
    0.94,
    1.48,
    T.etchRgb,
    0.18,
  );
  linework(
    'M-21-18C-9-18 1-4 17-3L16 3C-4 5-9 18-22 17C-51 17-51-19-21-18ZM-29-7H-25V7H-29ZM-14-9Q-7-14-3-7M-14 9Q-7 14-3 7',
    0.95,
    1.06,
    gilt(),
  );
  for (let j = 0; j < 4; j++) rectLine(-26, j * 2.36 - 3.54, 42, j * 1.38 - 2.07, 0.95, 0.83);
  for (let i = 0; i < 11; i++) {
    const x = -4 + i * 3.64;
    rectLine(x, -5.6, x, 5.6, 0.79, i % 3 ? 0.76 : 1);
  }
  for (let i = 0; i < 4; i++) {
    const x = 35 + i * 3.22;
    const v = i % 2 ? 1 : -1;
    rectLine(x, 4 * v, x, 8 * v, 0.93, 1.07);
    printDot(x, 9 * v, 1.68, 0.96, gilt());
  }
  g.restore();
  g.beginPath();
  for (let j = 0; j < 6; j++) {
    g.moveTo(46, -22);
    g.bezierCurveTo(48, -15, 37 + j + 2 * sin(t), -3, 40 + j + sin(0.81 * t) * 4, 10);
  }
  stroke(0.72, 0.94, gilt());
  g.stroke();
}
/** @param {number} t */
function garden(t) {
  const g = canvasContext.ctx;
  linework(
    'M-72 13L-56 9L-45-7L-37-4L-20-22L-9-19L7-7L15-9L28 4L43 10M-43 11L-25-15L-27-5L-24-1L-28 7M-16-15L-13-2L-17 8M-6-14L-4-1L1 8',
    0.61,
    1.14,
    reed(),
    0.16,
  );
  const rd = rng(2019);
  linework('M-70 22Q-30 16-13 17T15 16Q31 15 54 9M-63 30C-40 22-5 30 19 19L58 15', 0.69, 1.32);
  for (let j = 0; j < 13; j++) {
    const f = j / 12,
      x = -61 + 114 * f + rd() * 4,
      y = 36 - 10 * f - rd() * 5;
    const v = rd() * 8 - 4,
      h = 16 + rd() * 13;
    g.beginPath();
    g.moveTo(x - 1, y);
    g.quadraticCurveTo(x + v - 1, y - 11, x + v, y - h);
    g.quadraticCurveTo(x + v + 0.7, y - 11, x + 0.9, y);
    g.fillStyle = rgba(T.etchRgb, 0.44 + rd() * 0.27);
    g.fill();
    if (j % 3) rectLine(x + v - 2, y - h + 10, x + v + 2, y - h + 13, 0.53, 0.8, gilt());
  }
  for (const [x, y, r, lean] of [
    [7, 1, 12, 0.45],
    [30, -17, 16.3, -0.35],
    [53, -4, 11, -0.5],
  ]) {
    g.save();
    g.translate(x, y);
    linework(
      'M0 1C-9 18 8 17 6 33M3 23Q-9 25-12 16Q-6 18-5 17Q-1 20 3 23M-1 15Q3 6 11 10L13 9Q10 14 1 15',
      0.91,
      1.14,
      reed(),
      0.23,
    );
    g.rotate(lean + 0.052 * sin(t * 0.77 + x));
    g.scale(1, 0.78);
    for (let j = 0; j < 25; j++) {
      const a = (TAU * j) / 17 + 0.16 * rd(),
        c = cos(a),
        s = sin(a);
      const l = r * (j < 17 ? 0.79 + 0.37 * rd() : 0.42 + 0.29 * rd()),
        tip = 0.035 + l * 0.114;
      const tx = l * c,
        ty = l * s;
      g.beginPath();
      g.moveTo(0.19 * tx, 0.19 * ty);
      g.bezierCurveTo(
        0.56 * tx - 3 * tip * s,
        0.56 * ty + 3 * tip * c,
        tx - 0.71 * tip * s,
        ty + 0.71 * tip * c,
        tx,
        ty,
      );
      g.quadraticCurveTo(0.64 * tx + 0.66 * tip * s, 0.64 * ty - 0.66 * tip * c, 0.23 * tx, 0.23 * ty);
      const hue = j < 17 ? T.etchRgb : gilt();
      stroke(0.6 + 0.3 * rd(), 0.86, hue);
      g.fillStyle = rgba(hue, 0.14 + 0.21 * rd());
      g.fill();
      g.stroke();
    }
    printDot(0, 0, r * 0.19, 0.95, gilt());
    g.restore();
  }
  plover(t, -55, -15, 0.61, 0.7);
  plover(t, -33, -25, 0.54, 1.6);
}

export const landmarks = { moonRiver, redCliff, lanterns, lotus, pine, zither, pipa, garden };
