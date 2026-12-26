import { atlasState } from '../press/atlas.js';
import { silkTone } from '../winter/treat.js';
import { rgba, T } from '../art/paint.js';
import { deep } from '../app/depth-state.js';
import { drift, motion, pointerState, preferences, viewState } from '../app/session.js';
import { canvasContext } from '../art/drawing.js';
import { coupletPeer } from './library.js';
import { currents, prepareSky } from './currents.js';
import { drawWake, silkField } from './wake.js';
import { commitStroke, draft, tide } from './strokes.js';
import { PI, TAU, abs, clamp, cos, ease, mix, sin } from '../shared/math.js';
import { fans, initTide } from './flow-tide.js';
import { skyWeight, drawSky } from './flow-sky.js';

function marginOnly() {
  // Winter silk themes already render their full rivers and glints on the GPU
  // via winterPass. Keep waterPass exclusively for interactive wake and ripples.
  return Boolean(silkTone());
}

// WebGL consumes the field parameters and only streams the transient wake.
// The software renderer still samples every curve through draft()/bead().
export function tideFrame() {
  buildTide(null);
  return tide;
}

/** @param {DrawContext|null} g */
function buildTide(g) {
  const m = tide,
    z = motion.cam.z;
  m.end = m.specks = m.len = 0;
  m.painter = g;
  m.gain = 0;
  m.currents = currents;
  m.fans = fans;
  m.clock = motion.clock;
  m.z = z;
  m.far = skyWeight();
  m.auxiliary = marginOnly();
  m.impulse = false;
  if (deep.resting >= 0.99) {
    silkField.wakes.length = 0;
    return;
  }
  if (drift.intensity <= 0) {
    silkField.wakes.length = 0;
    return;
  }
  m.xs = viewState.sx * z;
  m.ys = viewState.sy * z;
  m.dx = motion.cam.x - viewState.W / (2 * m.xs);
  m.dy = motion.cam.y - viewState.vY / m.ys;
  m.depth = ease((z - 1.38) / 2.88);
  m.aperture = deep.box;
  // A crossing parts a narrow stroke. Coming to rest opens a wider
  // passage; the lift stays local even when an author has dozens of works.
  const touch = pointerState.hover;
  const hold = touch ? ease((motion.now - pointerState.hold - 48) / 212) : 0;
  const weight = touch?.l === 2 ? 1 : touch?.l === 1 ? 0.71 : 0.5;
  m.hand = preferences.paused ? 0 : pointerState.force * (0.28 + 0.24 * hold * weight);
  m.radius = 1 / (clamp(viewState.W * 0.115, 96, 216) * (0.83 + 0.55 * hold * weight)) ** 2;
  m.gain =
    atlasState.flow *
    motion.ground *
    (1 - 0.97 * deep.resting) *
    drift.intensity *
    (0.26 + 0.74 * motion.ground);
  m.impulse = !!pointerState.flash && !preferences.paused && motion.now - pointerState.flash.t < 812;
  if (m.impulse && pointerState.flash) {
    const u = (motion.now - pointerState.flash.t) / 812;
    m.front = 17 + 236 * u * (1.46 - 0.46 * u);
    m.energy = 20 * (1 - u) ** 2;
  }
  if (!g) {
    const { hand, aperture, impulse } = m;
    m.hand = 0;
    m.aperture = null;
    m.impulse = false;
    drawWake();
    if (impulse) ripple();
    Object.assign(m, { hand, aperture, impulse });
    return;
  }
  const original = m.gain,
    far = skyWeight();
  const withdraw = 0;
  drawSky(far, withdraw);
  m.gain = original * (1 - 0.88 * far);
  fans();
  m.gain = original;
  m.hand = 0;
  m.aperture = null;
  m.impulse = false;
  drawWake();
  if (pointerState.flash && !preferences.paused) ripple();
}

