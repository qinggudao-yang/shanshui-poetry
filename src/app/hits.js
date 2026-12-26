import { hits } from './session.js';
import { abs } from '../shared/math.js';

/** @param {number} x @param {number} y @param {number} w @param {number} h @param {string} kind @param {WorldNode|null} a @param {Pin|NavRect|null} p @param {Action} cb */
export function hotspot(x, y, w, h, kind, a, p, cb) {
  hits.push({ x, y, w, h, kind, a, p, cb });
}
/** @param {number} x @param {number} y */
export function hitAt(x, y) {
  for (let i = hits.length - 1; i >= 0; i--) {
    let a = hits[i];
    if (abs(x - a.x) < a.w / 2 && abs(y - a.y) < a.h / 2) return a;
  }
  return null;
}
