import { isNarrowViewport } from '../shared/geometry.js';
import { bendSpace, boxDistance } from './lens-field.js';
import { reverseReading, entryTime, sheetAnchor } from '../press/motion.js';
import { studio } from '../press/studio.js';
import { followRoll, openingLayers, READING_DELAY } from '../engine/opening.ts';
import { updateBar } from './commands.js';
import { setHover } from './hover.js';
import {
  leavePage,
  clearDepth,
  deep,
  enterNode,
  firstOnShelf,
  mounted,
  readSpace,
  retreat,
  topScene,
} from './depth.js';
import { pick } from './map.js';
import { hitAt } from './hits.js';
import { live, motion, pointerState, preferences, viewState } from './session.js';
import { zoomAt } from './viewState.js';
import { blend, projectPoint } from './projection.js';
import { abs, clamp, ease, hypot, max, min, mix } from '../shared/math.js';

/** @param {number} x @param {number} y */
function nearestWord(x, y) {
  let a = pick(x, y);
  if (a) return a;
  let dist = clamp(min(viewState.W, viewState.H) * 0.078, 35, 100);
  for (const b of live) {
    if (b.alpha < 0.18) continue;
    const d = hypot(max(0, abs(x - b.px) - b.sw * 0.47), max(0, abs(y - b.py) - b.sh * 0.47));
    if (d < dist) {
      a = b;
      dist = d;
    }
  }
  return a;
}
/** @param {number} n */
export function centerZoom(n) {
  setHover(null);
  if (!spatialZoom(viewState.W * 0.5, viewState.vY, n)) zoomAt(viewState.W * 0.5, viewState.vY, n);
}
/** @param {number} x @param {number} y @param {number} f */
function spatialZoom(x, y, f, plain = false) {
  if (
    pointerState.inkMode ||
    pointerState.drawing ||
    pointerState.connect ||
    pointerState.peek ||
    pointerState.hideNames ||
    pointerState.mode ||
    !Number.isFinite(f) ||
    abs(f - 1) < 0.002
  )
    return false;
  if (plain) {
    if (mounted() || deep.save) {
      clearDepth();
      updateBar();
    }
    return false;
  }
  const d = deep;
  // The wheel dispatcher owns the handoff from an in-place preview.
  const landing = topScene();
  if (!landing || !d.anchor) return false;
  const last = d.lastWheel || 0,
    step = Math.log(f),
    first = motion.now - last > 180;
  if (first || d.gesture * step < 0) d.gesture = 0;
  d.gesture += step;
  if (!first && motion.now - last < 108) return true;
  const h = hitAt(x, y);
  if (f < 1) {
    if (abs(d.gesture) < 0.076) return true;
    d.lastWheel = motion.now;
    d.gesture = 0;
    if (
      landing.a.l === 1 &&
      !preferences.paused &&
      !d.pair &&
      !d.clean &&
      !landing.mask &&
      !d.previous &&
      !d.save &&
      d.path.length === 1
    ) {
      if (!reverseReading()) leavePage();
      return true;
    }
    retreat();
    if (mounted()) deep.lastWheel = motion.now;
    return true;
  }
  if (landing.entry?.closing) {
    landing.created = motion.now - landing.entry.progress * entryTime(landing);
    delete landing.entry.closing;
    motion.dest = { ...d.anchor };
    return true;
  }
  if (abs(d.gesture) < 0.084) return true;
  d.gesture = 0;
  d.lastWheel = motion.now;
  // On the margin of an open poem the wheel controls this poem, even
  // when a second title on the map happens to be under the cursor.
  if (landing.a.l === 1) {
    if (!d.clean && !d.pair && motion.now - d.created > 180) readSpace();
    return true;
  }
  if (h?.kind === 'title' && h.a) {
    enterNode(h.a, true);
    return true;
  }
  // A restored shelf has no pointer origin until the reader enters a new page.
  const travel = d.entryX == null || d.entryY == null ? 0 : hypot(x - d.entryX, y - d.entryY);
  if (boxDistance(x, y) > 1.1 && travel > 28) {
    const b = nearestWord(x, y);
    if (b) {
      enterNode(b, true);
      return true;
    }
  }
  if (landing.a.l === 2) {
    /** @type {WorldNode} */
    let p = firstOnShelf(landing);
    if (travel > 23)
      for (const q of landing.spots)
        if (q.kind === 'title' && abs(q.x - x) < q.w * 0.52 && abs(q.y - y) < q.h * 0.55) {
          p = q.a;
          break;
        }
    enterNode(p, true);
  }
  return true;
}
// Retarget from the pose on screen, including a reversal in mid-transition.
/** @param {'resting'|'spread'} key @param {number} target */
function transition(key, target) {
  const tracks = deep.transitions ??= {};
  if (preferences.paused || deep[key] === target) {
    delete tracks[key];
    return target;
  }
  let track = tracks[key];
  if (!track || track.to !== target)
    track = tracks[key] = { from: deep[key], to: target, start: motion.now };
  const t = (motion.now - track.start) / 280;
  if (t >= 1) {
    delete tracks[key];
    return target;
  }
  return mix(track.from, target, ease(t));
}
function advanceOpening() {
  const d = deep;
  d.resting = transition('resting', Number(d.clean));
  d.spread = transition('spread', Number(!!d.pair));
  const inset = studio.inset || 0;
  d.inset = blend(d.inset ?? 0, inset, 19);
  if (abs(inset - d.inset) < 0.05) d.inset = inset;
  const scene = topScene();
  if (!scene || !d.anchor || !d.origin) return;
  const entry = scene.entry;
  if (entry) {
    const before = entry.progress;
    if (preferences.paused && entry.closing) {
      leavePage();
      return;
    }
    if (preferences.paused || d.clean || d.pair || scene.mask) {
      if (entry.closing || entry.wheel != null || before < 1) motion.dest = { ...d.anchor };
      entry.progress = 1;
      delete entry.closing;
      delete entry.wheel;
      delete entry.shift;
    } else if (entry.closing) {
      const back = entry.closing;
      entry.progress = max(0, back.start - (motion.now - back.time) / (entry.remote ? 276 : 540));
      if (!entry.progress) {
        if (entry.source) Object.assign(motion.cam, d.origin);
        leavePage();
        return;
      }
    } else if (entry.wheel != null) {
      entry.progress = followRoll(before, entry.wheel, motion.delta);
    } else if (before < 1) {
      entry.progress = clamp((motion.now - scene.created) / entryTime(scene), 0, 1);
    }
    if (before < 1 && entry.progress === 1) {
      scene.readableAt = performance.now() + READING_DELAY;
      if (!entry.shift) delete entry.wheel;
    }
    if (before !== entry.progress || !entry.layers) entry.layers = openingLayers(entry.progress);
    const relay = entry.pickup;
    if (relay) {
      relay.mix = ease((motion.now - relay.time) / 165);
      if (relay.mix === 1 || preferences.paused) delete entry.pickup;
    }
    // Sample the projection directly, avoiding a second, lagging camera
    // easing on top of the scroll. Reversing samples the same coordinates.
    if (entry.source && (before < 1 || entry.closing)) {
      for (const axis of /** @type {const} */ (['x', 'y', 'z'])) {
        const value = mix(d.origin[axis], d.anchor[axis], entry.layers.camera);
        motion.cam[axis] = motion.dest[axis] = entry.pickup ? mix(entry.pickup.camera[axis], value, entry.pickup.mix ?? 0) : value;
      }
    }
    d.open = entry.progress;
  } else d.open = blend(d.open, 1, 13);
  if (d.open > 0.998) d.open = 1;
}
// Opening, camera integration and boundary checks run in this order, so
// an anchor crossing the edge is handled on the same frame.
/** @param {Action} advanceView */
function tickDepth(advanceView) {
  advanceOpening();
  advanceView?.();
  const d = deep;
  d.box = null;
  const f = topScene();
  if (!f || !d.anchor || pointerState.peek || pointerState.hideNames || pointerState.inkMode) return;
  // A search or catalogue visit replaces the page before the camera reaches
  // the new anchor. Keep that handoff alive while the anchor is off-screen.
  // Once the camera arrives, ordinary off-screen cleanup can resume.
  if (d.replacing && motion.cam.x === motion.dest.x && motion.cam.y === motion.dest.y &&
      motion.cam.z === motion.dest.z) d.replacing = false;
  const p = projectPoint(d.anchor.x, d.anchor.y);
  f.sway ??= clamp((p.px / viewState.W - 0.5) * 2, -1, 1);
  const b = d.box = setupLens(d, f, p, viewState, motion.now);
  if (
    !d.replacing &&
    !f.entry?.closing && (f.entry?.progress ?? 1) >= 1 &&
    (abs(p.px - viewState.W / 2) > viewState.W * 0.5 + b.extentX * 0.24 ||
      abs(p.py - viewState.vY) > viewState.H * 0.5 + b.extentY * 0.32) &&
    motion.now - d.created > 480
  ) {
    clearDepth();
    updateBar();
  }
}

