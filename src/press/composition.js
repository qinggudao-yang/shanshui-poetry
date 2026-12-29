import { display, preferences } from '../app/session.js';
import { T } from '../art/paint.js';
import { composeReading } from './layout.js';
import { createReadingKey, visibleCells } from '../edition/verse-layout.js';
import { fontLibrary } from '../edition/font.js';
import { runFace, typeOptics, printInk } from './optics.js';
import { silkTone } from '../winter/treat.js';

const sheetKey = createReadingKey();
/** @param {PoemNode} poem */
export function activeSheet(poem) {
  const p = preferences;
  const key = sheetKey(
    'press',
    p.pageVertical,
    p.verseScale,
    p.verseFont,
    p.headingFont,
    p.bylineFont,
    p.settingLines,
    T.light,
  );
  /** @type {Map<string,ReadingPlan>} */
  const plans = (poem.readingPlans ??= new Map());
  const cached = plans.get(key);
  if (cached?.lines) return cached;
  /** @type {PressPlan} */
  const plan = Object.assign(composeReading(poem, p, T.light), { key });
  const oldest = plans.size >= 12 ? plans.keys().next().value : undefined;
  if (oldest !== undefined) plans.delete(oldest);
  plans.set(key, plan);
  return plan;
}
// Each reading plan already has a unique orientation, font set and paper
// contrast. Scroll only changes the visible positions, never the type.
/** @type {WeakMap<PressPlan, InkSheet>} */
const sheets = new WeakMap();
/** @template {BodySlot|HeadSlot} S @param {S} s @param {PressPlan} plan */
function prepareSlot(s, plan) {
  const type = slotType(s, plan.vertical);
  const d = (type.extent - s.pitch) / 2;
  return Object.assign(s, {
    type,
    hw: (plan.vertical ? 0 : d) + s.size * 0.55,
    hh: (plan.vertical ? d : 0) + s.size * 0.55,
    f: s.size / plan.size,
  });
}
/** @param {PoemNode} poem @param {PressPlan} plan */
function letterSlots(poem, plan, offset = 0) {
  let sheet = sheets.get(plan);
  if (!sheet) {
    const heads = plan.heads.map((c) => prepareSlot({ ...c }, plan));
    const runs = plan.runs.map((c) =>
      prepareSlot({ ...c, a: poem.k[c.i], role: 0, size: plan.size, pitch: c.pitch ?? plan.pitch }, plan),
    );
    sheet = { heads, layout: { ...plan, runs } };
    sheets.set(plan, sheet);
  }
  if (!sheet.slots || sheet.offset !== offset) {
    sheet.slots = sheet.heads.concat(visibleCells(sheet.layout, offset));
    sheet.offset = offset;
  }
  return sheet.slots;
}
// Horizontal stops occupy the lower left of the following square.
// In columns the small stops hang to the right; ? and ! stay upright.
/** @param {DrawContext} g @param {{end?:string}} a @param {number} x @param {number} y @param {number} px @param {boolean} v */
function dotVerse(g, a, x, y, px, v) {
  const mark = a.end;
  if (!mark) return;
  g.globalAlpha *= 0.9;
  const side = /[。，、]/.test(mark);
  if (!side) {
    const dx = v ? 0.193 : 1.02,
      dy = v ? 0.963 : 0;
    g.font = '400 ' + 0.82 * px + 'px ShanshuiNoto,serif';
    g.fillText(mark, x + px * dx, y + px * dy);
    return;
  }
  x += (v ? 0.475 : 0.683) * px;
  y += (v ? 0.513 : 0.307) * px;
  g.beginPath();
  if (mark === '。') {
    g.arc(x, y, px * 0.078, 0, Math.PI * 2);
    g.strokeStyle = g.fillStyle;
    g.lineWidth = Math.max(0.83, px * 0.038);
    g.stroke();
  } else if (mark === '，') {
    g.moveTo(x - 0.061 * px, y + 0.144 * px);
    g.bezierCurveTo(
      x + 0.031 * px,
      y + 0.064 * px,
      x + 0.012 * px,
      y + 0.048 * px,
      x - 0.029 * px,
      y + 0.038 * px,
    );
    g.bezierCurveTo(
      x - 0.136 * px,
      y - 0.049 * px,
      x + 0.042 * px,
      y - 0.127 * px,
      x + 0.066 * px,
      y - 0.017 * px,
    );
    g.quadraticCurveTo(x + 0.083 * px, y + 0.073 * px, x - 0.061 * px, y + 0.144 * px);
    g.fill();
  } else {
    g.moveTo(x - px * 0.1, y - px * 0.08);
    g.quadraticCurveTo(x + px * 0.08, y - px * 0.023, x + px * 0.06, y + px * 0.09);
    g.quadraticCurveTo(x + px * 0.02, y + px * 0.13, x - px * 0.1, y - px * 0.08);
    g.fill();
  }
}
/** @param {SlotInput} c @param {boolean} v */
function slotType(c, v) {
  const id =
    c.face ||
    (c.role === 1 ? preferences.headingFont : c.role === 2 ? preferences.bylineFont : preferences.verseFont);
  const actual = c.face || runFace(id, c.text);
  const font = fontLibrary[actual],
    opt = typeOptics(actual, v, T.light, c.role),
    em = c.size * (c.role === 2 && !c.era && c.text.length === 2 ? 1.045 : 1),
    extent = c.pitch * (c.text.length - (c.text.split('·').length - 1) * 0.42);
  return { font, opt, em, extent, css: font.weight + ' ' + em * opt.size + 'px ' + font.family };
}
/** @param {DrawContext} g @param {SlotInput} c @param {boolean} v */
function inkSlot(g, c, v, alpha = 1, x = c.x, y = c.y, k = 1, masked = false) {
  if (alpha < 0.001) return;
  const { role, text } = c,
    type = c.type ?? slotType(c, v),
    { font, opt } = type,
    px = type.em * k,
    pitch = c.pitch * k;
  g.save();
  g.globalAlpha *= alpha * (c.opacity ?? 1) * (c.era ? 0.71 : c.sub ? 0.9 : role === 2 ? 0.85 : 1);
  g.fillStyle = role === 1 ? T.heading : silkTone() === 1 ? '#f1eee4' : T.ink;
  g.font = k === 1 ? type.css : font.weight + ' ' + px * opt.size + 'px ' + font.family;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const extent = type.extent * k;
  if (c.join) {
    g.beginPath();
    g.arc(x - (extent + k * c.join) / 2, y - 0.05 * px, px * 0.078, 0, Math.PI * 2);
    g.fill();
  }
  let t = -extent / 2,
    xx = x,
    yy = y;
  for (const ch of text) {
    const w = ch === '·' ? pitch * 0.58 : pitch;
    xx = x + (v ? 0 : t + w * 0.5);
    yy = y + (v ? t + w * 0.5 : 0);
    t += w;
    if (masked) {
      g.beginPath();
      g.arc(xx, yy, px * 0.065, 0, Math.PI * 2);
      g.fill();
    } else if (ch === '·') {
      g.beginPath();
      g.arc(xx, yy, px * 0.064, 0, Math.PI * 2);
      g.fill();
    } else printInk(g, ch, xx, yy, px, opt, display.movingInk);
  }
  if (!role && !masked) dotVerse(g, c, xx, yy, px, v);
  g.restore();
}

export { letterSlots, inkSlot, dotVerse };
