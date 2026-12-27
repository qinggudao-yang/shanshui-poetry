import { exp, mix } from '../shared/math.js';
import { motion, plane, stage, preferences } from './session.js';

/** @param {number} x @param {number} y */
function projectPoint(x, y, out = { px: 0, py: 0 }) {
  return stage.project(x, y, out);
}
/** @param {number} x @param {number} y @param {XY} [target] */
function closestPoint(x, y, target) {
  return plane.closest(x, y, motion.cam.x, motion.cam.y, target);
}
/** @param {number} x @param {number} y @param {number} X @param {number} Y */
function closestPointTo(x, y, X, Y) {
  return plane.closest(x, y, X, Y);
}

function easeTo(d = 12) {
  return 1 - exp(-motion.delta * d);
}
/** @param {number} a @param {number} b */
const blend = (a, b, s = 12) => (preferences.paused ? b : mix(a, b, easeTo(s)));

export { blend, easeTo, closestPoint, closestPointTo, projectPoint };
