import { fontLibrary } from '../edition/font.js';
// These values are corrections to the nominal type square. Map glyphs keep
// their original atlas metrics. Do not stack font.scale or inkMeasure().shift.
// body H/V, title, byline, x, y, tracking H/V, leading H/V, stroke light/dark.
// prettier-ignore
/** @type {Record<string,number[]>} */
const pressFaceShape={
  qiji:    [1.148,1.155,1.160,1.156,-.111,-.016, .004, .002,1.005,1.000,.0020,.0000],
  kxi:     [1.045,1.048,1.055,1.050, .003, .002, .002, .000,1.005,1.005,.0000,.0000],
  huotype: [ .973, .976, .986, .972,-.002,-.008, .008, .006,1.020,1.012,.0000,.0000],
  chankai: [1.056,1.060,1.074,1.060,-.002, .028,-.003,-.002,1.000,1.000,.0030,.0000],
  fang:    [ .993, .997,1.004, .998,-.002,-.002, .000, .000,1.000,1.000,.0015,.0000],
  kai:     [ .974, .982, .997, .989,-.002,-.021, .000, .000,1.000,1.005,.0000,.0000],
  brush:   [1.021,1.017,1.050,1.024,-.001,-.023, .002, .007,1.015,1.013,.0000,.0000],
  script:  [1.091,1.083,1.123,1.108,-.001, .017,-.007,-.006,1.010,1.017,.0000,.0000],
  mao:     [1.029,1.007,1.065,1.040,-.009,-.048,-.017, .025,1.036, .990,.0035,.0010],
  zhen:    [ .933, .950, .960, .941,-.005,-.021, .013, .016,1.026,1.035,.0000,.0000],
  hand:    [1.013,1.041,1.047,1.029, .001,-.076, .012,-.005,1.009,1.020,.0030,.0000],
  wei:     [1.052,1.039,1.069,1.055,-.002,-.014,-.005,-.004,1.002,1.004,.0000,.0000],
  noto:    [ .946, .955, .967, .958,-.002, .006, .007, .008,1.016,1.017,.0000,.0000],
  heavy:   [ .897, .909, .939, .906,-.002, .006, .025, .024,1.040,1.043,.0000,.0000],
  song:    [ .964, .975, .986, .969,-.002, .005, .002, .003,1.002,1.008,.0000,.0000]
};
import routes from '../../data/font-routes.json' with { type: 'json' };

const missing = new Map(Object.entries(routes).map(([key, [chars]]) => [key, new Set(chars)]));
/** @param {string} key @param {string} text */
function covers(key, text) {
  const absent = missing.get(key);
  if (absent) for (const ch of text) if (absent.has(ch)) return false;
  return true;
}
/** @param {string} key @param {string} text */
export function runFace(key, text) {
  if (covers(key, text)) return key;
  return routes[key].slice(1).find((candidate) => covers(candidate, text)) ?? 'song';
}
const pressSubstitute = Object.fromEntries(
  [...missing].map(([key, chars]) => [key, new Map([...chars].map((ch) => [ch, runFace(key, ch)]))]),
);

// A single baseline per face preserves 一, 了, 心 and other asymmetric glyphs.
// Cache the 15 × 2 × 2 × 3 possible descriptors, never character-sized bitmaps.
/** @type {Map<string, Optics>} */
const typeOpticsCache = new Map();
/** @param {string} fontKey @param {boolean} vertical @param {boolean} isLight */
function typeOptics(fontKey, vertical, isLight, role = 0) {
  const key = fontKey + ((vertical ? 6 : 0) + (isLight ? 3 : 0) + role);
  let spec = typeOpticsCache.get(key);
  if (spec) return spec;
  const f = pressFaceShape[fontKey] || pressFaceShape.song;
  // Inverse contrast increases the apparent weight of dense faces.
  // Keep advance fixed across themes. Scale the ink only, not the line.
  const reverse = isLight
    ? 1
    : fontKey === 'heavy' || fontKey === 'zhen'
      ? 0.988
      : fontKey === 'noto' || fontKey === 'huotype' || fontKey === 'brush'
        ? 0.993
        : 1;
  const size = f[role === 1 ? 2 : role === 2 ? 3 : vertical ? 1 : 0] * reverse;
  spec = {
    size,
    fontKey,
    dx: f[4],
    dy: f[5],
    track: f[vertical ? 7 : 6],
    leading: f[vertical ? 9 : 8],
    weight: role === 2 ? f[isLight ? 10 : 11] : 0,
    vertical,
    isLight,
    role,
    back: pressSubstitute[fontKey],
  };
  typeOpticsCache.set(key, spec);
  return spec;
}
/** @param {DrawContext} g @param {string} ch @param {number} x @param {number} y @param {number} em @param {Optics} opt @param {MovingInk|null} moving */
function printInk(g, ch, x, y, em, opt, moving) {
  const fallbackKey = opt.back?.get(ch);
  if (fallbackKey) {
    // A whole fallback run on the primary face's baseline can ride too high
    // or too low. Set the actual face so its native metrics govern this cell.
    opt = typeOptics(fallbackKey, opt.vertical, opt.isLight, opt.role);
    const f = fontLibrary[fallbackKey];
    g.save();
    g.font = f.weight + ' ' + em * opt.size + 'px ' + f.family;
  }
  x += em * opt.dx;
  y += em * opt.dy;
  if (moving?.(g, ch, x, y, em, opt)) {
    if (fallbackKey) g.restore();
    return;
  }
  if (opt.weight > 0) {
    g.lineJoin = 'round';
    g.lineWidth = em * opt.weight;
    g.strokeStyle = g.fillStyle;
    g.strokeText(ch, x, y);
  }
  g.fillText(ch, x, y);
  if (fallbackKey) g.restore();
}

export { typeOptics, printInk };
