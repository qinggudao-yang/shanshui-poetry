import { required } from '../shared/required.js';
import { T, rgba } from '../art/paint.js';
import { knife } from '../art/knife.js';

// 云深. Cut right-to-left into a square of red paste. Small gaps between
// strokes and at two corners let the paper show through without a second fill.
const matrix = [
  'M.6 3.2L.8 .7 7 .4M7.8 .5L15.2 .8 15.5 11.6M15.3 12.4L15.1 15.1 1 15.5 .5 4.1',
  'M8.7 2.5H13.9M8.6 6.9V4.4H14V7M11.3 2.6V7.1M8.6 8.8H14M8.4 10.7H14M10.9 10.8L8.9 13.4 13.7 13.3 12.7 11.8',
  'M2.1 2.5L2.4 4.5M2.2 6.1V8M2.5 9.7L2 13.6M3.9 4.1V2.5H7.1V4.2M5 4.1V5.7L3.9 6.8M6.5 4.1V6.5H7.4M3.6 8.6H7.4M5.6 7.3V13.9M5.5 9.6L3.6 12.6M5.7 9.6L7.6 12.8',
];
let seal;
/** @param {DrawContext} g @param {InkSlot} slot @param {boolean} vertical @param {number} unit */
export function sign(g, slot, vertical, unit) {
  seal ??= matrix.map((d) => new Path2D(d));
  const k = 15 / (16 * unit);
  const y = slot.y + slot.hh + (vertical ? 16 : 12) * k;
  g.save();
  g.translate(slot.x, y);
  g.rotate(-0.053);
  g.scale(k, k);
  g.translate(-8, -8);
  g.strokeStyle = rgba(T.light ? '154,53,38' : '196,74,46', 0.89);
  g.lineJoin = 'round';
  for (let i = 0; i < seal.length; i++) {
    g.lineWidth = [1.18, 1.04, 0.94][i];
    g.stroke(seal[i]);
  }
  g.restore();
}

// The two boats at rest have fixed knife cuts. Ink their overlapping
// strokes with the original opacity before transferring the small print.
/** @type {WeakMap<ThemeSpec,Map<number,HTMLCanvasElement>>} */
const boats = new WeakMap();
/** @param {number} dir @param {boolean} quiet */
function mooredBoat(dir, quiet) {
  let pair = boats.get(T);
  if (!pair) boats.set(T, (pair = new Map()));
  const key = quiet ? 2 * dir : dir;
  const cached = pair.get(key);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const g = required(canvas.getContext('2d'), '2D context');
  g.setTransform(2, 0, 0, 2, 64, 40);
  g.globalAlpha = quiet ? 0.38 : 0.66;
  cutBoat(g, dir, 0);
  pair.set(key, canvas);
  return canvas;
}

export function warmBoats() {
  for (const dir of [-1, 1]) {
    mooredBoat(dir, false);
    mooredBoat(dir, true);
  }
}

/** @param {DrawContext} g @param {number} x @param {number} y @param {number} dir @param {number} amount @param {boolean} quiet @param {number} t @param {boolean} compact */
export function turnBoat(g, x, y, dir, amount, quiet, t, compact) {
  g.save();
  g.translate(x, y + Math.sin(3.1 * t) * 1.45 * amount);
  const k = compact ? 0.78 : 0.94;
  g.scale(dir * k, k);
  g.rotate(amount * Math.sin(t * 2.8) * 0.048);
  if (amount < 0.001) {
    g.drawImage(mooredBoat(dir, quiet), -32, -20, 64, 32);
  } else {
    g.globalAlpha *= quiet ? 0.38 + amount * 0.62 : 0.66 + amount * 0.34;
    cutBoat(g, dir, amount);
  }
  g.restore();
}

/** @param {DrawContext} g @param {number} dir @param {number} amount */
function cutBoat(g, dir, amount) {
  const { line, wash, dot } = knife(g, { seed: 41 }, T);
  line([-30, 5, -17, 4.6, 4, 5, 26 + amount * 13, 4.4], 0.92, 'soft', 0.8);
  line([-20 - amount * 9, 7, 4, 6.6, 17, 7.1], 0.76, 'soft', 0.64);
  if (amount > 0.01) line([-38 - amount * 9, 2, -26, 3, -14, 2.4], 1, 'gold', amount);
  wash([-19, -2, -10, 0.6, 10, 0, 21, -4, 14, 2, -9, 3, -15, 2], 'ink', 0.78);
  line([-20, -2, -10, 0, 9, -0.45, 21, -4], 1.38, 'ink');
  if (dir < 0) {
    wash([-8, 0, -6, -6, -2, -8, 5, -7, 10, 0], 'clay', 0.26);
    for (let j = 0; j < 3; j++) {
      const dx = j * 3;
      line([-9 + dx, 0, -7 + dx, -6, -3 + dx, -8, 1 + dx, -6, 4 + dx, 0], 1.14, 'ink');
    }
    dot(12, -6, 1.54, 1.43, 'ink');
    line([14, -2, 12, -5, 8, -4], 2, 'ink');
    line([10, -6, 23, 3], 0.89, 'ink');
  } else {
    line([1, 1, 0, -15], 1.33, 'ink');
    wash([-11, -2, -6, -11, 0, -15, -1, -2], 'ink', 0.63);
    wash([2, -13, 11, -4, 2, -2], 'gold', 0.69);
    for (let j = 0; j < 3; j++) line([-9 + j * 2, -4 - j * 3, 1, -5 - j * 3], 0.74, 'soft');
    line([0, -14, 4, -15, 7, -14], 1.46, 'pink', 0.86);
  }
}
