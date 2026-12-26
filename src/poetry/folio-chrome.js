import { turnBoat } from './imprint.js';
import { runFace } from '../press/optics.js';
import { heading } from './unfurl.js';
import { T } from '../art/paint.js';
import { deep, enterNode, neighbor, readSpace, turnPage } from '../app/depth.js';
import { blend } from '../app/projection.js';
import { hotspot } from '../app/hits.js';
import { motion, pointerState, preferences } from '../app/session.js';
import { canvasContext, printDot } from '../art/drawing.js';
import { fontLibrary } from './font.js';
import { SONG, txt } from './typography.js';
import { abs, ease, max, min } from '../shared/math.js';

/** @param {ReadingScene} f @param {number} x @param {number} y @param {number} w @param {number} h @param {string} kind @param {WorldNode} a @param {Action} cb */
function localSite(f, x, y, w, h, kind, a, cb, pose = f.bodyPose) {
  if (f.proofSites) {
    f.proofSites.push({ x, y, w, h, kind, a, cb });
    return false;
  }
  const b = pose,
    point = { x: b.x + x * b.u, y: b.y + y * b.u, w: w * b.u, h: h * b.u, kind, a };
  f.spots.push(point);
  if (f.ready) hotspot(point.x, point.y, point.w, point.h, kind, a, null, cb);
  return (
    !pointerState.mode &&
    abs(pointerState.mx - point.x) < point.w / 2 &&
    abs(pointerState.my - point.y) < point.h / 2
  );
}

/** @param {string} s @param {number} x @param {number} y @param {number} size @param {number} pitch */
function column(s, x, y, size, pitch, alpha = 1, font = SONG, weight = 500, colour = T.ink) {
  [...s].forEach((ch, i) => txt(ch, x, y + pitch * i, size, alpha, font, weight, 'center', colour));
}

/** @param {PoemScene} f @param {boolean} narrow */
function signPoem(f, narrow) {
  const a = f.a,
    t = a.n,
    tx = narrow ? 166 : 482,
    ty = narrow ? -256 : -207;
  const hasDot = t.includes('·');
  let col1 = t,
    col2 = '';
  if (hasDot) {
    const idx = t.indexOf('·');
    col1 = t.slice(0, idx);
    col2 = t.slice(idx + 1).replace(/·/g, ' ');
  } else if (t.length > 7) {
    const cut = Math.ceil(t.length * 0.5);
    col1 = t.slice(0, cut);
    col2 = t.slice(cut);
  }
  const split = col2.length > 0;
  let size1, pitch1, size2 = 0, pitch2 = 0, y2 = 0;
  if (!split) {
    size1 = narrow ? min(35, 255 / max(1, col1.length)) : min(54, 345 / max(1, col1.length));
    pitch1 = size1 * 1.25;
  } else if (hasDot) {
    const eff = max(col1.length, col2.length * 0.82 + 0.75);
    size1 = narrow ? min(29, 240 / eff) : min(40, 316 / eff);
    pitch1 = size1 * 1.24;
    size2 = size1 * 0.82;
    pitch2 = size2 * 1.22;
    y2 = ty + pitch1 * 0.65;
  } else {
    const eff = max(col1.length, col2.length + 0.6);
    size1 = size2 = narrow ? min(28, 240 / eff) : min(39, 316 / eff);
    pitch1 = pitch2 = size1 * 1.24;
    y2 = ty + pitch1 * 0.57;
  }
  const gap = size1 * 1.12;
  const spanH = split ? max(pitch1 * col1.length, y2 - ty + pitch2 * col2.length) : pitch1 * col1.length;
  const hot = localSite(
    f,
    tx - (split ? gap * 0.48 : 0),
    ty + spanH * 0.5 - pitch1 * 0.4,
    size1 * (split ? 2.15 : 1.18),
    spanH,
    'heading',
    a,
    readSpace,
  );
  const face = fontLibrary[runFace(preferences.headingFont, col1)],
    secondary = fontLibrary[runFace(preferences.headingFont, col2 || '')];
  heading(f, col1, 0, tx, ty, size1 * face.displayScale, pitch1, face.family);
  if (split)
    heading(
      f,
      col2,
      col1.length + (hasDot ? 1 : 0),
      tx - gap,
      y2,
      size2 * secondary.displayScale,
      pitch2,
      secondary.family,
      hot ? 1 : 0.94,
    );
  canvasContext.ctx.save();
  canvasContext.ctx.globalAlpha *= ease(((f.entry?.progress ?? 1) - 0.54) / 0.24);

  const u = narrow ? (split ? 96 : 112) : split ? 372 : 394,
    era = a.p.era || '唐',
    text = a.p.n,
    step = narrow ? (text.length > 3 ? 20.5 : 23.5) : text.length > 3 ? 28.5 : 32.5,
    oy = narrow ? -136 : -104;
  const near = localSite(
    f,
    u,
    oy + (text.length - 1.5) * step * 0.5,
    narrow ? 34 : 52,
    (text.length + 3.1) * step,
    'signature',
    a.p,
    () => enterNode(a.p),
  );
  const eraFace = fontLibrary[runFace(preferences.bylineFont, era)];
  if (era.length === 1) {
    txt(era, u, oy - 1.78 * step, step * 0.57 * eraFace.displayScale, near ? 1 : 0.66, eraFace.family, eraFace.weight);
  } else {
    const es = step * (era.length > 2 ? 0.44 : 0.5),
      ep = es * 1.16;
    column(era, u, oy - 1.24 * step - (era.length - 0.5) * ep, es * eraFace.displayScale, ep, near ? 1 : 0.68, eraFace.family, eraFace.weight);
  }
  printDot(u, oy - step, 1.26, near ? 0.84 : 0.45, T.punctRgb);
  const poet = fontLibrary[runFace(preferences.bylineFont, text)];
  column(text, u, oy, step * 0.79 * poet.displayScale, step, near ? 1 : 0.9, poet.family, poet.weight);
  canvasContext.ctx.restore();
}

