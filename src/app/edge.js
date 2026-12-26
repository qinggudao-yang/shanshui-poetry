import { studio } from '../press/studio.js';
import { rgba, T } from '../art/paint.js';
import { updateBar } from './commands.js';
import { setHover } from './hover.js';
import { deep } from './depth-state.js';
import { pick } from './map.js';
import { hitAt } from './hits.js';
import { scheduleSave } from './records.js';
import { $, drift, front, motion, pointerState, preferences, viewState } from './session.js';
import { arrows, touches } from './input-state.js';
import { canvasContext } from '../art/drawing.js';
import { abs, clamp, ease, exp, hypot, max, min, mix, sin, sqrt } from '../shared/math.js';

function stopDrift(rearm = true) {
  if (drift.active) {
    motion.moveUntil = motion.now + 35;
    scheduleSave();
  }
  drift.ox = drift.oy = drift.vx = drift.vy = 0;
  drift.start = 0;
  drift.active = false;
  if (rearm) drift.inside = false;
}
/** @param {PointerEvent} e */
function edgeMove(e) {
  if (e.pointerType !== 'mouse' || e.buttons || e.target !== front || e.altKey || e.ctrlKey || e.metaKey) {
    stopDrift();
    return;
  }
  drift.inside = true;
  drift.x = e.clientX;
  drift.y = e.clientY;
  drift.shift = e.shiftKey;
}
function edgeTick() {
  const d = drift;
  if (motion.now < d.blocked || d.shift) {
    stopDrift(false);
    return;
  }
  if (
    studio.hover ||
    !d.inside ||
    !d.enabled ||
    deep.clean ||
    pointerState.drag ||
    pointerState.gesture ||
    touches.size ||
    pointerState.mode ||
    pointerState.peek ||
    pointerState.drawing ||
    pointerState.inkMode ||
    pointerState.connect ||
    arrows.size ||
    document.hidden ||
    hitAt(d.x, d.y)
  ) {
    stopDrift();
    return;
  }
  const bx = clamp(viewState.W * 0.034, 24, 70),
    by = clamp(viewState.H * 0.042, 20, 60);
  /** @param {number} p @param {number} range @param {number} width */
  const axis = (p, range, width) => {
    const margin = min(p, range - p);
    if (margin >= width) return 0;
    return (p < range / 2 ? -1 : 1) * (0.108 + 0.892 * ease(1 - max(0, margin - 1) / (width - 1)));
  };
  const x = axis(d.x, viewState.W, bx),
    y = axis(d.y, viewState.H, by);
  if (!x && !y) {
    if (d.active && d.inside) {
      stopDrift(false);
      setHover(pick(pointerState.mx, pointerState.my));
    } else stopDrift(false);
    return;
  }
  const invert = d.ox * x < 0 || d.oy * y < 0;
  if (!d.start || invert) d.start = motion.now;
  d.ox = x;
  d.oy = y;
  // Only the shallow part of the edge band has a short guard against accidental entry.
  const pressure = max(abs(x), abs(y)),
    age = motion.now - d.start;
  if (!d.active && pressure < 0.27 && age < 30) return;
  const fresh = !d.active || invert;
  if (!d.active) {
    d.active = true;
    setHover(null);
    front.style.cursor = 'default';
  }
  // Press to the rim for an immediate traverse. Inside the shallow band
  // keep a separate, slower range for approaching one adjacent title.
  const launch = 0.36 + 0.36 * ease((pressure - 0.21) / 0.79);
  const ramp = preferences.paused ? 1 : launch + (1 - launch) * ease(age / (143 - 63 * pressure));
  const px = (clamp(sqrt(viewState.W * viewState.H) * 0.8, 270, 1860) * d.speed * ramp) / max(1, hypot(x, y));
  const smooth = preferences.paused || fresh ? 1 : 1 - exp(-motion.delta * 51);
  d.vx = x ? mix(d.vx, x * px, smooth) : 0;
  d.vy = y ? mix(d.vy, y * px, smooth) : 0;
  // Move camera and target together. No momentum is left after the pointer retreats.
  const dx = (motion.delta * d.vx) / viewState.sx / motion.cam.z,
    dy = (motion.delta * d.vy) / viewState.sy / motion.cam.z;
  motion.cam.x += dx;
  motion.dest.x += dx;
  motion.cam.y += dy;
  motion.dest.y += dy;
  motion.moveUntil = motion.now + 65;
}
function edgeMark() {
  const d = drift;
  if (!d.active) return;
  const speed = max(abs(d.ox), abs(d.oy));
  const x = clamp(d.x, 12, viewState.W - 12),
    y = clamp(d.y, 12, viewState.H - 12);
  const ctx = canvasContext.ctx;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(d.vy, d.vx));
  const fade = preferences.paused ? 1 : ease((motion.now - d.start) / 82);
  // Two tapering wakes appear on the trailing side of the pointer. They
  // point along the actual velocity, including when turning a corner.
  const width = 17 + speed * 26;
  const wash = ctx.createLinearGradient(-width, 0, 6, 0);
  wash.addColorStop(0, rgba(T.accentRgb, 0));
  wash.addColorStop(0.7, rgba(T.accentRgb, 0.66));
  wash.addColorStop(1, rgba(T.etchRgb, 0.96));
  ctx.fillStyle = wash;
  for (const side of [-1, 1]) {
    const s = side < 0 ? 0.95 : 0.68;
    const breath = preferences.paused ? 0 : 1.2 * sin(motion.clock * 3.5 + side);
    const bend = side * (4.5 + 5 * speed + breath);
    ctx.globalAlpha = fade * (0.61 + 0.39 * speed);
    ctx.beginPath();
    ctx.moveTo(-width * s, bend * 0.82);
    ctx.bezierCurveTo(-width * 0.5 * s, bend * 1.61, -8, bend * 0.7, 5, side * 0.7);
    ctx.bezierCurveTo(-9, bend * 0.22, -width * 0.48 * s, bend * 1.51, -width * s, bend * 0.82);
    ctx.fill();
  }
  ctx.restore();
  return true;
}
function edgeConfig() {
  const btn = $('autoPan');
  btn.setAttribute('aria-pressed', String(drift.enabled));
  btn.classList.toggle('on', drift.enabled);
  btn.title = drift.enabled ? '关闭贴边移动' : '开启贴边移动';
}
function switchEdge() {
  stopDrift();
  drift.enabled = !drift.enabled;
  edgeConfig();
  updateBar();
  scheduleSave();
}
function installCurrent() {
  window.addEventListener('pointermove', edgeMove, { capture: true, passive: true });
  front.addEventListener('pointerleave', () => stopDrift());
  window.addEventListener('blur', () => stopDrift());
  window.addEventListener('resize', () => stopDrift());
  document.addEventListener('visibilitychange', () => stopDrift());
  window.addEventListener('pointerdown', () => stopDrift(), true);
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Shift') {
        drift.shift = true;
        stopDrift(false);
      } else stopDrift();
    },
    true,
  );
  window.addEventListener(
    'wheel',
    () => {
      stopDrift();
      drift.blocked = performance.now() + 62;
    },
    { passive: true, capture: true },
  );
  window.addEventListener(
    'keyup',
    (e) => {
      if (e.key === 'Shift') drift.shift = false;
    },
    true,
  );
  $('autoPan').onclick = switchEdge;
  edgeConfig();
}
export { drift, edgeMark, edgeTick, installCurrent, stopDrift, switchEdge };
