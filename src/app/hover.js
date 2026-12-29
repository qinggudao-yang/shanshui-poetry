import { hi, journalState, motion, pointerState } from './session.js';
import { N, coupletPeer, near } from '../edition/library.js';

/** @param {WorldNode} a */
function personal(a) {
  return journalState.myLines.filter((e) => e.includes(a.id)).map(([i, j]) => N[i === a.id ? j : i]);
}
/** @param {WorldNode|null} a */
export function setHover(a) {
  if (a === pointerState.hover) return;
  pointerState.hover = a;
  pointerState.hold = motion.now;
  hi.clear();
  if (a) {
    for (const related of near(a)) hi.add(related);
    for (const linked of personal(a)) hi.add(linked);
    const peer = !pointerState.hideNames && coupletPeer(a);
    if (peer && a.l === 0) {
      const { begin, end } = a.p.units[a.unit];
      for (let i = begin; i <= end; i++) hi.add(a.p.k[i]);
    }
    if (!a.l && !pointerState.hideNames) {
      hi.add(a.p.p);
      for (const n of a.p.k) hi.add(n);
    }
    if (a.l > 0) for (let b of a.k) if (b.l) for (let n of b.k) hi.add(n);
  }
}
