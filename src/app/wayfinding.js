import { motion, pointerState, preferences, live } from './session.js';
import { ease, hypot } from '../shared/math.js';

// The visual guide never owns the camera, changes the hit target, or opens
// a page. A new gesture interrupts it without waiting for an animation.
/** @type {(XY & {a:WorldNode,born:number,last:number,returning:boolean})|null} */
let guide;
/** @param {WorldNode|null} a */
export function tracePlace(a, returning = false) {
  if (preferences.paused || !a || pointerState.hideNames || pointerState.inkMode) {
    guide = null;
    return;
  }
  const x = pointerState.mx,
    y = pointerState.my;
  if (
    !returning &&
    guide &&
    !guide.returning &&
    motion.now - guide.last < 180 &&
    hypot(x - guide.x, y - guide.y) < 11 &&
    guide.a === a
  ) {
    guide.last = motion.now;
  } else {
    guide = { a, x, y, returning, born: motion.now, last: motion.now };
  }
}

/** @param {boolean} blocked @param {typeof import("../edition/flow.js").echoLine} stroke */
export function showPlace(blocked, stroke) {
  if (!guide) return;
  const { a, x, y, born, last, returning } = guide;
  const age = motion.now - last;
  const reach = returning ? 835 : 531;
  if (
    blocked ||
    preferences.paused ||
    pointerState.hover ||
    age >= reach ||
    hypot(pointerState.mx - x, pointerState.my - y) > 22
  ) {
    guide = null;
    return;
  }
  if (!live.includes(a) || a.alpha < 0.1) return;
  const elapsed = motion.now - born - (returning ? 56 : 0);
  if (elapsed < 0) return;
  const opacity = (1 - ease((age / reach - 0.43) / 0.57)) * (returning ? 0.99 : 0.84);
  // In the distance, hand the emphasis to the author. As individual words
  // pass reading size, release the name. Never expose a hidden level.
  const author = a.l === 0 ? a.p.p : a.p;
  const own = author && author.alpha > 0.13 && live.includes(author) ? ease((a.fs - 4) / 9) : 1;
  const guideDrawn = own < 1 && !!author && stroke(author, elapsed, opacity * (1 - own), false);
  return (own > 0 && stroke(a, elapsed, opacity * own, false)) || guideDrawn;
}