/** @param {PoemScene} f @param {boolean} narrow */
function horizontalPoem(f, narrow) {
  const poem = f.a,
    title = fontLibrary[runFace(preferences.headingFont, poem.n)];
  const cx = narrow ? 0 : 66,
    width = narrow ? 341 : 555;
  const top = narrow ? -246 : -209;
  const titleSize = min(narrow ? 36 : 46, (width - 44) / poem.n.length);
  heading(
    f,
    poem.n,
    0,
    cx,
    top,
    min(titleSize * title.displayScale, (width - 22) / poem.n.length),
    0,
    title.family,
    1,
    true,
  );
  canvasContext.ctx.save();
  canvasContext.ctx.globalAlpha *= ease(((f.entry?.progress ?? 1) - 0.54) / 0.24);
  const author = poem.p.era + '　' + poem.p.n;
  const near = localSite(f, cx, top + 46, author.length * 18 + 10, 32, 'title', poem.p, () =>
    enterNode(poem.p),
  );
  const poet = fontLibrary[runFace(preferences.bylineFont, author)];
  txt(
    author,
    cx,
    top + 46,
    18 * poet.displayScale,
    near ? 1 : 0.82,
    poet.family,
    poet.weight,
    'center',
    T.punct,
  );
  canvasContext.ctx.restore();
}

/** @param {string} text @param {number} limit */
function footerLabel(text, limit) {
  if (text.length <= limit) return [text];
  // Keep the tune and its subtitle together whenever they each fit a line.
  const dot = text.indexOf('·');
  if (dot > 0 && max(dot, text.length - dot - 1) <= limit) return [text.slice(0, dot), text.slice(dot + 1)];
  const middle = Math.ceil(text.length / 2);
  return [text.slice(0, middle).replace(/·$/, ''), text.slice(middle).replace(/^·/, '')];
}

/** @param {ReadingScene} f @param {number} y @param {boolean} compact @param {boolean} mini */
function prevNext(f, y, compact, mini) {
  const a = f.a,
    center = compact ? 0 : 48;
  const inner = mini ? 24 : 10,
    outer = mini ? 183 : compact ? 202 : 292;
  const tick = mini ? 36 : compact ? 42 : 54,
    label = tick + (compact ? 30 : 36);
  const h = 52;
  const banks = (f.banks ??= [0, 0]);
  const c = canvasContext.ctx;
  for (const dir of [-1, 1]) {
    const target = neighbor(a, dir);
    if (!target) continue;
    const x = center + (dir * (outer + inner)) / 2;
    const hot = localSite(f, x, y, outer - inner, h, 'turn', target, () => turnPage(dir), f.footerPose ?? f.bodyPose);
    const active = hot && pointerState.drag?.hit?.kind === 'turn' && pointerState.drag.hit.a === target;
    const i = dir === 1 ? 1 : 0;
    const amount = (banks[i] = blend(banks[i], hot ? 1 : 0, hot ? 26 : 14));
    const tx = center + dir * (tick + amount * 6 + Number(active) * 2);
    turnBoat(c,tx,y,dir,amount,deep.clean,preferences.paused ? 0 : motion.clock,compact);
    if (amount < 0.02) continue;
    const lines = footerLabel(target.n, mini ? 6 : compact ? 7 : 10);
    const size = min(compact ? 15.8 : 17.6, (outer - label - 3) / max(...lines.map((s) => s.length)));
    for (const [j, text] of lines.entries()) {
      const dy = (j - (lines.length - 1) / 2) * size * 1.19;
      const lineFace = fontLibrary[runFace(preferences.verseFont, text)];
      txt(
        text,
        center + dir * (label - 4 * (1 - amount)),
        y + dy,
        size * lineFace.scale,
        0.9 * amount,
        lineFace.family,
        lineFace.weight,
        dir < 0 ? 'right' : 'left',
      );
    }
  }
}

export { localSite, column, signPoem, horizontalPoem, prevNext };
