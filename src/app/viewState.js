import { invalidateViewport } from './invalidation.js';
import { easeTo, blend, projectPoint, closestPoint, closestPointTo } from './projection.js';
import { deep } from './depth-state.js';
import { stage, loop, display, front, motion, viewState } from './session.js';
import { trail } from './trail-state.js';
import { canvasContext } from '../art/drawing.js';
import { lookup } from '../edition/library.js';

let onResize = () => {}, scheduleSave = () => {};
/** @param {ViewHandlers} handlers */
export function bindViewport(handlers) {
  ({ onResize, scheduleSave } = handlers);
}

/** @param {string} s */
const byName = (s) => lookup.get(s);
/** @param {CameraState} v */
function constrain(v) {
  stage.constrain(v);
}
function size() {
  trail.frozen = false;
  invalidateViewport();
  deep.stamp = '';
  stage.resize(innerWidth, innerHeight, devicePixelRatio, innerWidth < 740 ? 86 : 103, 3);
  loop.wake();
  const width = Math.ceil(viewState.W * viewState.DPR);
  const height = Math.ceil(viewState.H * viewState.DPR);
  for (const cv of [front, display.scene]) {
    if (cv.width !== width) cv.width = width;
    if (cv.height !== height) cv.height = height;
  }
  canvasContext.ctx.setTransform(viewState.DPR, 0, 0, viewState.DPR, 0, 0);
  onResize();
  motion.moveUntil = performance.now() + 500;
}
/** @param {number} x @param {number} y @param {number} f */
function zoomAt(x, y, f) {
  stage.zoom(x, y, f);
  motion.moveUntil = motion.now + 105;
  scheduleSave();
}
const projectPosition = projectPoint;

export {
  blend,
  byName,
  closestPoint,
  closestPointTo,
  constrain,
  easeTo,
  projectPoint,
  projectPosition,
  size,
  zoomAt,
};
