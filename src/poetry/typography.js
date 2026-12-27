import { SS } from '../art/paint.js';
import { display } from '../app/session.js';
import { canvasContext } from '../art/drawing.js';
import { getGlyph, printGlyph } from '../app/compositor.js';
import { clamp } from '../shared/math.js';

import { SONG, UI, fontLibrary } from './font.js';
// Chrome rasterizes each transformed font size separately. On the way in
// and out, reuse a bounded number of resolutions chosen at the destination.
// Settled text keeps native hinting and exact layout.
/** @param {string} s @param {number} x @param {number} y @param {number} size @param {number} alpha @param {string} font @param {number} weight @param {CanvasTextAlign} align @param {string} colour */
function movingType(s, x, y, size, alpha, font, weight, align, colour, stroke = 0) {
  const goal = display.transitFont * size;
  const px =
    goal < 27
      ? 32
      : goal < 43
        ? 48
        : goal < 65
          ? 72
          : goal < 100
            ? 112
            : goal < 144
              ? 160
              : goal < 215
                ? 232
                : goal < 360
                  ? 384
                  : 560;
  const str = String(s);
  if (!str || str.length * px > 6000) return false;
  const glyph = getGlyph(str, px, font, weight, colour, stroke);
  const advance = (glyph.advance * size) / px;
  canvasContext.ctx.save();
  canvasContext.ctx.translate(
    x + (align === 'left' ? advance * 0.5 : align === 'right' ? -advance * 0.5 : 0),
    y,
  );
  printGlyph(glyph, size, 0, canvasContext.ctx.globalAlpha * clamp(alpha, 0, 1));
  canvasContext.ctx.restore();
  return true;
}
// Direct lettering during a handoff or a directory zoom shares the tile LRU.
// The press itself stays independent of the DOM and the application state.
/** @param {DrawContext} g @param {string} ch @param {number} x @param {number} y @param {number} em @param {Optics} opt */
export function movingInk(g, ch, x, y, em, opt) {
  if (!display.transitFont || g !== canvasContext.ctx || typeof g.fillStyle !== 'string') return false;
  const face = fontLibrary[opt.fontKey];
  return movingType(ch, x, y, em * opt.size, 1, face.family, face.weight, 'center', g.fillStyle,
    opt.weight / opt.size);
}
/** @param {string} s @param {number} x @param {number} y @param {number} size @param {CanvasTextAlign} [align] */
function txt(s, x, y, size, alpha = 1, font = SONG, weight = 500, align = 'center', colour = SS) {
  if (display.transitFont && movingType(s, x, y, size, alpha, font, weight, align, colour)) return;
  canvasContext.ctx.save();
  canvasContext.ctx.globalAlpha *= clamp(alpha, 0, 1);
  canvasContext.ctx.fillStyle = colour;
  canvasContext.ctx.textAlign = align;
  canvasContext.ctx.textBaseline = 'middle';
  canvasContext.ctx.font = weight + ' ' + size + 'px ' + font;
  canvasContext.ctx.fillText(s, x, y);
  canvasContext.ctx.restore();
}
const KAI = '"STKaiti","KaiTi","Kaiti SC",' + SONG;
const digits = '零一二三四五六七八九十';
/** @param {number} n */
function cnNum(n) {
  if (n <= 10) return digits[n];
  if (n < 20) return '十' + digits[n - 10];
  if (n === 20) return '二十';
  if (n < 30) return '廿' + digits[n - 20];
  if (n === 30) return '三十';
  if (n < 40) return '卅' + digits[n - 30];
  return digits[Math.floor(n / 10)] + '十' + (n % 10 ? digits[n % 10] : '');
}

export { KAI, SONG, UI, cnNum, txt };
