import { readingCue } from './cadence.js';
import { T, rgba } from '../art/paint.js';
import { canvasContext } from '../art/drawing.js';
import { fontLibrary } from './font.js';
import { SONG, cnNum, txt } from './typography.js';
import { abs, clamp, ease, max, min } from '../shared/math.js';

// Keep the same reading in the same position when the pointer moves from a
// title to one of the lines in its first couplet. Reserve both ends of the
// couplet in the field so the preview need not hide the second half.
/** @param {WorldNode} a @param {View} view @param {WorldNode[]} live @param {ArtHit[]} prints @param {FontFaceSpec} face @param {number} born */
export function margin(a, view, live, prints, face, born) {
  const { W, H } = view;
  const unit = readingCue(a);
  const named = a.l === 2;
  const poem = a.l === 0 ? a.p : a;
  const vertical = a.vertical && W >= 800 && H >= 520;
  const caption = named ? a.era + '　·　' + cnNum(a.k.length) + '篇' : poem.p?.n + '　·　' + poem.n;
  const lines = [];
  /** @type {WorldNode[]} */
  const keep = [poem];
  if (named) lines.push(a.n);
  else if (unit)
    for (let i = unit.begin; i <= unit.end; i++) {
      const b = poem.k[i];
      lines.push(b.n);
      if (b.alpha > 0.08 && live.includes(b)) keep.push(b);
    }
  const quote = unit ? unit.q : a.n;
  const character = named ? SONG : face.family;
  const largest = max(...lines.map((t) => [...t].length));
  const small = min(13.6, (vertical ? 258 : min(W - 56, 388)) / caption.length);
  const scale = min(
    named ? 21 : 20,
    max(17, W / 90),
    vertical ? min(0.44 * H, 273) / largest : min(W - 58, 517) / quote.length,
  );
  const width = vertical
    ? lines.length * scale * 1.43 + small * 1.9 + 12
    : max(caption.length * small, quote.length * scale) + 24;
  const height = vertical ? max(largest * scale * 1.12, caption.length * small) + 24 : 40 + scale;
  const gap = 15;
  let x = W * 0.5,
    y = H * 0.5,
    score = Infinity;
  for (const side of [-1, 1, 2, -2]) {
    const across = abs(side) === 2,
      sign = Math.sign(side);
    let edge = across ? a.px : a.py;
    for (const b of keep) {
      if (abs(b.px - a.px) > 135 || abs(b.py - a.py) > 110) continue;
      const bound = across ? b.px + sign * b.sw * 0.58 : b.py + sign * b.sh * 0.59;
      if (sign * (bound - edge) > 0) edge = bound;
    }
    const anchor = edge + sign * (gap + (across ? width : height) * 0.5);
    for (const bias of [0, -1, 1]) {
      const u = clamp(across ? anchor : a.px + width * 0.33 * bias, width / 2 + 7, W - width / 2 - 7);
      const v = clamp(across ? a.py + height * 0.37 * bias : anchor, height / 2 + 32, H - height / 2 - 32);
      let cost = abs(bias) * 2.5 + (across === vertical ? 0 : 5);
      if (abs(u - a.px) < width * 0.5 + a.sw * 0.5 && abs(v - a.py) < height * 0.5 + a.sh * 0.5 + 7)
        cost += 1000;
      for (const b of live) {
        if (
          b.alpha < 0.21 ||
          abs(b.py - v) > height * 0.62 + b.sh * 0.5 ||
          abs(b.px - u) > width * 0.54 + b.sw * 0.5
        )
          continue;
        cost += (b.l === 2 ? 120 : b.l === 1 ? 3.4 : 0.38) * b.alpha;
        if (b === poem || (b.l === 0 && b.p === poem && poem.units[b.unit] === unit)) cost += 22;
      }
      for (const h of prints) {
        if (abs(h.x - u) < width * 0.49 + h.s * 0.32 && abs(h.y - v) < height * 0.5 + h.s * 0.2) cost += 22;
      }
      if (cost < score) {
        score = cost;
        x = u;
        y = v;
      }
    }
  }
  return {
    a,
    poem,
    unit,
    caption,
    quote,
    lines,
    small,
    scale,
    character,
    face,
    width,
    height,
    vertical,
    x,
    y,
    W,
    H,
    born,
    end: 0,
    direction: a.vertical,
    baseX: a.px,
    baseY: a.py,
  };
}

