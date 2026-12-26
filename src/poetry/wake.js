import { drift, motion, pointerState, preferences, viewState } from '../app/session.js';
import { canvasContext, stroke } from '../art/drawing.js';
import { commitStroke, draft } from './strokes.js';
import { PI, clamp, ease, hypot, max, min, sin } from '../shared/math.js';

/** @type {{wakes:(XY & {t:number})[]}} */
const silkField = { wakes: [] };
/** @param {PointerEvent} e */
function addWake(e) {
  const a = silkField.wakes;
  if (
    preferences.paused ||
    e.pointerType !== 'mouse' ||
    !drift.intensity ||
    pointerState.mode ||
    pointerState.drawing ||
    pointerState.inkMode ||
    pointerState.peek ||
    pointerState.drag ||
    drift.active ||
    motion.moveUntil > motion.now
  ) {
    a.length = 0;
    return;
  }
  const p = a[a.length - 1],
    x = e.clientX,
    y = e.clientY;
  if (p) {
    const d = hypot(x - p.x, y - p.y);
    if (d < 2.4) return;
    if (d > min(295, viewState.W * 0.27) || motion.now - p.t > 97) a.length = 0;
  }
  if (a.length > 85) a.shift();
  a.push({ x, y, t: motion.now });
}
function drawWake() {
  const a = silkField.wakes;
  if (
    pointerState.mode ||
    motion.moveUntil > motion.now ||
    pointerState.drag ||
    pointerState.inkMode ||
    preferences.paused ||
    pointerState.peek ||
    drift.active
  ) {
    a.length = 0;
    return;
  }
  while (a.length && motion.now - a[0].t > 432) a.shift();
  if (a.length < 2) return;
  const n = a.length;
  // One curved wake for the gesture, instead of a flash at each pointer event.
  for (let j = -1; j <= 1; j++) {
    const side = j === 1 ? 1 : j === -1 ? -1.48 : 0;
    for (let i = 0; i < n; i++) {
      const p = a[i],
        prev = a[max(i - 1, 0)],
        next = a[min(i + 1, n - 1)];
      const dx = next.x - prev.x,
        dy = next.y - prev.y;
      const len = hypot(dx, dy);
      const age = clamp((motion.now - p.t) / 432, 0, 1);
      const wind = (side * (3 + 24 * age) + sin(age * 6.18 + motion.clock * 1.6 + j) * 6 * age) / max(1, len);
      const opacity = (1 - age) ** 2 * (j ? 0.38 : 0.71) * min(1, 0.4 + len / 27) * min(1, 0.15 + i * 0.19);
      draft(
        (prev.x + 2 * p.x + next.x) * 0.25 - wind * dy,
        (prev.y + 2 * p.y + next.y) * 0.25 + wind * dx,
        j ? 0.85 : 1.17,
        opacity,
      );
    }
    commitStroke();
  }
}
/** @param {ArtHit} h */
function hoveredArt(h) {
  if (
    !pointerState.hover ||
    pointerState.hover.d !== h.a.d ||
    preferences.paused ||
    !drift.intensity ||
    h.s < 41 ||
    h.x < -h.s ||
    h.x > viewState.W + h.s ||
    h.y < -h.s ||
    h.y > viewState.H + h.s
  )
    return;
  const age = motion.now - pointerState.hold;
  const k = ease((age - 28) / 137) * (1 - ease((age - 340) / 460));
  if (k <= 0) return;
  // A short wake turns in under the print, then dies away. Keep the
  // engraving itself in view for as long as the eye rests on it.
  const g = canvasContext.ctx;
  g.save();
  g.translate(h.x, h.y);
  g.scale(h.s / 160, h.s / 160);
  for (let j = 0; j < 3; j++) {
    const sweep = ease((age - j * 53) / 620);
    const left = -81 + 68 * sweep,
      x = -78 + 151 * sweep;
    stroke(k * h.alpha * (0.64 - j * 0.15), min(1.47, 214 / h.s));
    g.beginPath();
    const y = 32 + j * 3;
    g.moveTo(left, y);
    g.bezierCurveTo(left + 17, y + 4, x - 17, y - 4 * sin(sweep * PI), x, y);
    g.stroke();
  }
  g.restore();
  return true;
}

// Screen-space ink. World coordinates are projected before strokes gain width.
// The same paths feed a WebGL strip batch and a plain Canvas fallback.

export { addWake, drawWake, hoveredArt, silkField };
