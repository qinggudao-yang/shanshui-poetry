import { required } from '../shared/required.js';
import { detailScale } from '../shared/geometry.js';
/** @param {DetailConfig} options */
export function createDetail({
  paint,
  live,
  viewState,
  display,
  canvasContext,
  face,
  fieldFamily,
  detailReady,
  silkTone,
  tintVerse,
}) {
  // A node owns its map variants, a string owns its moving-type variants.
  // The shared insertion order is also the eviction order for both passes.
  /** @type {Map<WorldNode|string,GlyphTile[]>} */
  const variants = new Map();
  /** @type {Set<GlyphTile>} */
  const recent = new Set();
  /** @type {HTMLCanvasElement[]} */
  const pool = [];
  const pixelLimit = 12e6;
  let glyphBudget = 0;
  /** @param {GlyphTile} tile */
  function touch(tile) {
    recent.delete(tile);
    recent.add(tile);
    return tile;
  }
  /** @param {WorldNode} node @param {number} size */
  function mapTile(node, size) {
    const bucket = variants.get(node);
    if (!bucket) return;
    const family = fieldFamily(node.tier) ?? face;
    for (let i = 0; i < bucket.length; i++) {
      const tile = bucket[i];
      if (tile.sz === size && tile.vertical === !!node.vertical &&
          tile.theme === paint.current && tile.font === family) return touch(tile);
    }
  }
  // Evict before drawing so a matching backing store can be reused as-is.
  // Spare elements keep no pixels outside the shared 48 MB budget.
  /** @param {number} w @param {number} h */
  function glyphContext(w, h) {
    let match;
    while (recent.size && glyphBudget + w * h > pixelLimit) {
      const evicted = required(recent.values().next().value, 'glyph tile');
      recent.delete(evicted);
      glyphBudget -= evicted.w * evicted.h;
      const entries = required(variants.get(evicted.key), 'glyph variants');
      entries.splice(entries.indexOf(evicted), 1);
      if (!entries.length) variants.delete(evicted.key);
      // A visible fallback may still be waiting for this frame's ground pass.
      if (typeof evicted.key !== 'string' && evicted.key.tile === evicted) continue;
      if (!match && evicted.w === w && evicted.h === h) match = evicted.canvas;
      else if (pool.length < 24) {
        evicted.canvas.width = 0;
        pool.push(evicted.canvas);
      }
    }
    const canvas = match ?? pool.pop() ?? document.createElement('canvas');
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const gc = required(canvas.getContext('2d'), '2D context');
    if (match) gc.clearRect(0, 0, w, h);
    return gc;
  }
  /** @param {string} text @param {number} sz @param {string} font @param {number} weight @param {string} color @param {number} [stroke] @param {WorldNode|null} [node] */
  function getGlyph(text, sz, font, weight, color, stroke = 0, node = null) {
    const key = node ?? text, moving = !node, vertical = !!node?.vertical;
    const bucket = moving && variants.get(key);
    if (bucket) {
      for (let i = 0; i < bucket.length; i++) {
        const tile = bucket[i];
        if (tile.sz === sz && tile.font === font && tile.weight === weight && tile.color === color &&
            tile.stroke === stroke && tile.revision === display.fontRevision) return touch(tile);
      }
    }
    const w = Math.ceil(sz * (vertical ? 1.36 : text.length + 0.25)),
      h = Math.ceil(sz * (vertical ? text.length + 0.36 : 1.36));
    const gc = glyphContext(w, h);
    gc.fillStyle = color;
    gc.font = weight + ' ' + sz + 'px ' + font;
    gc.textAlign = 'center';
    gc.textBaseline = 'middle';
    if (stroke > 0) {
      gc.strokeStyle = color;
      gc.lineJoin = 'round';
      gc.lineWidth = stroke * sz;
      gc.strokeText(text, w * 0.5, h * 0.5);
    }
    if (vertical) {
      for (let i = 0; i < text.length; i++)
        gc.fillText(text[i], w * 0.5, h * 0.5 + (i - (text.length - 1) * 0.5) * sz);
    } else gc.fillText(text, w * 0.5, h * 0.5);
    const tile = {
      key, font, weight, color, vertical, stroke,
      theme: paint.current, revision: display.fontRevision,
      canvas: gc.canvas,
      w,
      h,
      sz,
      advance: moving ? gc.measureText(text).width : 0,
    };
    if (w * h <= pixelLimit) {
      // Eviction may have removed the last variant for this very key.
      const entries = variants.get(key);
      if (entries) entries.push(tile);
      else variants.set(key, [tile]);
      recent.add(tile);
      glyphBudget += w * h;
    }
    return tile;
  }
  /** @param {GlyphTile} tile @param {number} size @param {number} y @param {number} alpha */
  function printGlyph(tile, size, y, alpha) {
    const w = (tile.w * size) / tile.sz,
      h = (tile.h * size) / tile.sz;
    canvasContext.ctx.globalAlpha = alpha;
    canvasContext.ctx.drawImage(tile.canvas, -w * 0.5, y - h * 0.5, w, h);
  }
  /** @param {WorldNode} a @param {number} sz @param {number} y @param {number} opacity */
  function drawClose(a, sz, y, opacity) {
    if (opacity < 0.001) return;
    if (!a.tile) return;
    const tone = silkTone();
    if (a.relay > 1 && tone) {
      const ctx = canvasContext.ctx;
      ctx.save();
      ctx.translate(0, Math.min(1.6, sz * 0.012));
      printGlyph(a.tile, sz * 1.016, y, opacity * Math.min(0.19, a.relay / 1300));
      ctx.restore();
    }
    printGlyph(a.tile, sz, y, opacity);
  }
  // Keep high-resolution tiles alive for as long as this exact view is
  // replayed. Clear only the previous visible subset before placing a new view.
  /** @type {WorldNode[]} */
  const closeNodes = [];
  function prepareClose() {
    for (const a of closeNodes) a.tile = null;
    closeNodes.length = 0;
    display.closePending = false;
    if (!display.hasDetail) return;
    const t0 = performance.now(),
      q = [];
    for (let a of live) {
      if (!a.vector || a.alpha < 0.001) continue;
      if (!detailReady(a.tier)) {
        a.vector = false;
        continue;
      }
      closeNodes.push(a);
      const base = a.tier === 0 ? 68 : 96;
      let f = base;
      const sz = detailScale(a.fs, a.detail, a.tier);
      while (f < sz * viewState.DPR * 0.92 && f < 256) f = Math.min(256, f * 2);
      const tile = mapTile(a, f);
      if (tile) {
        a.tile = tile;
        continue;
      }
      // Stay in the atlas path until the high-resolution tile is ready.
      let prior = null;
      for (let prev = base; prev < f; prev *= 2) prior = mapTile(a, prev) || prior;
      a.tile = prior;
      a.vector = !!prior;
      q.push({
        a,
        f,
        rank: a.tier * 10 + sz / 70 - Math.hypot(a.px - viewState.W / 2, a.py - viewState.vY) / viewState.W,
      });
    }
    if (!q.length) return;
    q.sort((a, b) => b.rank - a.rank);
    // A full scan can already consume the budget on large views. Always
    // let the first missing tile through so a stationary cache can settle.
    for (let i = 0; i < q.length; i++) {
      const { a, f } = q[i];
      if (i >= 2 || (i > 0 && performance.now() - t0 >= 0.85)) {
        display.closePending = true;
        break;
      }
      const family = fieldFamily(a.tier);
      a.tile = getGlyph(
        a.n,
        f,
        family ?? face,
        family ? 400 : [400, 500, 600][a.tier],
        tintVerse(a, a.tier === 2 ? paint.current.heading : paint.current.ink),
        0,
        a,
      );
      a.vector = true;
    }
  }

  return { closeNodes, drawClose, getGlyph, prepareClose, printGlyph };
}
