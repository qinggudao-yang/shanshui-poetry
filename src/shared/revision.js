// Each consumer owns one snapshot. Compare the original scalars, without
// rounding camera coordinates, hashing or constructing a key on every frame.
export function createRevision() {
  /** @type {unknown[]} */
  const previous = [];
  let revision = 0;
  /** @type {(...values: unknown[]) => number} */
  const sample = function () {
    let changed = previous.length !== arguments.length;
    for (let i = 0; i < arguments.length; i++) {
      if (previous[i] !== arguments[i]) {
        previous[i] = arguments[i];
        changed = true;
      }
    }
    if (changed) {
      previous.length = arguments.length;
      revision++;
    }
    return revision;
  };
  return sample;
}
