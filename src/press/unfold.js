import { activeSheet, letterSlots, inkSlot } from './composition.js';
import { viewState, motion } from '../app/session.js';
import { offsetAt } from '../edition/verse-layout.js';
import { min, max, clamp, ease, hypot } from '../shared/math.js';
import { canvasContext, darkSpot } from '../art/drawing.js';
import { T } from '../art/paint.js';
export { layout as layoutUnfold, paintUnfold };
/** @param {UnfoldSeed} s */
function layout(s) {
  const plan = activeSheet(s.poem),
    W = viewState.W,
    H = viewState.H,
    v = plan.vertical;
  const offset = offsetAt(plan, s.a.l === 0 ? s.a.row : 0),
    // The preview maps page coordinates to screen pixels in place.
    slots = letterSlots(s.poem, plan, offset).map((c) => ({ ...c }));
  const anchor = slots.find((c) => c.a === s.a) || slots[0];
  const left = min(...slots.map((c) => c.x - c.hw)),
    right = max(...slots.map((c) => c.x + c.hw));
  const top = min(...slots.map((c) => c.y - c.hh)),
    bottom = max(...slots.map((c) => c.y + c.hh));
  const unit = min(W / 1550, (H - 89) / 751, (W - 90) / (right - left), (H - 112) / (bottom - top));
  const px = unit * plan.size,
    width = (right - left) / plan.size,
    height = (bottom - top) / plan.size;
  const ox = clamp(s.x - anchor.x * unit, 44 - left * unit, W - 44 - right * unit);
  const oy = clamp(s.y - anchor.y * unit, 55 - top * unit, H - 55 - bottom * unit);
  for (const c of slots) {
    c.x = ox + c.x * unit;
    c.y = oy + c.y * unit;
    c.hw *= unit;
    c.hh *= unit;
  }
  const sx = ox + left * unit,
    sy = oy + top * unit;
  return {
    s,
    plan,
    slots,
    anchor,
    W,
    H,
    px,
    v,
    width,
    height,
    sx,
    sy,
    unit,
    ox,
    oy,
    offset,
    p: 0,
    start: motion.now,
    closing: false,
    bounds: { x: sx, y: sy, r: sx + px * width, b: sy + px * height },
  };
}
// Use exactly the same positions for the last preview frame and the first
// travelling frame, including when a click interrupts an unfinished preview.
/** @param {Unfold} f @param {InkSlot} c */
export function previewSlot(f, c) {
  const { p, s, anchor, unit } = f;
  const lag = c === anchor ? 0 : min(0.31, 0.055 + hypot(c.x - anchor.x, c.y - anchor.y) / 1970);
  const q = ease((p - lag) / (1 - lag));
  const follow = (c === anchor ? 1 : 0.24) * (1 - q);
  return {
    x: c.x + (s.x - c.x) * follow,
    y: c.y + (s.y - c.y) * follow,
    scale: unit * (0.936 + 0.064 * q),
    alpha: ease(p * 1.45) * q,
  };
}
/** @param {Unfold} f */
export function shadeUnfold(f, strength = 1) {
  const { p, bounds: b, px } = f,
    g = canvasContext.ctx;
  g.save();
  g.globalAlpha = strength * ease(p * 1.45);
  darkSpot(
    (b.x + b.r) / 2,
    (b.y + b.b) / 2,
    (b.r - b.x) * 0.8 + 1.51 * px,
    (b.b - b.y) * 0.8 + 1.46 * px,
    T.light ? 0.59 : 0.64,
  );
  g.restore();
}
/** @param {Unfold} f */
function paintUnfold(f) {
  shadeUnfold(f);
  for (const c of f.slots) {
    const at = previewSlot(f, c);
    inkSlot(canvasContext.ctx, c, f.v, at.alpha, at.x, at.y, at.scale);
  }
}
