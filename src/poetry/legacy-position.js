const { abs, max } = Math;

// Restore an older saved leaf once. New reading positions never use page numbers.
/** @param {PoemNode} poem @param {boolean} narrow */
function computeFolds(poem, narrow, horizontal = false, scale = 100) {
  const cap = horizontal
    ? scale > 120
      ? 5
      : scale > 105
        ? 6
        : 8
    : narrow
      ? scale > 120
        ? 9
        : scale > 105
          ? 12
          : 14
      : scale > 120
        ? 18
        : scale > 105
          ? 24
          : 30;
  let plan = paginate(poem, cap);
  if (
    !horizontal &&
    !narrow &&
    plan.folds.some(([start, end]) => {
      const rows = rowsFor(poem, start, end, false);
      return rows.length > 1 && rowLengths(poem.k, rows).reduce((a, b) => a + b) > 15;
    })
  )
    plan = paginate(poem, scale > 105 ? 10 : 12);
  return plan;
}

/** @param {PoemNode} poem @param {number} cap */
function paginate(poem, cap) {
  const total = poem.k.length,
    sp = poem.split;
  const folds = [];
  if (total <= cap) folds.push([0, total]);
  else if (sp > 0 && sp <= cap && total - sp <= cap) {
    folds.push([0, sp], [sp, total]);
  } else {
    // Penalise a short last leaf as much as a short first one. Boundaries
    // are sentence ends, never a character count in the middle of a couplet.
    const stops = [0, ...poem.units.map((u) => u.end + 1)];
    const goal = total / Math.ceil(total / cap);
    const cost = [0],
      prev = [];
    for (let i = 1; i < stops.length; i++) {
      cost[i] = Infinity;
      for (let j = i - 1; j >= 0; j--) {
        const n = stops[i] - stops[j];
        if (n > cap && j !== i - 1) break;
        const candidate =
          cost[j] +
          (n - goal) ** 2 +
          goal ** 2 * 0.42 +
          (stops[j] < sp && sp < stops[i] ? goal ** 2 * 0.55 : 0);
        if (candidate < cost[i]) {
          cost[i] = candidate;
          prev[i] = j;
        }
      }
    }
    for (let i = stops.length - 1; i > 0; i = prev[i]) folds.unshift([stops[prev[i]], stops[i]]);
  }
  return { folds };
}

/** @param {LineNode[]} k @param {number[][]} rows */
function rowLengths(k, rows) {
  return rows.map(([from, to]) => max(...k.slice(from, to).map((a) => a.n.length)));
}

/** @param {PoemNode} poem @param {number} start @param {number} end @param {boolean} narrow */
function rowsFor(poem, start, end, narrow) {
  const n = end - start,
    split = poem.split;
  if (
    n <= (narrow ? 6 : 12) &&
    !(
      split > start + 1 &&
      split < end - 1 &&
      n >= 8 &&
      rowLengths(poem.k, [
        [start, split],
        [split, end],
      ]).reduce((a, b) => a + b) <= 14
    )
  )
    return [[start, end]];
  // Prefer the stanza break, then a complete sentence near the midpoint.
  // A very lopsided split can force both rows to be set in tiny type.
  let cut = start,
    best = Infinity;
  for (let i = start + 1; i < end; i++) {
    const long = max(i - start, end - i);
    const score =
      abs(end + start - 2 * i) +
      (poem.k[i].unit === poem.k[i - 1].unit ? 7 : 0) +
      12 * max(0, long - (narrow ? 8 : 16)) -
      (i === split ? 15 : 0);
    if (score <= best) {
      cut = i;
      best = score;
    }
  }
  return [
    [start, cut],
    [cut, end],
  ];
}

/** @param {PoemNode} poem @param {number} leaf @param {number} selected @param {boolean} narrow @param {boolean} vertical @param {number} scale */
export function legacyLine(poem, leaf, selected, narrow, vertical, scale) {
  if (!Number.isInteger(leaf) || leaf < 1) return Math.max(0, selected);
  const range = computeFolds(poem, narrow, !vertical, scale).folds[leaf];
  if (!range) return Math.max(0, selected);
  return selected >= range[0] && selected < range[1] ? selected : range[0];
}
