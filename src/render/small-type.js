import { required } from '../shared/required.js';
// A distant view can contain more than 30,000 characters. On Canvas 2D,
// cache at the scale of a whole label and issue one draw per label.
// Reuse the original glyphs, spacing, orientation and colour. Only the
// current orientation is retained; changing paper re-inks the same sheets.
const em = 8;
const line = em + 4;
const limit = 1536;

/** @param {WorldNode[]} nodes @param {boolean} vertical @param {(size:number)=>DrawContext} sheet @param {(g:DrawContext,f:AtlasGlyph,x:number,y:number,size:number)=>void} print */
export function packLabels(nodes, vertical, sheet, print) {
  /** @type {Map<WorldNode,Rect & {surface:DrawContext}>} */
  const labels = new Map();
  let cursor = limit,
    row = limit,
    surface;
  for (const a of nodes) {
    if (a.tier === 2 || !a.gly.length) continue;
    const advance = em * a.gly.length + 4;
    if (advance > limit) continue;
    if (cursor + advance > limit) {
      row += line;
      cursor = 0;
    }
    if (!surface || row + line > limit) {
      surface = sheet(limit);
      row = 0;
    }
    const x = vertical ? row : cursor,
      y = vertical ? cursor : row;
    labels.set(a, { surface, x, y, w: vertical ? line : advance, h: vertical ? advance : line });
    for (let i = 0; i < a.gly.length; i++) {
      const f = a.gly[i],
        size = em * f.ratio;
      const margin = (line - size) * 0.5;
      print(surface, f, x + margin + (vertical ? 0 : em * i), y + margin + (vertical ? em * i : 0), size);
    }
    cursor += advance;
  }
  return labels;
}

/** @param {WorldNode[]} nodes @param {HTMLCanvasElement} source */
export function createSmallType(nodes, source) {
  /** @type {ReturnType<typeof packLabels>|null} */
  let labels;
  /** @type {boolean|undefined} */
  let direction;
  /** @type {string|null} */
  let color;
  /** @type {DrawContext[]} */
  const inks = [];
  /** @param {boolean} vertical */
  function prepare(vertical) {
    // Read back the small, already filtered atlas once. Never request a
    // readback for every letter from an accelerated source surface.
    const mask = document.createElement('canvas');
    mask.width = source.width;
    mask.height = source.height;
    required(mask.getContext('2d', { willReadFrequently: true }), '2D context').drawImage(source, 0, 0);
    labels = null;
    inks.length = 0;
    direction = vertical;
    labels = packLabels(
      nodes,
      vertical,
      /** @param {number} size */
      (size) => {
        const part = document.createElement('canvas');
        part.width = part.height = size;
        const brush = required(part.getContext('2d', { willReadFrequently: true }), '2D context');
        brush.imageSmoothingQuality = 'medium';
        inks.push(brush);
        return brush;
      },
      /** @param {DrawContext} brush @param {AtlasGlyph} f @param {number} x @param {number} y @param {number} s */
      (brush, f, x, y, s) => {
        brush.drawImage(mask, f.x * 0.5, f.y * 0.5, f.cell * 0.5, f.cell * 0.5, x, y, s, s);
      },
    );
  }
  return {
    reset() {
      labels = null;
      direction = undefined;
      color = null;
      inks.length = 0;
    },
    /** @param {string} next */
    recolor(next) {
      if (color === next) return;
      color = next;
      for (const brush of inks) {
        brush.globalCompositeOperation = 'source-in';
        brush.fillStyle = next;
        brush.fillRect(0, 0, limit, limit);
        brush.globalCompositeOperation = 'source-over';
      }
    },
    /** @param {DrawContext} g @param {WorldNode} a */
    print(g, a) {
      if (!labels || direction !== a.vertical) prepare(a.vertical);
      const cell = labels?.get(a);
      if (!cell) return false;
      const w = (cell.w * a.fs) / em,
        h = (cell.h * a.fs) / em;
      g.drawImage(cell.surface.canvas, cell.x, cell.y, cell.w, cell.h, -w / 2, -h / 2, w, h);
      return true;
    },
  };
}