function ripple() {
  if (!pointerState.flash) return;
  const age = (motion.now - pointerState.flash.t) / 812;
  if (age > 1) return;
  for (let j = 0; j < 4; j++) {
    const u = age - 0.077 * j;
    if (u < 0) continue;
    const radius = 14 + 218 * u * (1.46 - 0.46 * u);
    const a0 = j * 2.41 + 0.33 * motion.clock;
    for (let i = 0; i <= 54; i++) {
      const f = i / 54,
        b = a0 + (j ? 3.8 : TAU) * f;
      const k = radius + sin(b * 3.0 + u * 4 + j) * 3 * u;
      draft(
        pointerState.flash.x + cos(b) * k,
        pointerState.flash.y + sin(b) * k * 0.91,
        0.79 + 0.19 * (j % 2),
        (0.62 - 0.064 * j) * (1 - u) ** 3 * (j ? sin(f * PI) : 0.56),
      );
    }
    commitStroke();
  }
}

// Echo the other half of a couplet in place, with no line across intervening words.
/** @param {WorldNode} a @param {number} elapsed */
function echoLine(a, elapsed, strength = 1, paired = true) {
  let drawn = false;
  const pair = paired && !pointerState.hideNames ? coupletPeer(a) : null;
  /** @param {WorldNode} b @param {number} t @param {boolean} other */
  const sweep = (b, t, other) => {
    if (t < 0 || b.px + b.sw < 0 || b.px - b.sw > viewState.W || b.py < 0 || b.py > viewState.H) return;
    const amt = preferences.paused ? 1 : ease((t + 25) / 143);
    if (b.alpha < 0.06 || b.fs < 2) return;
    const half = (b.vertical ? b.sh : b.sw) * 0.51 + 1;
    const offset = (b.vertical ? b.sw : b.sh) * 0.51 + clamp(b.fs * 0.074, 1.7, 4.6);
    const y = b.vertical ? -offset : offset;
    canvasContext.ctx.save();
    canvasContext.ctx.translate(b.px, b.py);
    canvasContext.ctx.rotate(b.rot + (b.vertical ? PI * 0.5 : 0));
    const x = mix(-half, half, amt);
    const alpha = other ? 0.68 : 0.92;
    const h = canvasContext.ctx.createLinearGradient(-half, 0, half, 0);
    h.addColorStop(0, rgba(T.accentRgb, 0.13));
    h.addColorStop(0.31, rgba(T.accentRgb, 0.94));
    h.addColorStop(0.87, rgba(T.accentRgb, 0.63));
    h.addColorStop(1, rgba(T.accentRgb, 0.19));
    canvasContext.ctx.strokeStyle = h;
    canvasContext.ctx.globalAlpha = strength * alpha;
    const pressure = clamp(b.fs * 0.036, 0.8, 2.4) * (other ? 0.72 : 1);
    const ctx = canvasContext.ctx;
    ctx.beginPath();
    ctx.moveTo(-half, y);
    const dx = x + half;
    ctx.bezierCurveTo(
      -half + 0.21 * dx,
      y - pressure * 0.38,
      x - 0.32 * dx,
      y + pressure * 0.82,
      x,
      y - pressure * 0.36,
    );
    ctx.bezierCurveTo(x - 0.18 * dx, y + pressure * 0.85, -half + 0.09 * dx, y + pressure * 1.12, -half, y);
    ctx.fillStyle = h;
    ctx.fill();
    drawn = true;
    canvasContext.ctx.restore();
  };
  sweep(a, elapsed, false);
  if (pair && a.l === 0) {
    const { begin, end } = a.p.units[a.unit];
    for (let j = begin; j <= end; j++)
      if (j !== a.row) sweep(a.p.k[j], preferences.paused ? 200 : elapsed - 62 * abs(j - a.row), true);
  }
  return drawn;
}

export { buildTide, currents, echoLine, initTide, prepareSky, skyWeight };
