import { createRevision } from '../shared/revision.js';
import { display } from './session.js';

// A zero stamp means that no settled frame has been sampled since motion.
// Only layout and atlas coverage affect the world buffer and terrain.
/** @param {number} stamp */
function resetFrame(stamp) {
  display.cacheStamp = stamp;
  display.lastInk = -1;
  display.idleFrames = 0;
}

export function invalidateInk() {
  display.inkVersion++;
  resetFrame(0);
}

// Pan changes positions, not the cached type metrics. Observing a new scale
// invalidates metrics without restarting the settling timer.
const styleRevision = createRevision();
let lastStyle = 0;
/** @param {number} base @param {number} scale @param {number} dpr @param {number} tone @param {number[]} weights */
export function observeStyle(base, scale, dpr, tone, weights) {
  const current = styleRevision(base, scale, dpr, tone, weights[0], weights[1], weights[2], weights[3]);
  if (lastStyle !== current) {
    display.styleEpoch++;
    lastStyle = current;
  }
}

export function invalidateStyle() {
  display.styleEpoch++;
  invalidateInk();
}

export function invalidateLayout() {
  display.layoutRevision++;
  display.worldVersion++;
  invalidateStyle();
}

export function invalidateCoverage() {
  display.coverageRevision++;
  display.worldVersion++;
  invalidateStyle();
}

export function invalidateFont() {
  display.fontRevision++;
  invalidateInk();
}

export function invalidateTheme() {
  display.themeVersion++;
  invalidateInk();
}

export function invalidateViewport() {
  display.viewportVersion++;
  invalidateInk();
}

// Keep the two settling frames shared by the GPU and software paths.
/** @param {number} stamp */
export function settleFrame(stamp) {
  if (display.cacheStamp !== stamp) {
    resetFrame(stamp);
    return false;
  }
  display.idleFrames++;
  return true;
}
