import { required } from '../shared/required.js';
import { clamp } from '../shared/math.js';
import { defaultFonts, fieldRoles, fontLibrary } from '../edition/font.js';

export const bakedFaces = fieldRoles.map((key) => defaultFonts[key]);

// Keep the original relative baseline of 一、上、心 and punctuation. Both the
// browser bake and a later face change must use exactly these optical metrics.
/** @param {string} id @param {number} opticalHeight */
export function engravingMetrics(id, opticalHeight) {
  const font = fontLibrary[id];
  const ctx = required(document.createElement('canvas').getContext('2d'), '2D context');
  ctx.textBaseline = 'middle';
  ctx.font = font.weight + ' 100px ' + font.family;
  const v = ctx.measureText('风江月南山飞天秋人雪夜花落海长雨云灯亭汉');
  const height = (v.actualBoundingBoxAscent + v.actualBoundingBoxDescent) / 100;
  const shift = clamp((v.actualBoundingBoxAscent - v.actualBoundingBoxDescent) / 200, -0.085, 0.085);
  const factor = clamp(
    Math.pow(0.91 / Math.max(0.72, (height || opticalHeight) * font.scale || 0.91), 0.28),
    0.956,
    1.036,
  );
  const gain = clamp(font.scale * factor * (id === 'noto' ? 1.035 : 1), 0.925, 1.058);
  return { gain, shift: Number.isFinite(shift) ? shift : 0 };
}

/** @param {Iterable<AtlasGlyph>} table @param {number} tier */
export function tierStrips(table, tier) {
  const strips = [];
  let row;
  for (const g of table) {
    if (g.tier !== tier) continue;
    if (!row || row.y !== g.y) {
      row = { x: g.x, y: g.y, w: 0, h: g.cell, px: g.sz, letters: '', cell: g.cell };
      strips.push(row);
    }
    row.w = g.x + g.cell - row.x;
    row.letters += g.letter;
  }
  return strips;
}
