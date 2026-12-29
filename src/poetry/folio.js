import { isNarrowViewport } from '../shared/geometry.js';
import { sign } from './imprint.js';
import { letterSlots, inkSlot } from '../press/composition.js';
import { transferInk } from '../press/motion.js';
import { runFace } from '../press/optics.js';
import { skyWash, folioVeil, edgeCurrent, lineAccent } from './page-art.js';
import { drawPhrase, rivulets } from './unfurl.js';
import { T, rgba } from '../art/paint.js';
import { updateBar } from '../app/commands.js';
import { deep, enterNode, readSpace, topScene } from '../app/depth.js';
import { hairline, vermilion } from './marginalia.js';
import { shadeUnfold } from '../press/unfold.js';
import { scheduleSave } from '../app/records.js';
import { display, motion, pointerState, preferences, viewState } from '../app/session.js';
import { canvasContext, disc, ink, onPaper, stroke } from '../art/drawing.js';
import { mod } from '../engine/space.ts';
import { capacity } from './catalogue.js';
import { landscapeAt } from './scenery.js';
import { visibleCells } from './verse-layout.js';
import { prepareReading, stepReading } from '../app/reading.js';
import { fontLibrary } from './font.js';
import { SONG, txt, movingInk } from './typography.js';
import { clamp, abs, ease, max, min, mix } from '../shared/math.js';
import { localSite, column, signPoem, horizontalPoem, prevNext } from './folio-chrome.js';
import { transitProof } from './folio-proof.js';
import { bookshelf } from './folio-shelf.js';

/** @param {PoemScene} f @param {number} i */
function reveal(f, i) {
  const m = 1n << BigInt(f.a.k[i].unit);
  if (f.mask) {
    f.mask &= ~m;
    f.markedUnit = -1;
  } else {
    const unit = f.a.k[i].unit;
    f.markedUnit = f.markedUnit === unit ? -1 : unit;
  }
  // A navigation anchor is not an instruction to dim the rest of the text.
  f.selected = f.reference = i;
  updateBar();
  scheduleSave();
}

/** @param {number} dir */
function stepPage(dir, wrap = true) {
  const f = topScene();
  if (!f) return false;
  if (f.a.l === 1) return stepReading(f, dir);
  const narrow = deep.pair
    ? viewState.W < 1690
    : deep.box
      ? deep.box.narrow
      : isNarrowViewport(viewState.W, viewState.H);
  if (f.a.l === 2) {
    const per = capacity(narrow),
      pages = Math.ceil(f.a.k.length / per);
    if (pages <= 1) return false;
    const cur = Math.floor(f.shelf / per);
    const next = wrap ? mod(cur + dir, pages) : clamp(cur + dir, 0, pages - 1);
    if (next === cur) return false;
    f.shelf = next * per;
    scheduleSave();
    return true;
  }
  return false;
}

/** @param {PoemScene} f @param {Cell} c @param {number} size @param {number} pitch @param {number} w */
function verseColumn(f, c, size, pitch, w) {
  const { i, x, y } = c;
  const a = f.a.k[i],
    len = a.n.length,
    masked = Boolean(f.mask & (1n << BigInt(a.unit))),
    h = pitch * (len + 0.48);
  const hot =
    (c.opacity ?? 1) >= 0.35 &&
    localSite(f, x, y + pitch * (len - 1) * 0.5, w, h, 'line', a, () => reveal(f, i));
  if (hot) {
    f.over = i;
    if (!masked && f.ready) lineAccent(x - size * 0.64, y - size * 0.43, 0, pitch * (len - 1) + size * 0.9);
  }
  const alpha = 0.97;
  if (masked) {
    const rDot = max(1.8, min(3.4, size * 0.088));
    for (let j = 0; j < len; j++) {
      stroke(hot ? 0.9 : 0.37, 1);
      disc(x, y + pitch * j, hot ? rDot * 1.25 : rDot, false);
    }
  } else {
    const face = fontLibrary[runFace(preferences.verseFont, a.n)];
    column(a.n, x, y, size * face.scale, pitch, alpha, face.family, face.weight);
  }
  if (a.end) {
    const dy = y + pitch * (len - 1) + size * 0.37,
      px = x + size * 0.53;
    if ('？！：；、'.includes(a.end)) {
      txt(a.end, px, dy + size * 0.04, size * 0.48, alpha * 0.82, SONG, 500, 'center', T.punct);
      return;
    }
    if (a.end === '。') {
      stroke(0.72 * alpha, max(0.72, size / 31), T.punctRgb);
      disc(px, dy, max(1.6, size * 0.078), false);
    } else
      onPaper(px, dy, size / 53, () => {
        canvasContext.ctx.globalAlpha *= 0.72 * alpha;
        ink('M-2 7Q1 3 0 2Q-4 1 -3 -2Q-2 -6 2 -4Q7 -1 -1 7Z', 0.83, 0.5, T.punct, T.punctRgb);
      });
  }
  return hot;
}

