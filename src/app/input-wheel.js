import { entryTime } from '../press/motion.js';
import { rollProgress } from '../engine/opening.ts';
import { unfoldAt, unfoldReady } from '../winter/inward.js';
import { studio } from '../press/studio.js';
import { tracePlace } from './wayfinding.js';
import { deep, enterNode, leavePage, mounted, retreat, topScene } from './depth.js';
import { spatialZoom } from './lens.js';
import { setScale } from './setting.js';
import { pick } from './map.js';
import { hitAt } from './hits.js';
import { scheduleSave } from './records.js';
import { motion, pointerState, preferences, viewState } from './session.js';
import { zoomAt } from './viewState.js';
import { wheelFactor as wheelGain } from '../engine/space.ts';
import { stepPage } from '../edition/folio.js';
import { readingAt, wheelReading } from './reading.js';
import { hypot } from '../shared/math.js';
import { currentStroke, wheel, resetWheelOwner } from './input-state.js';
import { createRevision } from '../shared/revision.js';

// Work in log zoom so opposite scrolls undo each other. Large wheel packets
// have a soft ceiling, while sub-pixel trackpad input remains continuous.
/** @param {WheelEvent} e @param {number} distance */
function wheelFactor(e, distance) {
  return wheelGain(e.deltaMode, distance, e.ctrlKey);
}
const layoutRevision = createRevision();
/** @param {WheelEvent} e @param {number} dy @param {number} t */
function driveOpening(e, dy, t) {
  let entry = topScene()?.entry;
  if (!entry || entry.closing || preferences.paused || entry.remote || deep.pair || deep.clean) return false;
  if (entry.progress === 1 && entry.wheel == null) return false;
  if (entry.shift && !e.shiftKey) {
    releaseOpening();
    return true;
  }
  // Deliberate pointer travel can hand the same stroke to another poem.
  // Projection alone must never make a passing label steal it.
  const { mx, my } = pointerState;
  if (dy < 0 && deep.entryX != null && deep.entryY != null &&
      hypot(mx - deep.entryX, my - deep.entryY) > 32 && !deep.previous) {
    const other = pick(mx, my);
    if (other && other.l < 2 && (other.l ? other : other.p) !== topScene()?.a) {
      enterNode(other, true);
      entry = topScene()?.entry;
      if (!entry) return true;
    }
  }
  entry.shift = e.shiftKey;
  entry.wheel = rollProgress(entry.wheel ?? entry.progress, dy, e.deltaMode);
  if (entry.wheel === 0) {
    retreat();
    currentStroke().consume(t);
  } else if (entry.wheel === 1) currentStroke().consume(t);
  return true;
}
export function releaseOpening() {
  const scene = topScene(),
    entry = scene?.entry;
  if (!scene || !entry?.shift || entry.wheel == null) return;
  scene.created = motion.now - entry.progress * entryTime(scene);
  scheduleSave();
  currentStroke().consume(performance.now());
  delete entry.shift;
  delete entry.wheel;
}
/** @param {WheelEvent} e */
export function wheelZoom(e) {
  const page = topScene(),
    poem = page?.a.l === 1,
    direct = !e.ctrlKey && !e.metaKey && !e.altKey,
    normal = direct && !e.shiftKey,
    dy = e.deltaY || e.deltaX,
    t = performance.now(),
    x = pointerState.mx,
    y = pointerState.my;
  if (!dy || !Number.isFinite(dy)) return;
  const stroke = currentStroke();
  if (direct && poem && page.entry?.closing) {
    if (dy > 0) leavePage(true);
    else {
      page.created = motion.now - page.entry.progress * entryTime(page);
      delete page.entry.closing;
      if (deep.anchor) motion.dest = { ...deep.anchor };
    }
    currentStroke().consume(t);
    return;
  }
  const layoutKey = layoutRevision(preferences.pageVertical, preferences.verseScale, preferences.verseFont,
    preferences.settingLines, viewState.W, viewState.H, studio.inset);
  if (wheel.owner && (wheel.owner.layoutKey !== layoutKey || wheel.owner.target?.layout !== wheel.owner.layout))
    resetWheelOwner();
  stroke.begin(t);
  if (stroke.fresh || !normal) wheel.owner = null;
  if (direct && poem && (e.shiftKey || page.entry?.shift || page.entry?.wheel != null)) {
    if (driveOpening(e, dy, t)) return;
  }
  if ((stroke.blocked || t < wheel.quarantineUntil) && !e.altKey) return;
  if (poem && normal) {
    if ((page.entry?.progress ?? 1) < 1) return;
    const hasOverflow = (page.layout?.limit ?? 0) > 0 || (deep.pair?.layout?.limit ?? 0) > 0;
    if (hasOverflow && t < page.readableAt) return;
    // In a spread, only crossing into the other sheet transfers ownership.
    const hit = readingAt(x, y);
    if (!wheel.owner?.target || wheel.owner.scene !== page || wheel.owner.pair !== deep.pair ||
        (deep.pair && hit && hit !== wheel.owner.target)) {
      const target = hasOverflow ? hit : null;
      wheel.owner = { scene: page, pair: deep.pair, target, layout: target?.layout, layoutKey, time: t };
    }
    wheel.owner.time = t;
    if (wheel.owner.target) {
      const moved = wheelReading(wheel.owner.target, e);
      if (moved || hit || deep.pair) return;
      // At a boundary the same packet can now zoom from the margin.
      wheel.owner = null;
    }
  }
  // Multi-page poet catalogues (pages > 1) partition their directory area for
  // page flipping; single-page catalogues (readArea === null) pass through so
  // wheel enters/exits anywhere on screen.
  if (page?.a.l === 2 && normal) {
    const hit = readingAt(x, y);
    if (!wheel.owner?.target || wheel.owner.scene !== page || wheel.owner.pair !== deep.pair) {
      const target = hit === page ? page : null;
      wheel.owner = { scene: page, pair: deep.pair, target, layout: undefined, layoutKey, time: t };
    }
    wheel.owner.time = t;
    if (wheel.owner.target === page) {
      const step = Math.log(wheelFactor(e, dy));
      const last = deep.lastWheel || 0;
      const first = motion.now - last > 180;
      if (first || deep.gesture * step < 0) deep.gesture = 0;
      deep.gesture += step;
      if (!first && motion.now - last < 108) return;
      if (Math.abs(deep.gesture) < 0.08) return;
      deep.lastWheel = motion.now;
      deep.gesture = 0;
      if (stepPage(dy > 0 ? 1 : -1, false)) stroke.consume(t);
      return;
    }
  }
  if (poem && direct && e.shiftKey) {
    if (Math.abs(dy) < 0.1) return;
    setScale(preferences.verseScale - Math.sign(dy) * 5);
    stroke.consume(t);
    return;
  }
  if (!e.deltaY && !e.shiftKey) return;
  const factor = wheelFactor(e, dy);
  if (
    !mounted() &&
    direct &&
    dy < 0 &&
    !pointerState.hideNames &&
    !pointerState.inkMode &&
    !pointerState.connect &&
    !hitAt(x, y)
  ) {
    const preview = unfoldAt(x, y);
    if (preview && (!stroke.fresh || !unfoldReady()) && !e.shiftKey) {
      stroke.consume(t);
      return;
    }
    const target = preview ?? (e.shiftKey ? pick(x, y) : null);
    if (target) {
      enterNode(target, true);
      if (!driveOpening(e, dy, t)) stroke.consume(t);
      return;
    }
  }
  const pair = deep.pair,
    reading = deep.clean,
    mask = page?.mask;
  if (!spatialZoom(pointerState.mx, pointerState.my, factor, e.altKey)) {
    const z = motion.dest.z;
    zoomAt(pointerState.mx, pointerState.my, factor);
    if (motion.dest.z !== z && !mounted() && !hitAt(pointerState.mx, pointerState.my))
      tracePlace(pick(pointerState.mx, pointerState.my));
  } else if (
    page?.entry?.closing ||
    page !== topScene() ||
    pair !== deep.pair ||
    reading !== deep.clean ||
    mask !== page?.mask
  ) {
    stroke.consume(t);
  }
}