// Only the newly created box is written during projection.
/** @param {DepthModel} d @param {ReadingScene} f @param {PixelPoint} p @param {View} viewState @param {number} now */
function setupLens(d, f, p, viewState, now) {
  const narrow = isNarrowViewport(viewState.W, viewState.H);
  const spread = d.spread,
    layers = f.entry?.layers,
    open = layers?.water ?? ease(d.open);
  const bias = (narrow ? 0 : 1) * (1 - spread) * (1 - d.resting);
  const unit = narrow
    ? min((viewState.W - 18) / 419, (viewState.H - 108) / 664)
    : min(viewState.W / 1550, (viewState.H - 89) / 751);
  // Use the available paper instead of tying the closer view to a fixed percentage.
  const enlarged = narrow
    ? min((viewState.W - 10) / 398, (viewState.H - 70) / 657)
    : min(viewState.W / 1166, (viewState.H - 70) / 600);
  const inset = !narrow && !d.pair && f.a.l === 1 ? d.inset : 0;
  const closeUnit = max(unit, min(enlarged, unit * 1.26));
  const size = mix(unit, closeUnit, d.resting);
  const sz = inset ? min(size, (viewState.W - inset) / 1140) : size;
  const bx = sz * (narrow ? 230 : 652),
    by = sz * (narrow ? 346 : 339);
  const tx = f.a.l === 1 && f.a.k.length >= 20 ? 0 : min(viewState.W * (0.099 + f.sway * 0.023), viewState.W * 0.5 - 605 * sz - 23);
  const ty = min(viewState.H * (f.a.l === 2 ? 0.066 : 0.082), viewState.vY - 66 - 239 * sz);
  // Keep the first frame close to the spot under the pointer. Moving the
  // camera still displaces the entire page rather than detaching the text.
  const handoff = d.replacing ? 1 - ease((now - d.created - 104) / 185) : 0;
  const x = mix(p.px, viewState.W / 2, handoff) + bias * open * max(0, tx);
  const y = mix(p.py, viewState.vY, handoff) - bias * open * max(0, ty);
  const b = /** @type {ReadingBox} */ ({
    extentX: bx, extentY: by,
    x,
    y,
    u: sz,
    targetU: min(d.clean ? closeUnit : unit, inset ? (viewState.W - inset) / 1140 : Infinity),
    bx: mix(bx, viewState.W * 0.481, d.spread),
    by: mix(by, (viewState.H - 100) * 0.435, d.spread),
    narrow,
    open,
    space: layers?.space ?? open,
    paper: layers?.paper ?? open,
    sky: layers?.sky ?? open,
    relief: layers?.relief ?? open,
    heading: f.entry?.heading?.a,
    bias,
    width: viewState.W, height: viewState.H,
    margin: narrow ? 36 : 82 * sz,
  });
  sheetAnchor(f, b, d, viewState, tx, ty);
  const relay = f.entry?.pickup;
  if (relay) {
    for (const key of /** @type {const} */ (['x', 'y', 'space', 'open', 'paper', 'sky', 'relief', 'margin']))
      b[key] = mix(relay.box[key], b[key], relay.mix ?? 0);
  }
  if (inset) b.x = max(b.x, (viewState.W + inset) / 2);
  const center = f.entry?.source ? ease(f.entry.progress / 0.46) : 1;
  // Paper sits under the type and the low block, never over the whole atlas.
  const plan = f.layout;
  const W = b.width, H = b.height;
  const wide = d.pair || f.a.l === 2 || (plan?.limit ?? 0) > 0;
  const right = plan?.heads?.reduce((r,c) => max(r, c.x + (plan.vertical ? c.size : c.pitch*c.text.length)*.56), plan.right);
  b.reserve = narrow ? [9, y-294*sz, W-9, y+275*sz] : [
    b.x + (wide ? -575 : (plan?.left ?? -303) - 54)*sz,
    b.y + min(-170, (plan?.top ?? -160)-28, ...(plan?.heads || []).map(c=>c.y-(plan?.vertical ? c.pitch*c.text.length : c.size)*.59-16))*sz,
    b.x + (wide ? 575 : (right ?? 436) + 36)*sz,
    b.y + 300*sz,
  ];
  b.plate = narrow ? [10, y+38*sz, W-10, min(H-18,y+386*sz)] :
    [max(88*sz, b.x-846*sz), b.y-83*sz, b.x-58*sz, b.y+348*sz];
  if ((plan?.limit ?? 0) > 0 && !narrow) b.plate = [max(20,x-605*sz),y+245*sz,min(W-20,x+605*sz),y+365*sz];
  if (d.pair) b.reserve = [W*.04,H*.07,W*.96,H*.93];
  b.basinX = !f.entry || center === 1 ? b.x : mix(f.entry.x * viewState.W, b.x, center);
  b.basinY = !f.entry || center === 1 ? b.y : mix(f.entry.y * viewState.H, b.y, center);
  return b;
}
export { bendSpace, boxDistance, setupLens, spatialZoom, tickDepth };