/** @param {PoemScene} f @param {ReadingPlan & {width:number,center:number}} plan @param {Cell} c */
function verseRow(f, plan, c) {
  const { i, y } = c,
    { width, center, size, step } = plan;
  const a = f.a.k[i],
    face = fontLibrary[runFace(preferences.verseFont, c.text || a.n)];
  const masked = Boolean(f.mask & (1n << BigInt(a.unit)));
  const text = c.text || a.n + (a.end || '');
  const lineWidth = size * face.scale * text.length;
  const anchor = c.text ? plan.left + lineWidth / 2 : center;
  const hot =
    (c.opacity ?? 1) >= 0.35 &&
    localSite(f, anchor, y, min(width, plan.right - plan.left), step * 0.92, 'line', a, () => reveal(f, i));
  if (hot) {
    f.over = i;
    if (!masked && f.ready) lineAccent(anchor - lineWidth / 2, y + size * 0.62, lineWidth, 0);
  }
  if (masked) {
    stroke(hot ? 0.9 : 0.37, 1);
    for (let k = 0; k < a.n.length; k++)
      disc(center + (k - (a.n.length - 1) / 2) * size, y, max(1.8, size * 0.086), false);
  } else if (c.text) {
    txt(c.text, plan.left, y, size * face.scale, 0.97, face.family, face.weight, 'left');
  } else {
    txt(text, center + size * 0.35, y, size * face.scale, 0.97, face.family, face.weight);
  }
  if (!f.mask && a.unit === f.markedUnit && a === f.a.k[f.a.units[a.unit].begin])
    vermilion(center - lineWidth / 2 - size * 0.45, y, 3.5);
}

/** @param {PoemScene} f @param {ReadingPlan} plan */
function verseLines(f, plan) {
  f.over = -1;
  const { size, vertical, pitch, colW, divider } = plan;
  const cells = visibleCells(plan, f.offset);
  const g = canvasContext.ctx;
  if (f.entry && f.entry.progress < 1)
    rivulets(
      f,
      cells.map((c) => (vertical ? { ...c, pitch } : { x: plan.right, y: c.y })),
      size,
      !vertical,
    );
  if (divider)
    hairline(divider.left, divider.right, divider.y, 0.14 * ease(((f.entry?.progress ?? 1) - 0.48) / 0.5));
  if (plan.limit) {
    g.save();
    // Only clip along the roll's direction of travel. Punctuation and marks
    // extend slightly beyond the last character in the other direction.
    g.beginPath();
    if (vertical) g.rect(plan.left, -400, plan.right - plan.left, 800);
    else g.rect(-650, plan.top, 1300, plan.bottom - plan.top);
    g.clip();
  }
  let marked = false;
  for (let j = 0; j < cells.length; j++) {
    const c = cells[j];
    drawPhrase(f, j, cells.length, !vertical, () => {
      const prev = g.globalAlpha;
      g.globalAlpha *= c.opacity ?? 1;
      if (vertical) {
        verseColumn(f, c, size, pitch, colW);
        if (!marked && !f.mask && f.a.k[c.i].unit === f.markedUnit) {
          vermilion(c.x + size * 0.59, c.y - size * 0.35, min(5.2, size * 0.145));
          marked = true;
        }
      } else verseRow(f, plan, c);
      g.globalAlpha = prev;
    });
  }
  if (plan.limit) g.restore();
}

