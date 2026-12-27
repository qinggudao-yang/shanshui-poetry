import { preferences, motion, viewState } from '../app/session.js';
import { ease } from '../shared/math.js';
import { canvasContext } from '../art/drawing.js';

export function firstVoyage() {
  return location.hash === '#winter';
}

// The ember can be followed, or left, at any point. All coordinates stay on the reading map.
const letter = { run: /** @type {Journey|null} */ (null), landing: /** @type {(XY & {a:WorldNode,born:number})|null} */ (null), waiting: firstVoyage(), lamp: null, target: /** @type {(XY & {at:number})|null} */ (null) };
function flamePower() {
  if (!letter.landing || preferences.paused) return 1;
  return ease((motion.now - letter.landing.born - 1180) / 244);
}
/** @param {number} x @param {number} y */
function harbour(x, y) {
  const m = canvasContext.ctx.getTransform();
  letter.target = {
    at: motion.now,
    x: (m.a * x + m.c * y + m.e) / viewState.DPR,
    y: (m.b * x + m.d * y + m.f) / viewState.DPR,
  };
}

export { letter, flamePower, harbour };
