import { canvasContext, onPaper } from '../art/drawing.js';
import { T, rgba } from '../art/paint.js';

// The broken loop is wider at the heel, with a trace of ink past the join.
const loop = new Path2D(
  'M2 -5C-2.7 -6.8 -6 -3.2 -5.5 .8C-5.1 5.2 -.5 6.6 3.2 4.4C6.8 2.3 5.8 -3.2 2.6 -4.1C5.1 -2.3 5.1 1.7 2.7 3.2C-.8 5.4 -4.1 3.6 -4.6 .4C-5 -3.1 -1.4 -5.9 2 -4.3Z',
);
const comma = new Path2D('M-4 2Q-1 3 2 -3Q4 -4 4 -1Q1 4 -4 2');
/** @param {number} x @param {number} y @param {number} r */
export function vermilion(x, y, r, small = false) {
  onPaper(x, y, r / 5, () => {
    const c = canvasContext.ctx;
    c.fillStyle = rgba(T.sealRgb, 0.94);
    c.fill(small ? comma : loop);
  });
}

// Tapered edges keep the two registers legible without enclosing the text.
/** @param {number} left @param {number} right @param {number} y @param {number} strength */
export function hairline(left, right, y, strength) {
  const c = canvasContext.ctx;
  const g = c.createLinearGradient(left, y, right, y);
  for (const [t, a] of [
    [0, 0],
    [0.12, 0.58],
    [0.64, 1],
    [0.93, 0.8],
    [1, 0],
  ])
    g.addColorStop(t, rgba(T.strokeRgb, a * strength));
  c.fillStyle = g;
  c.fillRect(left, y - 0.5, right - left, 1);
}

const plum = new Path2D('M0 -1C-7 -8 5 -9 1 -1C6 -8 10 1 2 0C10 3 2 9 .6 1C0 10 -9 5 -1 1C-10 2 -7 -7 0 -1');
/** @param {number} x @param {number} y @param {number} scale */
export function blossom(x, y, scale) {
  onPaper(x, y, scale, () => {
    const c = canvasContext.ctx;
    c.fillStyle = rgba(T.sealRgb, 0.98);
    c.fill(plum);
  });
}
