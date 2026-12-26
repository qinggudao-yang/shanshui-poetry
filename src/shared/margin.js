const { min, max } = Math;
/** @param {number} t */
function ease(t) {
  t = max(0, min(1, t));
  return t * t * (3 - 2 * t);
}

// A word is faded as one unit. Include its half-extents, so the last glyph
// cannot hang over the edge of the reserve when its centre is outside.
/** @param {ReadingBox} field @param {number} x @param {number} y */
export function marginWeight(field, x, y, hw = 0, hh = 0) {
  const { width, height, reserve, plate } = field;
  const dx = min(x, width - x) / width,
    dy = min(y, height - y) / height;
  const edge = 1 - ease(min(dx / 0.24, dy / 0.269));
  if (!edge) return 0;
  /** @param {number[]} r */
  const gap = (r) => max(r[0] - x - hw, x - hw - r[2], r[1] - y - hh, y - hh - r[3]);
  return edge * ease(min(gap(reserve), gap(plate)) / field.margin);
}
