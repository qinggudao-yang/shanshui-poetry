/** @param {number} width @param {number} height */
export const isNarrowViewport = (width, height) => width < 785 || height > width * 1.04;
/** @param {number} tier @param {number} length */
export const detailOnset = (tier, length) => tier === 2 ? 98 : Math.max(78, 78 / (length * 0.54));
/** @param {number} fs @param {number} detail @param {number} tier */
export const detailScale = (fs, detail, tier) => fs * (1 - detail * (tier === 2 ? 0.49 : 0.42));

// Inverse of the oblique basis (3, 2), (-2, 3). Reuse the caller's scratch
// point when walking thousands of spans.
/** @param {number} u @param {number} v @param {{i:number,j:number}} out */
export function latticeToTile(u, v, out) {
  out.i = Math.round((3 * u + 2 * v) / 13);
  out.j = Math.round((3 * v - 2 * u) / 13);
  return out;
}
