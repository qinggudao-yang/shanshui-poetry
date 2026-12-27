import { clamp, min } from '../shared/math.js';
import { runFace, typeOptics } from './optics.js';
import { readingText, lyricMeasure, scanBook, markWidth } from './paragraph.js';
// A title, its attribution and the poem share an optical axis in horizontal
// setting. In vertical setting the title starts above the text and the
// attribution hangs one or two characters lower. They never set the line width.
/** @param {PoemNode} poem @param {boolean} v @param {number} em @param {string} id */
function bookHead(poem, v, em, id) {
  const title = poem.n,
    author = poem.p.n,
    era = poem.p.era || '';
  const dot = title.indexOf('·');
  let main = title,
    sub = '';
  if (title.length >= 11 && dot > 0) {
    main = title.slice(0, dot);
    sub = title.slice(dot + 1);
  } else if (v && title.length > 12) {
    const cut = Math.ceil(title.length / 2);
    main = title.slice(0, cut);
    sub = title.slice(cut);
  }
  /** @param {string} t */
  const units = (t) => t.length - (t.split('·').length - 1) * 0.42;
  const heading = clamp(em * (v ? 1.215 : 1.2), 30, 48);
  const size = min(
    heading,
    (v && main.length >= 9 && poem.k.length <= 4
      ? clamp(poem.k[0].n.length * em * 1.51, 335, 450)
      : v
        ? 443
        : 707) /
      (units(main) * 1.054),
  );
  const secondary = sub ? min(size * (dot > 0 ? 0.81 : 1), 407 / (sub.length * 1.04)) : 0;
  const by = clamp(em * 0.705, 19.5, 26),
    eraSize = by * 0.87;
  const titlePitch = size * 1.047,
    subPitch = secondary * 1.046,
    byPitch = by * 1.07;
  const pen = byPitch * author.length,
    period = era.length * eraSize * 1.05;
  const byWidth = pen + (era ? period + by * 0.75 : 0);
  const add = sub ? secondary * 1.22 : 0;
  const subFont = runFace(id, sub);
  const span = v ? size + add + em * 0.53 + by + em * 1.09 : size + em * 0.47 + by + em * 0.89;
  const depth = Math.max(titlePitch * units(main), subPitch * units(sub) + em * 0.85, byWidth + em * 1.48);
  /** @param {number} x @param {number} y @param {number} h */
  function place(x, y, h) {
    /** @type {HeadSlot[]} */
    const heads = [];
    const tx = v ? x + span - size / 2 : x,
      ty = v ? y - 0.21 * em : y - span + size / 2;
    heads.push({
      role: 1,
      a: poem,
      text: main,
      face: runFace(id, main),
      x: tx,
      y: v ? ty + (titlePitch * units(main)) / 2 : ty,
      size,
      pitch: titlePitch,
    });
    if (sub) {
      if (v) {
        heads.push({
          role: 1,
          sub: true,
          face: subFont,
          a: poem,
          text: sub,
          x: tx - size * 0.51 - secondary * 0.71,
          y: ty + (dot < 0 ? 0 : em * 0.88) + (subPitch * units(sub)) / 2,
          size: secondary,
          pitch: subPitch,
        });
      } else {
        const joint = 0.58 * size;
        heads[0].x -= (subPitch * units(sub) + joint) * 0.5;
        heads.push({
          role: 1,
          sub: true,
          face: subFont,
          a: poem,
          text: sub,
          x: tx + (titlePitch * main.length + joint) * 0.5,
          y: ty + (size - secondary) * 0.21,
          size: secondary,
          pitch: subPitch,
          join: joint,
        });
      }
    }
    const cx = v ? x + em * 1.17 + by * 0.5 : x,
      cy = v ? y + clamp(h * 0.15, 0.86 * em, 1.24 * em) + byWidth / 2 : y - 0.89 * em - by * 0.5;
    const ax = (byWidth - pen) * 0.5,
      ex = (byWidth - period) * 0.5;
    heads.push({
      role: 2,
      a: poem.p,
      text: author,
      x: cx + (v ? 0 : ax),
      y: cy + (v ? ax : 0),
      size: by,
      pitch: byPitch,
    });
    if (era)
      heads.push({
        role: 2,
        era: true,
        a: poem.p,
        text: era,
        x: cx - (v ? 0 : ex),
        y: cy - (v ? ex : 0),
        size: eraSize,
        pitch: eraSize * 1.05,
      });
    return heads;
  }
  return { span, depth, place };
}
/** @param {PoemNode} poem @param {Preferences} config @param {boolean} light */
export function composeReading(
  poem,
  { pageVertical: v, verseScale: percent, verseFont: key, headingFont, settingLines: mode },
  light,
) {
  const book = readingText(poem),
    { count, paired, song } = book;
  const tp = percent / 100;
  const opt = typeOptics(key, v, light, 0);
  const space = (v ? 1.081 : 1.036) + opt.track;
  const leading =
    (v ? (paired ? 1.78 : 1.64) : paired ? (count >= 90 ? 1.67 : 1.76) : count > 134 ? 1.58 : 1.63) *
    opt.leading;
  const goal = (count <= 30 ? 36.5 : count <= 60 ? 34 : count <= 86 ? 32 : count <= 135 ? 30.5 : 29) * tp;
  const floor = Math.min(goal, 27.25 * tp);
  const axis = v ? 474 : 750;
  const maxEm = axis / (space * floor);
  let wanted = v
    ? count < 45
      ? 11.7
      : count <= 82
        ? 13.35
        : 13.85
    : count < 45
      ? 15.9
      : count <= 65
        ? 17.75
        : count < 118
          ? 19.9
          : 22.15;
  if (paired) wanted = !v && book.longPairs ? 22.48 : v && poem.k.length <= 8 ? 11 : 16.2;
  if (!v && song && mode === 'auto') wanted = count <= 42 ? 20 : count <= 80 ? 21 : 22;
  if (v && !paired && !song && count > 90) wanted = 15.34;
  if (mode === 'text') wanted = v ? 15.6 : 22.95;
  const cap =
    !v && song && mode !== 'clause' ? lyricMeasure(book.sections, wanted, maxEm) : Math.min(wanted, maxEm);
  const lines = scanBook(book, v, cap, mode);
  let span = 0,
    maxRun = 0;
  for (const [i, r] of lines.entries()) {
    if (i) span += leading + (r.stanza ? (v ? 0.56 : 0.48) : 0);
    r.cross = span;
    maxRun = Math.max(maxRun, r.run);
  }
  const bodySpan = span + 1.26;
  const isLongPanoramic = !song && (count >= 140 || poem.k.length >= 20);
  /** @param {number} em */
  const available = (em) =>
    v
      ? Math.min(isLongPanoramic ? 960 : 712, (isLongPanoramic ? 1100 : 848) - bookHead(poem, v, em, headingFont).span)
      : 495 - bookHead(poem, v, em, headingFont).span;
  let size = Math.min(goal, axis / (maxRun * space));
  // Prefer keeping the whole work on one leaf when the resulting size is
  // readable. Once the floor is reached, give the reader a continuous scroll.
  if (bodySpan * size > available(size)) {
    let lo = Math.min(size, floor),
      hi = size;
    for (let i = 0; i < 7; i++) {
      const mid = (lo + hi) / 2;
      if (bodySpan * mid <= available(mid)) lo = mid;
      else hi = mid;
    }
    size = lo;
  }
  size = Math.floor(size * 4) / 4;
  const header = bookHead(poem, v, size, headingFont),
    pitch = size * space,
    step = size * leading;
  const along = maxRun * pitch,
    extent = size * bodySpan,
    capacity = available(size);
  const across = extent <= capacity + 5 ? extent : capacity,
    limit = Math.max(0, extent - across);
  const w = v ? across : along,
    h = v ? along : across;
  const midX = isLongPanoramic || limit > 0 ? 0 : clamp(67 + (w - 500) * 0.088, 37, 86);
  let x, y, heads;
  if (v) {
    x = midX - (w + header.span) * 0.5;
    y = -16 - h * 0.5 - Math.max(0, header.depth - h) * 0.28;
    y = clamp(y, -271, 210 - Math.max(h, header.depth));
    heads = header.place(x + w, y, h);
  } else {
    const centerY = Math.min(0, 207 - (h + header.span) / 2);
    x = midX - w * 0.5;
    y = centerY + (header.span - h) * 0.5;
    heads = header.place(midX, y, h);
  }
  const cells = [],
    runs = [];
  for (const [row, r] of lines.entries()) {
    const tracking = r.tracking || 0;
    let t = r.indent;
    for (const p of r.pieces) {
      const len = p.text.length,
        at = (t + len / 2 + ((len - 1) * tracking) / 2) * pitch;
      const c = {
        ...p,
        face: runFace(key, poem.k[p.i].n),
        row,
        len,
        pitch: pitch * (1 + tracking),
        x: v ? x + w - size * 0.63 - r.cross * size : x + at,
        y: v ? y + at : y + size * 0.63 + r.cross * size,
      };
      if (!cells[p.i]) cells[p.i] = c;
      runs.push(c);
      t += len * (1 + tracking) + markWidth(p.end, v) + r.adjust + (p.after || 0);
    }
  }
  return {
    vertical: v,
    mini: false,
    lines,
    size,
    pitch,
    colW: step,
    step,
    left: x,
    right: x + w,
    top: y,
    bottom: y + h,
    width: w,
    center: x + w / 2,
    limit,
    cells,
    runs,
    heads,
    bodyKey: key,
  };
}
