import { required } from '../shared/required.js';
import { landmarks } from './landmarks.js';
import { T, SS } from '../art/paint.js';
import { motion, pointerState, preferences, viewState } from '../app/session.js';
import { canvasContext, disc, line, ova, pathN, printDot, rectLine, stroke, trace } from '../art/drawing.js';
import { PI, TAU, abs, cos, mix, rng, sin } from '../shared/math.js';

/** @typedef {{stamp:HTMLCanvasElement,context:DrawContext,time:number,used:number}} Miniature */
/** @type {Map<string,Miniature>} */
const miniatures = new Map();
// Four MiB of RGBA pixels, including both stamp sizes. Recycle the
// least-recently drawn canvas on cold switches instead of allocating a set.
const pixelLimit = 1024 * 1024;
let pixels = 0, miniFrame = -1, refills = 0, allocations = 0;

/** @param {string} key @param {boolean} large */
function miniature(key, large) {
  let item = miniatures.get(key);
  if (item) miniatures.delete(key);
  else {
    const width = large ? 340 : 218, height = large ? 228 : 146;
    while (pixels + width * height > pixelLimit || (!item && allocations >= 2)) {
      const oldest = miniatures.entries().next().value;
      // Each hit moves to the tail, so all remaining entries belong to this frame.
      if (!oldest || oldest[1].used === motion.now) return null;
      const [id, entry] = oldest;
      miniatures.delete(id);
      pixels -= entry.stamp.width * entry.stamp.height;
      item ??= entry;
    }
    if (!item) {
      const stamp = document.createElement('canvas');
      item = { stamp, context: required(stamp.getContext('2d'), '2D context'), time: -1, used: motion.now };
      allocations++;
    }
    if (item.stamp.width !== width) {
      item.stamp.width = width;
      item.stamp.height = height;
    }
    item.time = -1;
    pixels += width * height;
  }
  item.used = motion.now;
  miniatures.set(key, item);
  return item;
}

/** @param {ArtHit} h */
function mapEtching(h) {
  const { x, y, s, alpha, a } = h;
  if (!a.art || alpha < 0.015 || x + s < 0 || x - s > viewState.W || y + s < 0 || y - s > viewState.H) return;
  if (s * viewState.DPR > 440 || pointerState.hover === a) {
    metric(a.art, x, y, s, alpha, motion.clock);
    return true;
  }
  const width = (s * 218) / 192, height = (s * 146) / 192;
  if (x + width / 2 < 0 || x - width / 2 > viewState.W ||
      y + height / 2 < 0 || y - height / 2 > viewState.H) return false;
  if (miniFrame !== motion.now) {
    miniFrame = motion.now;
    refills = allocations = 0;
  }
  const large = s * viewState.DPR > 190;
  const key = T.id + ':' + a.art + (large ? ':large' : ':small');
  const cache = miniature(key, large);
  if (!cache) {
    metric(a.art, x, y, s, alpha, motion.clock);
    return true;
  }
  if (cache.time < 0 || (preferences.paused ? cache.time !== motion.clock :
      refills < 2 && motion.clock - cache.time >= 0.125)) {
    const screen = canvasContext.ctx;
    try {
      canvasContext.ctx = cache.context;
      const { width, height } = cache.stamp;
      canvasContext.ctx.clearRect(0, 0, width, height);
      canvasContext.ctx.save();
      canvasContext.ctx.translate(width / 2, height / 2);
      canvasContext.ctx.scale(1.2 * width / 218, 1.2 * height / 146);
      canvasContext.ctx.lineCap = 'round';
      canvasContext.ctx.fillStyle = T.etch || SS;
      stroke(1, 0.8, T.etchRgb);
      stamps[a.art](motion.clock);
      canvasContext.ctx.restore();
    } finally {
      canvasContext.ctx = screen;
    }
    cache.time = motion.clock;
    refills++;
  }
  canvasContext.ctx.save();
  canvasContext.ctx.globalAlpha = alpha;
  canvasContext.ctx.drawImage(cache.stamp, x - width / 2, y - height / 2, width, height);
  canvasContext.ctx.restore();
  return true;
}