/** @param {PoemScene} f @param {PressPlan} plan @param {boolean} left */
function printReading(f, plan, left) {
  const v = plan.vertical,
    g = canvasContext.ctx;
  f.over = -1;
  let marked = false;
  const slots = letterSlots(f.a, plan, f.offset);
  const proof = display.transitFont && transitProof(f, plan, slots, left, compactPoem);
  for (const c of slots) {
    const { a, role, i, x, y, size, hw, hh } = c;
    const isLine = role === 0 && a.l === 0,
      masked = isLine && Boolean(f.mask & (1n << BigInt(a.unit)));
    const hot =
      (c.opacity ?? 1) > 0.35 &&
      localSite(
        f,
        x,
        y,
        hw * 2,
        hh * 2,
        role === 1 ? 'heading' : role === 2 ? 'author' : 'line',
        a,
        role === 0 ? () => reveal(f, i) : role === 1 ? readSpace : () => enterNode(a),
      );
    if (isLine && hot) {
      f.over = i;
      if (!masked && f.ready) {
        if (v) lineAccent(x + size * 0.617, y - hh + size * 0.12, 0, hh * 2 - size * 0.24);
        else lineAccent(x - hw + size * 0.15, y + size * 0.57, hw * 2 - size * 0.3, 0);
      }
    }
    if (!marked && isLine && !f.mask && a.unit === f.markedUnit) {
      vermilion(v ? x + size * 0.55 : x - hw, y - (v ? hh * 0.99 : size * 0.39), Math.min(4.3, size * 0.124));
      marked = true;
    }
    if (role === 2 && !c.era) sign(g, c, v, f.bodyPose.u);
    if (!proof && !transferInk(f, c, plan, masked))
      inkSlot(g, c, v, masked ? (hot ? 0.74 : 0.37) : 1, x, y, 1, masked);
  }
  if (proof) g.drawImage(proof.canvas, proof.x, proof.y, proof.w, proof.h);
}

/** @param {PoemScene} f @param {boolean} narrow @param {boolean} left */
function fullPoem(f, narrow, left) {
  const plan = prepareReading(f, narrow);
  if (preferences.atmosphere) {
    const g = canvasContext.ctx;
    g.save();
    g.globalAlpha *= deep.box?.sky ?? 1;
    skyWash(f, narrow, preferences.paused ? 0 : motion.clock);
    g.restore();
  }
  if (!left) {
    const alpha = narrow ? 0.82 : 0.98;
    landscapeAt(f.a, plan, narrow, alpha);
  } else {
    landscapeAt(f.a, plan, true, 0.72);
  }
  if (plan.limit > 0) {
    const g = canvasContext.ctx;
    const span = plan.vertical ? plan.right - plan.left : plan.bottom - plan.top;
    const width = Math.min(narrow ? 180 : 340, plan.right - plan.left);
    const x = (plan.left + plan.right - width) / 2;
    const y = plan.bottom + (narrow ? 24 : 30);
    const thumb = clamp((width * span) / (span + plan.limit), 18, width * 0.45);
    const travel = (width - thumb) * (f.offset / plan.limit);
    g.save();
    g.fillStyle = rgba(T.mtnStrokeRgb, 0.18);
    g.fillRect(x, y, width, 1);
    g.fillStyle = rgba(T.light ? T.mtnStrokeRgb : T.moonRgb, 0.62);
    g.fillRect(plan.vertical ? x + width - travel - thumb : x + travel, y, thumb, 1);
    g.restore();
  }
  if (plan.lines) return printReading(f, plan, left);
  const proof = display.transitFont && transitProof(f, plan, null, left, compactPoem);
  // Title and byline brighten under the pointer. Let the original path handle
  // a hit, including the live line accent, without registering sites twice.
  if (!proof || (!pointerState.mode && proof.sites.some(s =>
      abs(f.cx - s.x) < s.w / 2 && abs(f.cy - s.y) < s.h / 2))) return compactPoem(f, plan);
  f.over = -1;
  for (const s of proof.sites) localSite(f, s.x, s.y, s.w, s.h, s.kind, s.a, s.cb);
  canvasContext.ctx.drawImage(proof.canvas, proof.x, proof.y, proof.w, proof.h);
}

/** @param {PoemScene} f @param {ReadingPlan} plan */
function compactPoem(f, plan) {
  if (preferences.pageVertical) signPoem(f, true);
  else horizontalPoem(f, true);
  verseLines(f, plan);
}

/** @param {PoemScene} f @param {boolean} left */
function smallPair(f, left) {
  const a = f.a;
  const plan = prepareReading(f, true, true);
  const title = fontLibrary[runFace(preferences.headingFont, a.n)],
    poet = fontLibrary[runFace(preferences.bylineFont, a.p.n)];
  txt(
    a.n,
    -152,
    -107,
    min(21 * title.displayScale, 208 / a.n.length),
    1,
    title.family,
    title.weight,
    'left',
    T.heading,
  );
  txt(a.p.era + '·' + a.p.n, 156, -105, 14 * poet.displayScale, 0.8, poet.family, poet.weight, 'right');
  verseLines(f, plan);
  if (left) hairline(-96, 96, 94, 0.18);
}

/** @param {ReadingScene} f @returns {f is ShelfScene} */
function isShelf(f) {
  return f.a.l === 2;
}

