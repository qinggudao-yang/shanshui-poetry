import { runFace, typeOptics, printInk } from '../press/optics.js';
import { T, rgba } from '../art/paint.js';
import { enterNode } from '../app/depth.js';
import { blossom, hairline, vermilion } from './marginalia.js';
import { scheduleSave } from '../app/records.js';
import { display, journalState, preferences } from '../app/session.js';
import { canvasContext, printDot } from '../art/drawing.js';
import { capacity, contents } from './catalogue.js';
import { landscapeAt } from './scenery.js';
import { fontLibrary } from './font.js';
import { cnNum, txt } from './typography.js';
import { min } from '../shared/math.js';
import { localSite, column } from './folio-chrome.js';

/** @param {ShelfScene} f @param {ReturnType<typeof contents>} plan @param {boolean} narrow */
function directoryTitles(f, plan, narrow) {
  const { step, rows, top, gap, height, band, notes } = plan;
  hairline(plan.left, plan.right, top - 11, 0.19);
  hairline(plan.left, plan.right, top + height + 6, 0.18);
  if (rows > 1) {
    const mid = top + band + gap / 2;
    hairline(plan.left, plan.right, mid, 0.12);
  }
  /** @type {PoemNode|undefined} */
  let preview;
  for (const { work, x, y, lines, size, pitch, step: slotWidth = step } of plan.cells) {
    const hot = localSite(f, x, y + band / 2, slotWidth - 1, band + 5, 'title', work, () => enterNode(work));
    const current = f.bookmark === work;
    const tx = x + (notes ? 0.19 * slotWidth : 0);
    const ty = y + 4 + pitch * 0.55;
    if (hot) preview = work;
    const saved = journalState.marked.has(work.id);
    if (current) vermilion(x, y - 1, saved ? 6.4 : 4.65);
    if (saved) blossom(x, y - 1, current ? 0.65 : 0.91);
    if (hot) {
      const c = canvasContext.ctx;
      const wash = c.createRadialGradient(tx, ty, 1, tx, ty, size * 1.47);
      wash.addColorStop(0, rgba(T.accentRgb, 0.21));
      wash.addColorStop(1, rgba(T.accentRgb, 0));
      c.fillStyle = wash;
      c.fillRect(tx - size * 1.5, ty - size * 1.5, size * 3, size * 3);
    }
    for (const [i, text] of lines.entries()) {
      const cx = tx + ((lines.length - 1) * 0.5 - i) * size * 1.18;
      let cy = ty + i * 0.34 * pitch;
      const titleKey = runFace(preferences.mapTitleFont, text.replace(/·/g, '')),
        titleFace = fontLibrary[titleKey],
        o = typeOptics(titleKey, true, T.light, 1);
      for (const ch of text) {
        if (ch === '·') {
          printDot(cx, cy - pitch * 0.2, size * 0.055, 0.76, T.punctRgb);
          cy += pitch * 0.62;
        } else {
          const g = canvasContext.ctx;
          g.save();
          g.globalAlpha *= hot ? 1 : 0.94;
          g.textBaseline = 'middle';
          g.textAlign = 'center';
          g.fillStyle = hot ? T.heading : T.ink;
          g.font = titleFace.weight + ' ' + size * o.size + 'px ' + titleFace.family;
          printInk(g, ch, cx, cy, size, o, display.movingInk);
          g.restore();
          cy += pitch;
        }
      }
    }
    if (notes) {
      const opening = work.k[0].n;
      const small = min(narrow ? 15 : 17, size * 0.62);
      const noteFace = fontLibrary[runFace(preferences.verseFont, opening)];
      column(
        opening,
        x - 0.2 * slotWidth,
        ty + pitch * 0.76,
        small,
        small * 1.25,
        hot ? 0.84 : 0.54,
        noteFace.family,
        noteFace.weight,
      );
    }
  }
  if (!narrow && preview && plan.pages === 1) {
    const verse = preview.k.find((line) => line.keyline)?.q || preview.q;
    const verseFace = fontLibrary[runFace(preferences.verseFont, verse)];
    txt(verse, plan.center, 198, min(17, 514 / verse.length), 0.76, verseFace.family, verseFace.weight);
  }
}

/** @param {ShelfScene} f @param {boolean} narrow */
function bookshelf(f, narrow) {
  const a = f.a,
    plan = contents(a, f.shelf, narrow);
  const era = a.era || '唐',
    countText = '选' + cnNum(a.k.length) + '篇';
  const ax = narrow ? 156 : 455,
    ay = narrow ? -225 : -187;
  const size = narrow ? (a.n.length > 3 ? 28 : 36) : a.n.length > 3 ? 43 : 52;
  const heading = fontLibrary[runFace(preferences.bylineFont, a.n)];
  const metaFace = fontLibrary.noto;
  landscapeAt(a, null, narrow, narrow ? 0.65 : 0.85);
  column(a.n, ax, ay, size * heading.displayScale, size * 1.17, 1, heading.family, heading.weight, T.heading);
  const end = ay + size * 1.17 * a.n.length;
  if (!narrow) {
    column(era, ax - 61, ay + 34, 22, 28, 0.72, metaFace.family, metaFace.weight);
    column(countText, ax - 61, ay + 34 + (era.length + 0.75) * 28, 18.5, 29, 0.79, metaFace.family, metaFace.weight);
  } else {
    const step = min(20, (90 - end - 40) / (era.length + countText.length));
    column(era + '·' + countText, ax, end + 45, min(14.5, step * 0.86), step, 0.77, metaFace.family, metaFace.weight);
  }
  directoryTitles(f, plan, narrow);
  if (plan.pages > 1) {
    const y = narrow ? 240 : 199,
      per = capacity(narrow);
    const { x: bx, y: by, u } = f.bodyPose;
    const padX = narrow ? 12 : 21,
      padY = narrow ? 16 : 20;
    f.readArea = {
      left: bx + (plan.left - padX) * u,
      right: bx + (plan.right + padX) * u,
      top: by + (plan.top - padY) * u,
      bottom: by + (y + 26) * u,
      u,
    };
    for (let pg = 0; pg < plan.pages; pg++) {
      const x = (narrow ? 0 : plan.center) + ((plan.pages - 1) * 0.5 - pg) * 86;
      const active = plan.start === pg * per;
      const hot = localSite(f, x, y, 82, 46, 'button', a, () => {
        f.shelf = pg * per;
        scheduleSave();
      });
      txt('卷' + cnNum(pg + 1), x, y, 16.5, active ? 1 : hot ? 0.86 : 0.62, metaFace.family, active ? 600 : 400);
      if (active) vermilion(x, y + 15, 4.9, true);
    }
  } else {
    f.readArea = null;
  }
}

export { bookshelf };
