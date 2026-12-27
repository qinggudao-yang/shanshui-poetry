import { required } from '../shared/required.js';
import { patchSheet } from './patch.js';
import { createPaperPattern } from './atmosphere.js';
import { createSmallType } from './small-type.js';

/** @param {Omit<RenderConfig,'winterPass'|'silkTone'|'night'|'pointerState'|'face'|'encoded'|'resting'|'tideRenderer'|'readOpen'>} options */
export function createSoftwareRenderer({
  display, checks, ground, nodes, paint, viewState, preferences, motion, MW, MH, drift, paintTide, live,
}) {
  const g = display.scene.getContext('2d');
  if (!g) throw Error('无法创建画布');
  checks.tech = 'Canvas 2D';
  const paintPaper = createPaperPattern(g, ground);
  // Recolor the alpha atlas only when the ink changes. Per-glyph CSS
  // filters would create thousands of filtered draws on the software path.
  const page = required(display.atlas, 'glyph atlas');
  if (page.mask) throw Error('Expected decoded glyph atlas');
  const ink = required(page.getContext('2d'), '2D context');
  /** @type {Set<AtlasGlyph>} */
  const headings = new Set();
  for (const node of nodes) if (node.tier === 2) for (const glyph of node.gly) headings.add(glyph);
  // Use a prefiltered sheet for small type. Sampling a several-thousand-pixel
  // source at a few pixels per character can cost more than all other passes.
  // Large type keeps its original coordinates and full source resolution.
  const small = document.createElement('canvas');
  small.width = Math.ceil(page.width / 2);
  small.height = Math.ceil(page.height / 2);
  const reduced = required(small.getContext('2d'), '2D context');
  reduced.imageSmoothingQuality = 'high';
  const smallType = createSmallType(nodes, small);
  const still = document.createElement('canvas');
  const plate = required(still.getContext('2d'), '2D context');
  /** @type {ThemeSpec|null} */
  let previous;
  /** @type {number|null} */
  let stamp;
  display.patch = /** @param {Patches} patches */ (patches) => {
    patchSheet(page, patches);
    previous = stamp = null;
    smallType.reset();
  };
  return function () {
    const color = paint.current;
    if (previous !== color) {
      ink.save();
      ink.globalCompositeOperation = 'source-in';
      ink.fillStyle = color.ink;
      ink.fillRect(0, 0, page.width, page.height);
      ink.globalCompositeOperation = 'source-atop';
      ink.fillStyle = color.atlasHeading;
      for (const cell of headings) ink.fillRect(cell.x, cell.y, cell.cell, cell.cell);
      ink.restore();
      reduced.clearRect(0, 0, small.width, small.height);
      reduced.drawImage(page, 0, 0, page.width / 2, page.height / 2);
      smallType.recolor(color.ink);
      stamp = null;
      previous = color;
    }
    g.setTransform(viewState.DPR, 0, 0, viewState.DPR, 0, 0);
    g.fillStyle = paint.current.bg;
    g.fillRect(0, 0, viewState.W, viewState.H);
    if (preferences.atmosphere) paintPaper(color, motion, viewState, MW, MH);
    if (drift.intensity > 0) paintTide(g);
    // Keep water moving without redrawing thousands of stationary glyphs.
    if (
      display.idleFrames >= 3 &&
      stamp === display.cacheStamp &&
      still.width === g.canvas.width &&
      still.height === g.canvas.height
    ) {
      g.drawImage(still, 0, 0, viewState.W, viewState.H);
      return;
    }
    const bake = display.idleFrames >= 2;
    const target = bake ? plate : g;
    if (bake) {
      if (still.width !== g.canvas.width || still.height !== g.canvas.height) {
        still.width = g.canvas.width;
        still.height = g.canvas.height;
      }
      target.setTransform(viewState.DPR, 0, 0, viewState.DPR, 0, 0);
      target.clearRect(0, 0, viewState.W, viewState.H);
    }
    for (let index = 0; index < live.length; index++) {
      const a = live[index];
      if (a.vector || a.alpha < 0.018) continue;
      const low = a.fs * viewState.DPR <= 0.5 * a.gly[0].sz;
      const source = low ? small : page,
        u = low ? 0.5 : 1;
      target.save();
      target.globalAlpha = a.alpha;
      target.translate(a.px, a.py);
      target.rotate(a.rot);
      if (a.tier !== 2 && a.fs * viewState.DPR < 6.2 && smallType.print(target, a)) {
        target.restore();
        continue;
      }
      let at = (-a.fs * (a.gly.length - 1)) / 2;
      for (let f of a.gly) {
        const d = a.fs * f.ratio;
        target.drawImage(
          source,
          f.x * u,
          f.y * u,
          f.cell * u,
          f.cell * u,
          (a.vertical ? 0 : at) - d / 2,
          (a.vertical ? at : 0) - d / 2,
          d,
          d,
        );
        at += a.fs;
      }
      target.restore();
    }
    if (bake) {
      stamp = display.cacheStamp;
      g.drawImage(still, 0, 0, viewState.W, viewState.H);
    } else stamp = null;
    g.globalAlpha = 1;
  };
}
