import { detailScale } from '../shared/geometry.js';
import { rgba, T } from '../art/paint.js';
import { showPlace } from './wayfinding.js';
import { deep } from './depth-state.js';
import { boxDistance } from './lens-field.js';
import {
  MH,
  MW,
  artHit,
  display,
  journalState,
  live,
  motion,
  pointerState,
  preferences,
  searchState,
  viewState,
} from './session.js';
import { darkSpot, canvasContext, disc, line, stroke } from '../art/drawing.js';
import { echoLine } from '../edition/flow.js';
import { N } from '../edition/library.js';
import { readingMargin, clearReading } from '../edition/gloss.js';
import { mapEtchings } from '../edition/signs.js';
import { hoveredArt } from '../edition/wake.js';
import { closeNodes, drawClose } from './compositor.js';
import { PI, abs, cos, hypot, min, mix, sin } from '../shared/math.js';

/** @param {number} x @param {number} y @param {number} u @param {number} v */
function wire(x, y, u, v, alpha = 0.55, curve = 1, heavy = 1, pulse = true) {
  let dx = u - x,
    dy = v - y,
    dd = hypot(dx, dy);
  if (dd < 3 || alpha < 0.005) return;
  const kink = curve * min(89, dd * 0.157),
    cx = (x + u) / 2 - (dy * kink) / dd,
    cy = (y + v) / 2 + (dx * kink) / dd;
  if (Math.max(x, u, cx) < -4 || min(x, u, cx) > viewState.W + 4 ||
      Math.max(y, v, cy) < -4 || min(y, v, cy) > viewState.H + 4) return false;
  canvasContext.ctx.beginPath();
  canvasContext.ctx.moveTo(x, y);
  canvasContext.ctx.quadraticCurveTo(cx, cy, u, v);
  stroke(alpha, 0.88 * heavy);
  canvasContext.ctx.stroke();
  if (pulse && !preferences.paused) {
    let f = (motion.clock * 0.29) % 1;
    let ax = mix(mix(x, cx, f), mix(cx, u, f), f),
      ay = mix(mix(y, cy, f), mix(cy, v, f), f);
    canvasContext.ctx.fillStyle = rgba(T.accentRgb, alpha * 0.98);
    disc(ax, ay, heavy * 1.52);
  }
  return true;
}
/** @param {number} x @param {number} y @param {number} r */
function ring(x, y, r, alpha = 0.7) {
  if (x + r < -6 || x - r > viewState.W + 6 || y + r < -6 || y - r > viewState.H + 6) return false;
  stroke(alpha, 0.85);
  disc(x, y, r, false);
  canvasContext.ctx.beginPath();
  for (let i = 0; i < 4; i++)
    line(
      x + cos((i * PI) / 2) * (r + 2),
      y + sin((i * PI) / 2) * (r + 2),
      x + cos((i * PI) / 2) * (r + 5),
      y + sin((i * PI) / 2) * (r + 5),
    );
  canvasContext.ctx.stroke();
  return true;
}
// Near text uses a bounded, lazily populated raster cache. The map atlas stays intact.
// Each label is typeset at a handful of fixed resolutions, never at a camera-dependent font size.
// Cache policy informed by https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas
function groundLayer() {
  let drawn = false;
  canvasContext.ctx.save();
  canvasContext.ctx.globalAlpha = 1;
  for (const a of closeNodes)
    if (a.vector && a.tile && a.alpha >= 0.001) {
      drawn = true;
      let f = a.fs,
        t = a.detail,
        size = detailScale(f, t, a.l);
      canvasContext.ctx.save();
      canvasContext.ctx.translate(a.px, a.py);
      canvasContext.ctx.rotate(a.rot);
      drawClose(a, size, 0, a.alpha);
      canvasContext.ctx.restore();
    }
  if (mapEtchings(artHit)) drawn = true;
  if (pointerState.hover) for (const h of artHit) if (hoveredArt(h)) drawn = true;

  for (let [i, j] of journalState.myLines) {
    let a = N[i],
      b = N[j];
    if (
      abs(a.px - b.px) < 1.5 * MW * viewState.sx * motion.cam.z &&
      abs(a.py - b.py) < 1.5 * MH * viewState.sy * motion.cam.z &&
      wire(a.px, a.py, b.px, b.py, 0.65, 1, 1.12)
    ) drawn = true;
    if (ring(a.px, a.py - a.fs * 0.77, 2)) drawn = true;
    if (ring(b.px, b.py - b.fs * 0.77, 2)) drawn = true;
  }

  if (journalState.marked.size || pointerState.hideNames || (searchState.query && pointerState.mode === 'search'))
    // The settled viewport list can predate a pan. Direct projection keeps
    // each saved endpoint current, including marks that just entered the view.
    for (const item of display.gpuDirect ? journalState.marked : live) {
      const a = typeof item === 'number' ? N[item] : item;
      if (display.gpuDirect && a.alpha < .001) continue;
      if (journalState.marked.has(a.id)) {
        let x = a.px + a.sw * 0.54,
          y = a.py - (a.vertical ? a.sh : a.fs) * 0.46;
        if (x >= -6 && x <= viewState.W + 6 && y >= -6 && y <= viewState.H + 6) {
          drawn = true;
          canvasContext.ctx.fillStyle = T.seal;
          disc(x, y, 2.5);
          stroke(0.55, 0.75, T.sealRgb);
          disc(x, y, 4.6, false);
        }
      }
      if (pointerState.hideNames && a !== pointerState.hover && a.l < 2) {
        drawn = true;
        let q = min((a.vertical ? a.sh : a.sw) * 0.4, 37);
        stroke(a.l ? 0.8 : 0.46, a.l ? 1.7 : 1);
        canvasContext.ctx.beginPath();
        if (a.vertical) line(a.px, a.py - q, a.px, a.py + q);
        else line(a.px - q, a.py, a.px + q, a.py);
        canvasContext.ctx.stroke();
        if (a.l) disc(a.px, a.py, 4, false);
      }
      if (a === searchState.matches[searchState.choice] && searchState.query && pointerState.mode === 'search') {
        drawn = true;
        stroke(0.78, 1, T.accentRgb);
        canvasContext.ctx.beginPath();
        if (a.vertical) line(a.px + a.fs * 0.68, a.py - a.sh * 0.51, a.px + a.fs * 0.68, a.py + a.sh * 0.51);
        else line(a.px - a.sw * 0.54, a.py + a.fs * 0.68, a.px + a.sw * 0.54, a.py + a.fs * 0.68);
        canvasContext.ctx.stroke();
      }
    }
  canvasContext.ctx.restore();
  return drawn;
}
function drawHover() {
  const a = pointerState.hover;
  let drawn = showPlace(
    Boolean(deep.box ||
      pointerState.drag ||
      pointerState.mode ||
      pointerState.gesture ||
      pointerState.peek ||
      pointerState.inkMode ||
      pointerState.hideNames),
    echoLine,
  );
  if (
    pointerState.drag ||
    pointerState.mode ||
    pointerState.gesture ||
    motion.moveUntil > motion.now ||
    pointerState.peek ||
    pointerState.inkMode ||
    pointerState.hideNames ||
    (deep.box && boxDistance(pointerState.mx, pointerState.my) < 0.96)
  ) {
    clearReading();
    return drawn;
  }
  const elapsed = motion.now - pointerState.hold;
  if (a && echoLine(a, elapsed)) drawn = true;
  return readingMargin(a, pointerState.hold, motion.now, preferences, viewState, live, artHit, darkSpot) || drawn;
}
export { darkSpot, drawHover, groundLayer, ring, wire };
