import { required } from '../shared/required.js';
import { atlasState } from '../press/atlas.js';
import { night } from '../winter/treat.js';
import { pickUnfold } from '../winter/inward.js';
import { deep } from './depth-state.js';
import { stage, artHit, display, live, motion, pointerState, viewState } from './session.js';
import { boxDistance } from './lens-field.js';
import { abs, clamp, cos, hypot, sin } from '../shared/math.js';
import { projectDirect, visibleStep, onSheet } from './map-layout.js';

// 逆旋转到字框坐标系，再处理单独绘制的图形。
/** @param {number} x @param {number} y */
function pick(x, y) {
  return pickUnfold(x, y) ?? pickMap(x, y);
}

/** @param {number} x @param {number} y */
function pickMap(x, y) {
  if ((deep.box?.open ?? 0) > 0.64 && boxDistance(x, y) < 0.93) return null;
  if (display.gpuDirect || (!deep.box && !atlasState.fade && !night.open &&
      motion.now - motion.birth >= 550)) return pickWorld(x, y);
  return closestHit(x, y, live);
}

/** @param {number} x @param {number} y */
function pickWorld(x, y) {
  const f = display.gpuDirect ? required(display.gpuFrame, 'projection frame') : {
    fx: pointerState.fx, fy: pointerState.fy, lens: .285 * pointerState.force,
    inv: 1 / clamp(viewState.W * .115, 96, 220) ** 2,
  }, cam = motion.cam;
  const dx = x - f.fx, dy = y - f.fy;
  // Invert the monotonic radial warp before looking up the footprint.
  const r2 = (dx * dx + dy * dy) * f.inv;
  let u = 1;
  if (f.lens && r2 < 1) for (let i = 0; i < 4; i++) {
    const q = u * u * r2, b = f.lens * (1 - q);
    u -= (u * (1 + b * (1 - q)) - 1) / (1 + b * (1 - 5 * q));
  }
  const sx = cam.z * viewState.sx, sy = cam.z * viewState.sy;
  const wx = cam.x + (x + dx * (u - 1) - viewState.W / 2) / sx;
  const wy = cam.y + (y + dy * (u - 1) - viewState.vY) / sy;
  // The two-pixel hit slop can cross a cell corner.
  /** @type {Set<WorldNode>} */
  const candidates = new Set();
  for (const ox of [-4, 4]) for (const oy of [-4, 4])
    for (const a of stage.grid.local(wx + ox / sx, wy + oy / sy)) candidates.add(a);
  return closestHit(x, y, candidates, display.gpuDirect, true);
}

/** @param {number} x @param {number} y @param {Iterable<WorldNode>} candidates */
function closestHit(x, y, candidates, direct = false, indexed = false) {
  let best = null,
    d0 = 1e9;
  for (let a of candidates) {
    if (direct) projectDirect(a);
    else if (indexed && (a.visibleAt !== visibleStep || !onSheet(a))) continue;
    if (!(atlasState.mask & (1 << a.rank))) continue;
    if (a.alpha < 0.16 && !pointerState.hideNames) continue;
    let dx = x - a.px,
      dy = y - a.py;
    if (abs(dx) > a.sw * 0.58 + 3 || abs(dy) > a.sh * 0.67 + abs(a.rot * dx) + 3) continue;
    const ax = abs(dx * cos(a.rot) + dy * sin(a.rot)),
      ay = abs(-dx * sin(a.rot) + dy * cos(a.rot));
    if (ax > a.sw * 0.52 + 1.6 || ay > a.sh * 0.5 + 2) continue;
    let d = a.vertical ? ax + ay * 0.04 : ay + ax * 0.04;
    if (d < d0) {
      best = a;
      d0 = d;
    }
  }
  if (!best)
    for (let h of artHit)
      if (atlasState.mask & 1 && h.alpha > 0.16 && hypot((x - h.x) * 0.64, y - h.y) < h.s * 0.31) best = h.a;
  if (direct && best) {
    projectDirect(best);
    if (!best.l) projectDirect(best.p);
  }
  return best;
}

export { pick, pickMap, pickWorld };
