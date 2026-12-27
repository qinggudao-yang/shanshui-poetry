import { T, rgba } from '../art/paint.js';
import { canvasContext } from '../art/drawing.js';
import { viewState } from '../app/session.js';
import { ease, max, min, mix, sin } from '../shared/math.js';
import { txt } from './typography.js';

// The same piece of type is lifted out of the map and set into the heading.
// Work in screen space at the start and in page space at the end. This also
// lets the lens change its scale and position during the handoff.
/** @param {ReadingScene} f @param {string} s @param {number} offset @param {number} x @param {number} y @param {number} size @param {number} step @param {string} font */
export function heading(f, s, offset, x, y, size, step, font, alpha = 1, horizontal = false) {
  const { bodyPose: pose, entry } = f;
  const end = horizontal ? size : 0;
  if (horizontal && (!entry || entry.progress >= 0.55)) {
    txt(s, x, y, size, alpha, font, 400, 'center', T.heading);
    return;
  }
  const n = f.a.n.length;
  for (let j = 0; j < s.length; j++) {
    const i = j + offset;
    let tx = x + end * (j - (s.length - 1) / 2),
      ty = y + j * step,
      em = size;
    if (entry && entry.progress < 0.55) {
      const delay = (0.078 * i) / max(1, n - 1);
      const k = ease((entry.progress - delay) / 0.465);
      const lead = (i - (n - 1) / 2) * entry.size;
      const a = (entry.x * viewState.W + (entry.vertical ? 0 : lead) - pose.x) / pose.u;
      const b = (entry.y * viewState.H + (entry.vertical ? lead : 0) - pose.y) / pose.u;
      tx = mix(a, tx, k) + sin(k * Math.PI) * (horizontal ? 0 : 19);
      ty = mix(b, ty, k) - sin(k * Math.PI) * min(63, (viewState.H * 0.075) / pose.u);
      em = mix(entry.size / pose.u, size, k);
    }
    txt(s[j], tx, ty, em, alpha, font, 400, 'center', T.heading);
  }
}

/** @param {ReadingScene} f @param {number} i @param {number} length @param {boolean} horizontal @param {Action} draw */
export function drawPhrase(f, i, length, horizontal, draw) {
  const p = f.entry?.progress ?? 1;
  if (p === 1) {
    draw();
    return;
  }
  const k = ease((p - 0.435 - (0.29 * i) / max(1, length - 1)) / 0.275);
  if (k <= 0) return;
  const g = canvasContext.ctx;
  g.save();
  g.translate(horizontal ? 13 * (1 - k) : 0, horizontal ? 0 : 22 * (1 - k));
  g.globalAlpha *= k;
  draw();
  g.restore();
}

// The end of each current falls between actual columns (rows in horizontal
// setting). The tip passes before the type settles. No permanent guide lines.
/** @param {ReadingScene} f @param {(XY & {len?:number,pitch?:number})[]} lines @param {number} size */
export function rivulets(f, lines, size, horizontal = false) {
  const p = f.entry?.progress ?? 1;
  if (p <= 0.04 || p >= 0.97 || lines.length < 2) return;
  const g = canvasContext.ctx;
  const stride = Math.ceil((lines.length - 1) / 8);
  g.save();
  const ink = T.light ? T.mossRgb : T.moonRgb;
  for (let i = 1; i < lines.length; i += stride) {
    const l = lines[i - 1],
      r = lines[i];
    if (!horizontal && l.y !== r.y) continue;
    const phase = (i - 1) / max(1, lines.length - 2);
    const k = ease((p - 0.04 - phase * 0.27) / 0.57);
    if (!k || k === 1) continue;
    const x = horizontal ? r.x : (l.x + r.x) * 0.5;
    const y = horizontal ? (l.y + r.y) * 0.5 : l.y - size * 0.48;
    const height = horizontal ? 0 : (min(r.len ?? 0, l.len ?? 0) - 0.2) * (r.pitch ?? 0);
    const y0 = 225 + 15 * sin(i * 1.74);
    const x0 = horizontal ? -355 : min(-245, x - 150);
    const grad = g.createLinearGradient(x0, y0, x, y);
    grad.addColorStop(0, rgba(ink, 0));
    grad.addColorStop(0.57, rgba(ink, 0.46));
    grad.addColorStop(0.89, rgba(T.strokeRgb, 0.74));
    grad.addColorStop(1, rgba(ink, 0));
    const len = Math.hypot(x0 - x, y0 - y - height) + height + 67;
    g.strokeStyle = grad;
    for (let j = 0; j < 3; j++) {
      const drift = j * 3.6 * (1 - k);
      g.save();
      g.beginPath();
      g.moveTo(x0, y0 + drift);
      if (horizontal) g.bezierCurveTo(-120, y0 - 60 - j * 16, -250, y + drift, x, y);
      else {
        g.bezierCurveTo(x0 + 145, y0 - 66 + j * 23, x + drift, y + height + 90, x + drift, y + height);
        g.bezierCurveTo(x + drift, y + height * 0.64, x - 5 + drift, y + height * 0.25, x, y);
      }
      g.globalAlpha *= sin(k * Math.PI) * (j === 0 ? 0.92 : 0.46);
      g.lineWidth = j === 0 ? 1.16 : 0.59;
      g.setLineDash([len * 0.62, len * 2]);
      g.lineDashOffset = len * (0.62 - 1.71 * k) + j * 18;
      g.stroke();
      g.restore();
    }
  }
  g.restore();
}