/** @param {ReadingScene} f @param {number} x @param {number} y @param {number} u @param {number} alpha @param {boolean} narrow @param {boolean} left @param {boolean} mini @param {number} targetU */
function spreadFolio(f, x, y, u, alpha, narrow, left, mini, targetU) {
  if (!f || (alpha < 0.001 && !f.entry?.source)) return;
  const before = display.transitFont,
    priorInk = display.movingInk,
    scale = preferences.paused
      ? 1
      : f.entry
        ? ease(f.entry.progress / 0.46)
        : ease((motion.now - f.created) / 258);
  const footerScale = u;
  if (!f.entry?.unfold) u *= 0.935 + 0.065 * scale;
  f.bodyPose = { x, y, u };
  f.footerPose = left ? null : { x, y, u: footerScale };
  // Public pose is the final control scale on a right or single leaf.
  f.pose = f.footerPose ?? f.bodyPose;
  f.ready = !f.entry?.closing && alpha > 0.42 && scale > 0.38 && (!f.entry || f.entry.progress > 0.7);
  f.spots.length = 0;
  f.cx = (pointerState.mx - x) / u;
  f.cy = (pointerState.my - y) / u;
  canvasContext.ctx.save();
  canvasContext.ctx.globalAlpha *= alpha * (0.38 + 0.62 * scale);
  canvasContext.ctx.translate(x, y);
  canvasContext.ctx.scale(u, u);
  canvasContext.ctx.lineCap = 'round';
  canvasContext.ctx.lineJoin = 'round';
  if (
    scale < 1 ||
    f.entry && f.entry.progress < 1 ||
    abs(deep.resting - (deep.clean ? 1 : 0)) > 0.003 ||
    (deep.spread > 0 && deep.spread < 1)
  ) {
    display.transitFont = viewState.DPR * targetU;
    display.movingInk = movingInk;
  }
  try {
    if (isShelf(f)) {
      if (preferences.atmosphere) skyWash(f, narrow, preferences.paused ? 0 : motion.clock);
      bookshelf(f, narrow);
    } else if (mini) smallPair(f, left);
    else fullPoem(f, narrow, left);
    if (!left) {
      // The sheet animates in while its controls keep a stable size and target.
      canvasContext.ctx.scale(footerScale / u, footerScale / u);
      canvasContext.ctx.globalAlpha = alpha * ease(((f.entry?.progress ?? 1) - 0.54) / 0.46);
      f.ready = !f.entry?.closing && alpha > 0.42 && (!f.entry || f.entry.progress > 0.78);
      prevNext(f, mini ? 122 : narrow ? 299 : 264, narrow || mini, mini);
    }
  } finally {
    canvasContext.ctx.restore();
    display.transitFont = before;
    display.movingInk = priorInk;
  }
}

function renderSpace() {
  const d = deep,
    b = d.box,
    f = topScene();
  if (!f || !b) return;
  d.active = f;
  const { x, y, narrow, paper: open } = b,
    s = d.spread;
  if (
    (open < 0.002 && !f.entry?.source) ||
    abs(x - viewState.W / 2) > viewState.W + b.bx ||
    abs(y - viewState.vY) > viewState.H + b.by
  )
    return;
  if (f.entry?.unfold && open < 1) shadeUnfold(f.entry.unfold, 1 - open);
  if (preferences.atmosphere && !d.clean) edgeCurrent(b,preferences.paused ? 0 : motion.clock);
  folioVeil(x, y, b.bx * 1.88, b.by * 1.78, open * 0.99);
  const mini = viewState.W < 740 || viewState.W < viewState.H * 0.93,
    slim = viewState.W < 1690;
  const pairSize = mini
    ? min((viewState.W - 30) / 372, (viewState.H - 116) / 573)
    : slim
      ? min((viewState.W - 84) / 899, (viewState.H - 125) / 669)
      : min(viewState.W / 2664, (viewState.H - 126) / 660);
  const u = mix(b.u, pairSize, s),
    dx = mini ? 0 : viewState.W * 0.236,
    dy = mini ? (viewState.H - 108) * 0.233 : 0;
  const narrowMode = s > 0.45 ? slim : narrow;
  if (d.pair) spreadFolio(d.pair, x - dx, y - dy, pairSize, open * s, slim, true, mini, pairSize);
  spreadFolio(f, x + dx * s, y + dy * s, u, open, narrowMode, false, mini && s > 0.45,
    d.pair ? pairSize : b.targetU);
  return true;
}

export { renderSpace, stepPage };
