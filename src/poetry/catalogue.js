// Keep a work index, not a page number. Reflow never loses the last visited title.
/** @param {boolean} narrow */
export const capacity = (narrow) => (narrow ? 14 : 28);
/** @param {number} index @param {boolean} narrow */
export const shelfStart = (index, narrow) => Math.floor(index / capacity(narrow)) * capacity(narrow);

/** @typedef {XY & {work:PoemNode,lines:string[],size:number,pitch:number,step?:number}} TitleCell */
/** @typedef {{start:number,pages:number,rows:number,cols:number,notes:boolean,step:number,right:number,
 * left:number,center:number,top:number,band:number,gap:number,height:number,cells:TitleCell[]}} Directory */
/** @type {WeakMap<AuthorNode,Map<number,Directory>>} */
const plans = new WeakMap();
/** @param {AuthorNode} author @param {number} index @param {boolean} narrow */
export function contents(author, index, narrow) {
  const capacityHere = capacity(narrow);
  const start = shelfStart(index, narrow);
  let cache = plans.get(author);
  if (!cache) plans.set(author, (cache = new Map()));
  const key = start * 2 + (narrow ? 1 : 0);
  const cached = cache.get(key);
  if (cached) return cached;
  const works = author.k.slice(start, start + capacityHere);
  const count = works.length,
    rows = count > capacityHere / 2 ? 2 : 1;
  const cols = Math.ceil(count / rows);
  const notes = cols <= (narrow ? 3 : 7) && rows === 1;
  const step = Math.min((narrow ? 301 : 603) / cols, notes ? (narrow ? 88 : 106) : narrow ? 55 : 68);
  const width = step * cols;
  const center = narrow ? -43 : Math.min(130, 345 - width / 2);
  const right = center + width / 2;
  const left = right - width;
  const top = narrow ? -252 : -212;
  const height = narrow ? 454 : 376;
  const gap = narrow ? 26 : 24;
  const band = rows === 1 ? height : (height - gap) / 2;
  const maxSize = narrow ? (rows === 1 ? 24 : 21) : notes ? 31 : rows === 1 ? 27 : 23;
  /** @type {TitleCell[]} */
  const cells = works.map((work, j) => {
    const row = Math.floor(j / cols),
      col = j % cols;
    const y = top + row * (band + gap);
    const x = right - (col + 0.5) * step;
    const title = work.n;
    // A long title can take a second vertical line inside its own slot.
    const maxLength = rows === 1 ? 17 : narrow ? 11 : 9;
    const cut = title.indexOf('·');
    const split = title.length > maxLength;
    const send = title.indexOf('送') + 1;
    const at =
      cut >= 2 && cut <= maxLength && title.length - cut - 1 <= maxLength
        ? cut
        : send >= 3 && send <= maxLength && title.length - send <= maxLength
          ? send
          : Math.ceil(title.length / 2);
    const lines = split ? [title.slice(0, at), title.slice(at).replace(/^·/, '')] : [title];
    const depth = Math.max(...lines.map((t, i) => t.length + 0.34 * i));
    const size = Math.min(maxSize, (band - 14) / (depth * 1.12), split ? step * 0.42 : step * 0.74);
    const pitch = Math.min(size * (rows === 1 ? 1.26 : 1.16), (band - 14) / depth);
    return { work, x, y, lines, size, pitch };
  });
  if (!narrow) {
    for (let j = 0; j < cells.length; j += cols) {
      const row = cells.slice(j, j + cols);
      const extra = row.filter((c) => c.lines.length > 1).length;
      const spacing = width / (cols + extra * 0.62);
      let edge = right;
      for (const c of row) {
        const split = c.lines.length > 1;
        c.step = spacing * (split ? 1.62 : 1);
        c.x = edge - c.step / 2;
        edge -= c.step;
        const depth = Math.max(...c.lines.map((line, k) => line.length + 0.35 * k));
        c.size = Math.min(
          rows > 1 ? 21.5 : notes ? 29 : 26,
          (band - 12) / (depth * 1.08),
          c.step * (split ? 0.398 : 0.73),
        );
        c.pitch = Math.min(c.size * (rows > 1 ? 1.106 : 1.174), (band - 12) / depth);
      }
    }
  }
  const plan = {
    start,
    pages: Math.ceil(author.k.length / capacityHere),
    rows,
    cols,
    notes,
    step,
    right,
    left,
    center,
    top,
    band,
    gap,
    height,
    cells,
  };
  cache.set(key, plan);
  return plan;
}

/** @param {PageNode[]} siblings @param {PageNode} current @param {number} direction @param {PageNode|null|undefined} excluded */
export function adjacent(siblings, current, direction, excluded) {
  let i = siblings.indexOf(current);
  for (let j = 1; j < siblings.length; j++) {
    i = (i + direction + siblings.length) % siblings.length;
    if (siblings[i] !== excluded) return siblings[i];
  }
}
