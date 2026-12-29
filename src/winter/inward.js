import { invalidateInk } from '../app/invalidation.js';
import {
  pointerState as ptr,
  viewState,
  front,
  motion,
  preferences,
  live,
  artHit,
  drift,
} from '../app/session.js';
import { mounted, deep, topScene } from '../app/depth-state.js';
import { hitAt } from '../app/hits.js';
import { hypot, abs, exp, ease, min, max } from '../shared/math.js';
import { layoutUnfold, paintUnfold } from '../press/unfold.js';
import { activeSheet } from '../press/composition.js';
import { night } from './treat.js';
import { setHover } from '../app/hover.js';
import { tracePlace } from '../app/wayfinding.js';
import { clearReading } from '../edition/gloss.js';
import { requestPlate } from '../edition/scenery.js';
/** @type {UnfoldSeed|null} */
let seed = null;
/** @type {Unfold|null} */
let view = null;
let escapeAt = -400;
const canUnfold = () =>
  viewState.W >= 900 &&
  viewState.H >= 560 &&
  !mounted() &&
  !deep.box &&
  !deep.save &&
  !(
    ptr.mode ||
    ptr.connect ||
    ptr.hideNames ||
    ptr.peek ||
    ptr.inkMode ||
    ptr.drawing ||
    ptr.gesture ||
    drift.active ||
    ptr.drag?.moved
  );
/** @param {WorldNode|null} a */
const poetry = (a) => a && (a.l === 1 ? a : a.l === 0 ? a.p : null);
/** @param {Unfold} f @param {number} x @param {number} y */
const touching = (f, x, y, pad = 0) =>
  f.bounds &&
  x >= f.bounds.x - pad &&
  x <= f.bounds.r + pad &&
  y >= f.bounds.y - pad &&
  y <= f.bounds.b + pad;