/** @param {string} idx @param {number} x @param {number} y @param {number} size @param {number} opacity @param {number} t */
function metric(idx, x, y, size, opacity, t) {
  if (opacity < 0.003 || x + size < 0 || x - size > viewState.W || y + size < 0 || y - size > viewState.H)
    return;
  canvasContext.ctx.save();
  canvasContext.ctx.translate(x, y);
  canvasContext.ctx.scale(size / 160, size / 160);
  canvasContext.ctx.globalAlpha = opacity;
  canvasContext.ctx.lineCap = 'round';
  canvasContext.ctx.fillStyle = T.etch || SS;
  stroke(1, 0.8, T.etchRgb);
  stamps[idx](t);
  canvasContext.ctx.restore();
}
/** @type {Record<string,(time:number)=>void>} */
const stamps = { ...landmarks };
/** @param {number} seed @param {number} t */
function landscape(seed, t) {
  const rd = rng(seed * 2935 + 152),
    side = seed % 2 ? 1 : -1;
  canvasContext.ctx.save();
  canvasContext.ctx.scale(side, 1);
  const sun = 26 + rd() * 19;
  stroke(0.72, 0.72);
  disc(sun, -13, 14, false);
  for (let i = 0; i < 6; i++) {
    stroke(0.1 + i * 0.032, 0.5);
    ova(sun, -13, 17 + 2 * i, 17 + 2 * i);
  }
  for (let j = 0; j < 3; j++) {
    const ph = rd() * TAU;
    /** @param {number} x */
    const h = (x) =>
      10 +
      6 * j -
      (24 - 4 * j) * Math.pow(abs(sin(x * 0.029 + ph)), 3) -
      5 * cos(x * 0.13 + ph) -
      2.1 * cos(x * 0.31) -
      rd() * 2.4;
    stroke(0.42 + j * 0.22, 0.85);
    trace(120, (u) => {
      let x = u * 148 - 74;
      return [x, h(x)];
    });
    canvasContext.ctx.beginPath();
    for (let x = -73; x < 73; x += 2.2) {
      let y = h(x);
      line(x, y, x - 3 - rd() * 4, y + rd() * 10);
    }
    stroke(0.32 + j * 0.04, 0.53);
    canvasContext.ctx.stroke();
  }
  for (let i = 0; i < 8; i++) {
    stroke(0.56 - i * 0.05, 0.6);
    trace(66, (u) => [u * (140 - i * 9) - (70 - i * 4.5), 19 + i * 1.98 + sin(u * 23 + t + i) * 0.7]);
  }
  if (seed % 3 === 0) {
    const x = sin(t * 0.18) * 13 - 23;
    canvasContext.ctx.fillStyle = T.wash;
    canvasContext.ctx.beginPath();
    canvasContext.ctx.moveTo(x, 22);
    canvasContext.ctx.lineTo(x + 1, -13);
    canvasContext.ctx.quadraticCurveTo(x + 2, 1, x + 20, 17);
    canvasContext.ctx.closePath();
    canvasContext.ctx.fill();
    stroke(0.93, 1);
    canvasContext.ctx.stroke();
    canvasContext.ctx.beginPath();
    canvasContext.ctx.moveTo(x - 10, 20);
    canvasContext.ctx.quadraticCurveTo(x, 31, x + 26, 19);
    stroke(1, 1.8);
    canvasContext.ctx.stroke();
  } else {
    for (let i = 0; i < 3; i++) {
      let x = -55 + i * 13,
        y = -21 + sin(t * 0.6 + i) * 3 + rd() * 5;
      stroke(0.88, 1.1);
      canvasContext.ctx.beginPath();
      canvasContext.ctx.moveTo(x - 5, y - 2);
      canvasContext.ctx.quadraticCurveTo(x, y, x, y + 2);
      canvasContext.ctx.quadraticCurveTo(x + 3, y - 2, x + 6, y - 1);
      canvasContext.ctx.stroke();
    }
  }
  canvasContext.ctx.restore();
}
/** @param {number} seed @param {number} t */
function branchInk(seed, t) {
  const rd = rng(315 + seed);
  /** @param {number} x @param {number} y @param {number} angle @param {number} l @param {number} k */
  function branch(x, y, angle, l, k) {
    const a = angle + (rd() - 0.5) * 0.58 + 0.029 * sin(t * 0.61 + k);
    const u = x + cos(a) * l,
      v = y + sin(a) * l;
    canvasContext.ctx.beginPath();
    canvasContext.ctx.moveTo(x, y);
    canvasContext.ctx.quadraticCurveTo((x + u) / 2 - 4, (y + v) / 2 + 3, u, v);
    stroke(0.96, Math.max(0.53, k * 0.53));
    canvasContext.ctx.stroke();
    if (k > 1) {
      branch(u, v, a - 0.12, l * 0.78, k - 1);
      branch(u, v, a + 0.74 * (rd() < 0.5 ? 1 : -1), l * 0.65, k - 1);
    }
    if (k <= 2)
      for (let i = 0; i < 5; i++) {
        const aa = (TAU * i) / 5;
        stroke(0.84, 0.6);
        ova(u + cos(aa) * 2.8, v + sin(aa) * 2.8, 1.9, 1.32, aa);
      }
  }
  canvasContext.ctx.save();
  canvasContext.ctx.scale(1, 0.53);
  branch(-62, 36, -0.43, 43, 5);
  branch(-33, 22, -0.08, 37, 4);
  canvasContext.ctx.restore();
}
/** @param {number} seed @param {number} t */
function paperInk(seed, t) {
  const rd = rng(seed * 771);
  canvasContext.ctx.save();
  canvasContext.ctx.rotate(-0.085);
  for (let j = 0; j < 3; j++) {
    canvasContext.ctx.beginPath();
    const x = -51 + j * 37;
    canvasContext.ctx.rect(x, -25 + 2 * j, 38, 49);
    stroke(0.81, 0.9);
    canvasContext.ctx.stroke();
    for (let k = 0; k < 6; k++)
      for (let l = 0; l < 9; l++) {
        const xx = x + 4 + k * 5,
          yy = -21 + j * 2 + l * 4.4;
        if (l > rd() * 8 + 5) continue;
        canvasContext.ctx.fillStyle = 'rgba(' + T.etchRgb + ',' + (0.29 + rd() * 0.53) + ')';
        canvasContext.ctx.fillRect(xx, yy, 2.7, 2.6);
      }
  }
  for (let i of [-1, 1]) {
    let x = i * 57 + 6;
    stroke(0.9, 1);
    canvasContext.ctx.strokeRect(x - 3, -30, 6, 64);
    ova(x, -30, 3, 1.4);
    ova(x, 34, 3, 1.4);
  }
  canvasContext.ctx.restore();
}
for (let j = 0; j < 12; j++)
  stamps['verse' + j] = (t) => {
    if (j % 4 === 1) branchInk(j, t);
    else if (j % 4 === 2) paperInk(j, t);
    else landscape(j, t);
  };