const wait = 132;
/** @param {ReturnType<typeof margin>} v @param {WorldNode} a */
function matches(v, a) {
  if (!a) return false;
  if (v.a === a) return true;
  if (v.poem !== (a.l === 0 ? a.p : a) || readingCue(a) !== v.unit) return false;
  if (abs(a.px - v.baseX) > 135 || abs(a.py - v.baseY) > 110) return false;
  return abs(a.px - v.x) > v.width * 0.5 + a.sw * 0.49 || abs(a.py - v.y) > v.height * 0.5 + a.sh * 0.49;
}

/** @param {string} text @param {number} x @param {number} y @param {number} step @param {number} size @param {string} color @param {string} font @param {number} weight */
function column(text, x, y, step, size, color, font, weight) {
  const list = [...text],
    start = y - 0.5 * (list.length - 1) * step;
  for (let j = 0; j < list.length; j++)
    txt(list[j], x, start + j * step, size, 1, font, weight, 'center', color);
}

/** @param {ReturnType<typeof margin>} v @param {number} transition @param {number} opacity @param {Spot} spot */
function print(v, transition, opacity, spot) {
  const { width, height, scale, small, face, character, vertical } = v;
  const g = canvasContext.ctx;
  g.save();
  g.globalAlpha = opacity;
  g.translate(v.x + (vertical ? 3 * (1 - transition) : 0), v.y + (vertical ? 0 : 4 * (1 - transition)));
  spot(0, 0, width * 0.814 + 4, height * 0.856 + 5, 0.99);
  spot(0, 0, width * 0.71, height * 0.73, 0.985);
  const ink = rgba(T.etchRgb, 0.82);
  const size = scale * (v.a.l === 2 ? 1 : face.scale);
  const weight = v.a.l === 2 ? 500 : face.weight;
  if (vertical) {
    const gap = scale * 1.43;
    const root = (v.lines.length - 1) * gap * 0.5 - small * 0.96;
    column(v.caption, root + scale * 1.54, 0, small, small * 0.96, ink, SONG, 500);
    for (let j = 0; j < v.lines.length; j++) {
      const text = v.lines[j];
      column(text, root - gap * j, 0, scale * 1.12, size, T.heading, character, weight);
    }
  } else {
    txt(v.caption, 0, -14, small, 0.84, SONG, 500);
    txt(v.quote, 0, 12, size, 1, character, weight, 'center', T.heading);
  }
  g.restore();
}

/** @type {ReturnType<typeof margin>|null} */
let preview;
export function clearReading() {
  preview = null;
}
/** @param {WorldNode|null} a @param {number} held @param {number} now @param {Preferences} prefs @param {View} view @param {WorldNode[]} live @param {ArtHit[]} prints @param {Spot} spot */
export function readingMargin(a, held, now, prefs, view, live, prints, spot) {
  const needed = a && (a.l === 2 ? a.fs < 19 : a.fs < (a.l === 1 ? 21 : 30));
  if (
    preview &&
    (preview.W !== view.W ||
      preview.H !== view.H ||
      preview.a.vertical !== preview.direction ||
      preview.face !== fontLibrary[prefs.verseFont])
  )
    preview = null;
  const same = preview && needed && matches(preview, a);
  if (preview && same && preview.end && now - preview.end < 90) preview.end = 0;
  if (preview && !same) {
    if (prefs.paused) preview = null;
    else if (!preview.end) preview.end = now;
  }
  if (needed && now - held > wait && (!preview || preview.end)) {
    preview = margin(a, view, live, prints, fontLibrary[prefs.verseFont], held);
  }
  if (!preview) return;
  const { end, born } = preview;
  const amount = prefs.paused ? 1 : ease(((end || now) - born - wait) / 125);
  const fade = end ? 1 - ease((now - end) / 94) : 1;
  if (fade <= 0) {
    preview = null;
    return;
  }
  print(preview, amount, amount * fade, spot);
  return true;
}
