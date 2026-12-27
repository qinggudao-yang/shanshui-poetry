import { T } from './paint.js';
import { TAU } from '../shared/math.js';

// Installed once by the front canvas, temporarily switched for offscreen proofs.
/** @type {DrawContext|null} */
let activeContext = null;
const canvasContext = {
  get ctx() {
    if (!activeContext) throw Error('No active drawing context');
    return activeContext;
  },
  /** @param {DrawContext} value */
  set ctx(value) {
    activeContext = value;
  },
};
/** @param {number} x @param {number} y @param {number} u @param {number} v */
function line(x, y, u, v) {
  canvasContext.ctx.moveTo(x, y);
  canvasContext.ctx.lineTo(u, v);
}
/** @param {number} x @param {number} y @param {number} r */
function disc(x, y, r, fill = true) {
  canvasContext.ctx.beginPath();
  canvasContext.ctx.arc(x, y, r, 0, TAU);
  if (fill) canvasContext.ctx.fill();
  else canvasContext.ctx.stroke();
}
/** @param {number} x @param {number} y @param {number} rx @param {number} ry */
function ova(x, y, rx, ry, angle = 0) {
  canvasContext.ctx.beginPath();
  canvasContext.ctx.ellipse(x, y, rx, ry, angle, 0, TAU);
  canvasContext.ctx.stroke();
}
/** @param {number} n @param {(t:number)=>number[]} fn */
function trace(n, fn) {
  canvasContext.ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const p = fn(i / n);
    canvasContext.ctx.lineTo(p[0], p[1]);
  }
  canvasContext.ctx.stroke();
}
function stroke(a = 1, w = 0.8, rgb = T.strokeRgb) {
  canvasContext.ctx.strokeStyle = 'rgba(' + rgb + ',' + a + ')';
  canvasContext.ctx.lineWidth = w;
}
/** @param {number} n @param {(t:number)=>number[]} fn */
function pathN(n, fn, alpha = 1, width = 1, rgb = T.strokeRgb) {
  stroke(alpha, width, rgb);
  canvasContext.ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    let [x, y] = fn(i / n);
    canvasContext.ctx.lineTo(x, y);
  }
  canvasContext.ctx.stroke();
}
/** @param {number} x @param {number} y @param {number} r */
function printDot(x, y, r, alpha = 1, rgb = T.dotRgb) {
  canvasContext.ctx.fillStyle = 'rgba(' + rgb + ',' + alpha + ')';
  disc(x, y, r);
}

/** @param {string} d @param {string|null} [fill] */
function ink(d, a = 1, w = 1, fill = null, rgb = T.strokeRgb) {
  const p = new Path2D(d);
  if (fill) {
    canvasContext.ctx.fillStyle = fill;
    canvasContext.ctx.fill(p);
  }
  if (w > 0) {
    stroke(a, w, rgb);
    canvasContext.ctx.stroke(p);
  }
}
/** @param {number} x @param {number} y @param {number} scale @param {Action} fn */
function onPaper(x, y, scale, fn) {
  canvasContext.ctx.save();
  canvasContext.ctx.translate(x, y);
  canvasContext.ctx.scale(scale, scale);
  fn();
  canvasContext.ctx.restore();
}

/** @param {number} x1 @param {number} y1 @param {number} x2 @param {number} y2 */
function rectLine(x1, y1, x2, y2, opacity = 0.42, width = 0.8, rgb = T.strokeRgb) {
  stroke(opacity, width, rgb);
  canvasContext.ctx.beginPath();
  line(x1, y1, x2, y2);
  canvasContext.ctx.stroke();
}

export { canvasContext, disc, ink, line, onPaper, ova, pathN, printDot, rectLine, stroke, trace };

/** @param {number} x @param {number} y @param {number} w @param {number} h */
export function darkSpot(x, y, w, h, str = 1) {
  canvasContext.ctx.save();
  canvasContext.ctx.translate(x, y);
  canvasContext.ctx.scale(w, h);
  let g = canvasContext.ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, 'rgba(' + T.spotRgb + ',' + str + ')');
  g.addColorStop(0.52, 'rgba(' + T.spotRgb + ',' + str * 0.96 + ')');
  g.addColorStop(1, 'rgba(' + T.spotRgb + ',0)');
  canvasContext.ctx.fillStyle = g;
  canvasContext.ctx.fillRect(-1, -1, 2, 2);
  canvasContext.ctx.restore();
}