// More landmarks in the poetry regions. All strokes share the same drawing scale.
/** @param {number} t */
function fanEtch(t) {
  canvasContext.ctx.save();
  canvasContext.ctx.translate(0, 29);
  const sweep = 1.135 + 0.14 * sin(t * 0.48),
    n = 20,
    at = /** @param {number} a @param {number} r @returns {[number,number]} */ (a, r) => [r * sin(a), -r * cos(a)];
  for (let i = 0; i <= n; i++) {
    let a = mix(-sweep, sweep, i / n);
    rectLine(...at(a, 2), ...at(a, i % 2 ? 68 : 72), i % 2 ? 0.57 : 0.92, 1.2);
  }
  for (let r of [13, 30, 32, 61, 65, 71])
    pathN(73, (u) => at((2 * u - 1) * sweep, r), r === 71 ? 0.98 : 0.62, 1);
  for (let r = 0; r < 5; r++)
    pathN(73, (u) => at((2 * u - 1) * sweep, 40 + 3 * r + 5 * sin(15 * u + t * 0.57)), 0.7, 0.86);
  printDot(0, 0, 2.7);
  canvasContext.ctx.restore();
}
/** @param {number} t */
function willowEtch(t) {
  for (let j = 0; j < 5; j++) {
    const s = j % 2 ? 1 : -1;
    pathN(40, (u) => [-62 + 123 * u, -23 + j * 11 + 6 * sin(u * 6 + t * 0.68 + j * 0.78)], 0.25, 0.7);
    const x = -42 + j * 22,
      y = ((j % 3) - 1) * 18,
      a = 0.42 * sin(t * 2 + j * 0.78);
    canvasContext.ctx.save();
    canvasContext.ctx.translate(x + 6 * sin(t * 0.66 + j), y);
    canvasContext.ctx.rotate(s * (0.21 + a));
    canvasContext.ctx.scale(1, 0.6 + 0.4 * cos(t * 0.88 + j) ** 2);
    for (let k = -3; k <= 3; k++) pathN(28, (u) => [38 * u - 19, -9 * u + sin(u * PI) * k * 2.6], 0.88, 0.96);
    canvasContext.ctx.restore();
  }
}
/** @param {number} t */
function towerEtch(t) {
  stroke(0.62, 1);
  ova(-19, -8, 31, 31);
  for (let k = 0; k < 3; k++) {
    let w = 38 - k * 8,
      y = 18 - 19 * k;
    stroke(0.9, 1.17);
    canvasContext.ctx.strokeRect(-w * 0.52, y, w * 1.04, 14);
    for (let c = -2; c <= 2; c++) rectLine(c * w * 0.18, y, c * w * 0.18, y + 12, 0.88, 1.2);
    for (let i = 0; i < 4; i++)
      pathN(28, (u) => [(u * 2 - 1) * w, y - i * 1.8 - 5 * cos(2 * u * TAU)], 0.81, 1.1);
  }
  rectLine(0, -42, 0, -22, 1, 1.6);
  for (let i = 0; i < 6; i++)
    pathN(60, (u) => [u * 141 - 70, 28 + i * 2.3 + 3.3 * sin(u * 9 - t * 0.8 + i * 0.41)], 0.67, 1);
}
/** @param {number} t */
function sailEtch(t) {
  const x = -17 + 14 * sin(0.32 * t);
  for (let i = 0; i < 8; i++)
    pathN(82, (u) => [145 * u - 72, 16 + i * 2.54 + 3 * sin(10 * u - t + i * 0.47)], 0.65, 0.95);
  canvasContext.ctx.save();
  canvasContext.ctx.translate(x, 15 + 1.5 * sin(t * 0.9));
  canvasContext.ctx.rotate(0.032 * sin(t));
  rectLine(-35, 0, 35, 0, 1, 2);
  rectLine(-24, 6, 19, 6, 1, 1.5);
  rectLine(-24, 6, -35, 0, 1, 1.3);
  rectLine(19, 6, 35, 0, 1, 1.3);
  rectLine(0, -55, 0, 0, 1, 1.3);
  for (let i = 0; i < 13; i++) {
    rectLine(3, -47 + i * 3.4, 3 + i * 2.15 + 4 * sin(0.28 * i), -43 + i * 3, 0.92, 1.25);
    rectLine(-2, -30 + i * 2.29, -2 - i * 1.48, -28 + i * 2, 0.76, 1);
  }
  canvasContext.ctx.restore();
  for (let j = 0; j < 3; j++) {
    const x = 31 + 13 * j + 6 * sin(t * 0.41),
      y = -24 + j * 7;
    pathN(
      24,
      (u) => [x + 19 * u, y + sin(u * PI * 2 + t * 0.48) * 1.4 - abs(sin(TAU * u)) * 4.2 * cos(2 * t + j)],
      0.93,
      1.07,
    );
  }
}
/** @param {number} t */
function moonEtch(t) {
  for (let i = 0; i < 7; i++) {
    stroke(0.32 + 0.09 * i, 0.88);
    ova(0, 0, 36 - i, 36 - i);
  }
  for (let i = 0; i < 5; i++)
    pathN(105, (u) => [u * 143 - 71, 18 + i * 2 + 5 * sin(u * 11 + 0.44 * i - t * 0.4)], 0.79, 1.05);
  for (let j = 0; j < 4; j++) {
    let x = -50 + j * 28 + 17 * cos(t * 0.4 + j * 0.31),
      y = -21 + 23 * sin(0.34 * t + j * 0.7);
    for (let i of [-1, 1])
      pathN(17, (u) => [x + i * 14 * u, y - 5.6 * sin(PI * u) - u * 4 * cos(t * 2.33 + j * 0.7)], 1, 1.38);
  }
}
for (let [j, draw] of /** @type {[number,(t:number)=>void][]} */ ([
  [2, fanEtch],
  [4, moonEtch],
  [5, willowEtch],
  [7, towerEtch],
  [8, sailEtch],
  [10, fanEtch],
  [11, moonEtch],
]))
  stamps['verse' + j] = draw;

/** @param {ArtHit[]} items */
export function mapEtchings(items) {
  let drawn = false;
  for (const h of items) if (mapEtching(h)) drawn = true;
  return drawn;
}

export function resetSigns() {
  refills = 0;
}
