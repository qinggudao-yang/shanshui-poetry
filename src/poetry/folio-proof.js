import { inkSlot } from '../press/composition.js';
import { T } from '../art/paint.js';
import { display, preferences } from '../app/session.js';
import { canvasContext } from '../art/drawing.js';
import { max, min } from '../shared/math.js';

// At most two compact proofs, one for each side of a spread. The plan
// already keys orientation, typefaces, scale and line breaking. Positions
// and opacity belong to the parent transform, never to the bitmap.
/**
 * @typedef {Rect & {canvas:HTMLCanvasElement, plan:ReadingPlan, scene:PoemScene, theme:ThemeSpec,
 * scale:number, offset:number, fonts:number, headingFont:string, bylineFont:string,
 * markedUnit:number, sites:ProofSite[]}} TransitProof
 */
/** @type {(TransitProof|null)[]} */
const proofs = [null, null];

/** @param {PoemScene} f @param {ReadingPlan} plan @param {InkSlot[]|null} slots @param {boolean} left @param {(scene:PoemScene,plan:ReadingPlan)=>void} compactPoem */
function transitProof(f, plan, slots, left, compactPoem) {
  const scale = display.transitFont;
  if (!scale || f.mask || f.transfer || f.offset !== f.target ||
      (f.entry && f.entry.progress < 1 && (f.entry.source || f.entry.unfold))) return null;
  // Compact pages have independently animated headings and sliding lines.
  // Use their individual moving glyphs until those motions are finished.
  if (!slots && f.entry && f.entry.progress < 1) return null;
  const side = left ? 1 : 0;
  const prior = proofs[side];
  const { headingFont, bylineFont } = preferences;
  if (prior && prior.plan === plan && prior.scene === f && prior.theme === T &&
      prior.scale === scale && prior.offset === f.offset && (slots || (prior.headingFont === headingFont &&
        prior.bylineFont === bylineFont && prior.markedUnit === f.markedUnit)) &&
      prior.fonts === display.fontRevision) return prior;
  let x = Infinity, y = Infinity, right = -Infinity, bottom = -Infinity;
  if (!slots) {
    x = min(-203, plan.left - plan.size);
    y = min(-297, plan.top - plan.size);
    right = max(203, plan.right + plan.size);
    bottom = max(114, plan.bottom + plan.size);
  }
  for (const c of slots ?? []) {
    // hw/hh already include half a type square. Only the trailing edge
    // needs the extra room for a hanging punctuation mark.
    const pad = c.size * 0.4 + 2, hang = c.end ? c.size * 0.48 : 0;
    x = min(x, c.x - c.hw - pad - (c.join || 0));
    y = min(y, c.y - c.hh - pad);
    right = max(right, c.x + c.hw + pad + (plan.vertical ? 0 : hang));
    bottom = max(bottom, c.y + c.hh + pad + (plan.vertical ? hang : 0));
  }
  const w = Math.ceil((right - x) * scale), h = Math.ceil((bottom - y) * scale);
  if (!(w > 0 && h > 0) || w * h > 4e6) return null;
  const canvas = prior?.canvas ?? document.createElement('canvas');
  const reusePixels = canvas.width === w && canvas.height === h;
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const g = canvas.getContext('2d');
  if (!g) return null;
  // A resize clears the backing store and resets the transform already.
  if (reusePixels) {
    g.resetTransform();
    g.clearRect(0, 0, w, h);
  }
  g.setTransform(scale, 0, 0, scale, -x * scale, -y * scale);
  g.lineJoin = g.lineCap = 'round';
  /** @type {ProofSite[]} */
  const sites = [];
  if (slots) {
    for (const c of slots) inkSlot(g, c, plan.vertical);
  } else {
    const screen = canvasContext.ctx;
    try {
      f.proofSites = sites;
      canvasContext.ctx = g;
      display.transitFont = 0;
      compactPoem(f, plan);
    } finally {
      display.transitFont = scale;
      canvasContext.ctx = screen;
      f.proofSites = null;
    }
  }
  const proof = { canvas, x, y, w: w / scale, h: h / scale, plan, scene: f, theme: T,
    scale, offset: f.offset, fonts: display.fontRevision, headingFont, bylineFont, markedUnit: f.markedUnit, sites };
  proofs[side] = proof;
  return proof;
}

export { transitProof };