function leave() {
  seed = null;
  if (view) view.closing = true;
}
// The capture phase only seeds the preview. Input owns all changes of layer.
/** @param {(x:number,y:number)=>WorldNode|null} pickMap */
export function bindInward(pickMap) {
  front.addEventListener(
    'wheel',
    (e) => {
      if (
        !canUnfold() ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        (e.shiftKey && !unfoldAt(e.clientX, e.clientY)) ||
        ptr.drag ||
        !e.deltaY ||
        hitAt(e.clientX, e.clientY)
      ) {
        leave();
        return;
      }
      const t = motion.now,
        x = e.clientX,
        y = e.clientY;
      if (view && !view.closing && touching(view, x, y, 17)) {
        if (e.deltaY > 0) {
          leave();
          escapeAt = t;
        }
        return;
      }
      if (e.deltaY > 0) {
        leave();
        return;
      }
      const a = pickMap(x, y),
        poem = poetry(a);
      if (!a || !poem || !poem.k.length) {
        seed = null;
        return;
      }
      if (
        !seed ||
        t - seed.start > 1550 ||
        t - seed.t > 350 ||
        seed.poem !== poem ||
        hypot(x - seed.x, y - seed.y) > 31
      ) {
        seed = { a, poem, t, start: t, x, y, initial: motion.dest.z };
      }
      seed.t = t;
    },
    { capture: true, passive: true },
  );
  front.addEventListener('pointerleave', leave);
  window.addEventListener('blur', leave);
  window.addEventListener(
    'keydown',
    (e) => {
      if (view || seed) {
        if (e.key === 'Escape' && view && !view.closing && canUnfold()) {
          leave();
          e.stopImmediatePropagation();
          e.preventDefault();
          return;
        }
        if (!['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) leave();
      }
    },
    true,
  );
}
/** @param {number} x @param {number} y */
export function pickUnfold(x, y) {
  if (!view || view.p <= 0.012 || view.closing || !canUnfold() || !touching(view, x, y, 4)) return null;
  for (const c of view.slots) {
    if (abs(c.x - x) < c.hw && abs(c.y - y) < c.hh) return c.role === 2 ? view.s.poem : c.a;
  }
  return view.s.poem;
}
/** @param {Unfold} f @param {number} x @param {number} y */
const nearPreview = (f, x, y) =>
  f && !f.closing && (touching(f, x, y, 17) || hypot(f.s.x - x, f.s.y - y) < 32);
/** @param {number} x @param {number} y */
export function unfoldAt(x, y) {
  return canUnfold() && view && nearPreview(view, x, y) ? view.s.a : null;
}
export function unfoldReady() {
  return Boolean(
    view && !view.closing && (preferences.paused || (view.p >= 0.92 && motion.now - view.start >= 200)),
  );
}
/** @param {ReadingScene} scene */
export function takeUnfold(scene) {
  const f = view;
  if (!f || !scene.entry || !nearPreview(f, ptr.mx, ptr.my) || scene.a !== f.s.poem) return;
  const entry = scene.entry;
  entry.unfold = f;
  entry.source = f.s.a;
  entry.x = f.s.x / viewState.W;
  entry.y = f.s.y / viewState.H;
  entry.size = Math.min(f.s.a.fs, (viewState.W * 0.36) / f.s.a.n.length);
  entry.vertical = f.s.a.vertical;
  entry.remote = false;
  scene.resume = { key: f.plan.key, offset: f.offset };
}
/** @param {Unfold|null|undefined} f */
export function returnUnfold(f) {
  if (!f || f.W !== viewState.W || f.H !== viewState.H || preferences.paused) return;
  view = f;
  view.closing = true;
}
function tracking() {
  if (!canUnfold()) {
    leave();
    view = null;
    return;
  }
  const z = motion.cam.z;
  if (seed && !view) {
    if (motion.now - seed.t > 620 || hypot(ptr.mx - seed.x, ptr.my - seed.y) > 29) seed = null;
    else if (z >= 2.04 && motion.dest.z >= seed.initial * 1.15 && motion.now - escapeAt >= 140) {
      view = layoutUnfold(seed);
      requestPlate(seed.poem, view.plan);
      seed = null;
    }
  }
  if (!view) return;
  if (
    view.W !== viewState.W ||
    view.H !== viewState.H ||
    view.v !== preferences.pageVertical ||
    view.plan !== activeSheet(view.s.poem)
  ) {
    view = seed = null;
    return;
  }
  const f = view;
  if (
    (!touching(f, ptr.mx, ptr.my, 32) && hypot(f.s.x - ptr.mx, f.s.y - ptr.my) > 34) ||
    z < 1.82 ||
    ptr.drag?.moved
  )
    leave();
  const goal = +!f.closing;
  f.p = preferences.paused ? goal : f.p + (goal - f.p) * (1 - exp(-(f.closing ? 21 : 9.5) * motion.delta));
  if (f.p < 0.003 && f.closing) view = null;
  if (f.p > 0.999) f.p = 1;
}
export function updateUnfold() {
  const was = view,
    p = was?.p;
  tracking();
  night.open = view;
  if (was && !view && canUnfold()) {
    setHover(null);
    tracePlace(null);
    clearReading();
  }
  if (was !== view || p !== view?.p) {
    invalidateInk();
    return true;
  }
  return false;
}
export function reserveUnfold() {
  const entry = topScene()?.entry,
    preview = view ?? entry?.unfold;
  const progress = entry?.progress ?? 1;
  if (!preview || (!view && progress >= 0.59)) return;
  const { s, px, bounds: b, p } = preview;
  const width = b.r - b.x,
    height = b.b - b.y,
    cx = b.x + width * 0.5,
    cy = b.y + height * 0.5;
  const reach = ease(p * 1.49) * (view ? 1 : 1 - ease(progress / 0.59));
  const maxD = min(viewState.W, viewState.H) * 0.35;
  for (const a of live) {
    let dx = max(0, abs(a.px - cx) - width * 0.5 - a.sw * 0.5),
      dy = max(0, abs(a.py - cy) - height * 0.5 - a.sh * 0.5);
    let d = hypot(dx, dy);
    let farther = ease((d - 5) / maxD);
    let opacity = min(0.66, 0.135 + 0.54 * farther);
    if (a.l === 2) opacity *= 0.82;
    if (poetry(a) === s.poem) opacity *= 0.05;
    a.alpha *= 1 - reach * (1 - (0.022 + opacity * ease((d - px * 0.29) / (px * 2.9))));
    a.setAt = 0;
  }
  for (const h of artHit) {
    let dx = max(0, abs(h.x - cx) - width * 0.5 - h.s * 0.3),
      dy = max(0, abs(h.y - cy) - height * 0.5 - h.s * 0.22);
    h.alpha *= 1 - reach * (1 - (0.064 + 0.65 * ease(hypot(dx, dy) / (maxD * 0.96))));
  }
}

export function drawUnfold() {
  if (!view || view.p < 0.012) return false;
  clearReading();
  paintUnfold(view);
  return true;
}
