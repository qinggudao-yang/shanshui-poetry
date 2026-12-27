const PI = Math.PI,
  TAU = 2 * PI,
  { sin, cos, sqrt, hypot, exp, max, min, abs, atan2, pow } = Math;
const clamp = /** @param {number} x @param {number} a @param {number} b */ (x, a, b) => max(a, min(b, x)),
  mix = /** @param {number} a @param {number} b @param {number} t */ (a, b, t) => a + (b - a) * t,
  ease = /** @param {number} t */ (t) => ((t = clamp(t, 0, 1)), t * t * (3 - 2 * t));
/** @param {number} seed */
function rng(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

export { PI, TAU, abs, atan2, clamp, cos, ease, exp, hypot, max, min, mix, pow, rng, sin, sqrt };
