import { required } from '../shared/required.js';
import { createRevision } from '../shared/revision.js';
import { harbour, flamePower } from '../winter/letter.js';
import { T, rgba } from '../art/paint.js';
import { deep, topScene } from '../app/depth-state.js';
import { loop, motion, pointerState, preferences, viewState } from '../app/session.js';
import { canvasContext } from '../art/drawing.js';
import { carvePlate } from '../art/river-print.js';
import { motifFor } from './motif.js';
import { adjacent } from './catalogue.js';
import { domains } from './library.js';
import { activeSheet } from '../press/composition.js';
import { PLATE_SOURCE } from 'edition';
import { ease, max, min, sin, rng, TAU } from '../shared/math.js';

/** @type {Map<number,PrintedPlate>} */
const prints = new Map();
/** @param {PageNode} a @param {ReadingPlan|null|undefined} plan @param {boolean} narrow */
function signature(a, plan, narrow) {
  // The engraving is independent of type size and orientation. Only a change
  // from a leaf to a scrolling roll requires another block to be cut.
  if (a.l === 2) return 'shelf';
  if ((plan || activeSheet(a)).limit <= 0) return 'leaf';
  return narrow ? 'inlet' : 'roll';
}

/** @param {PageNode} a @param {ReadingPlan|null|undefined} plan @param {boolean} narrow */
function plateSpec(a, plan, narrow) {
  let seed = 0x21a941;
  for (const c of a.uid) seed = (Math.imul(seed, 131) + (c.codePointAt(0) ?? 0)) >>> 0;
  const layoutSig = signature(a, plan, narrow);
  return { seed, layoutSig, ...motifFor(a, layoutSig === 'roll' || layoutSig === 'inlet' ? 1 : 0) };
}

function platePalette() {
  return { id: T.id, light: T.light, spotRgb: T.spotRgb };
}

/** @type {Worker|null} */
let pressWorker;
/** @type {string|null} */
let pressURL;
/** @type {{id:number,seq:number,layoutSig:string,at:number}|null} */
let pressBusy = null;
let pressFailed = false;
/** @type {Map<number,PlateSpec>} */
const pressQueue = new Map();
const neighborRevision = createRevision();
let neighborWarmKey = 0;

/** @param {number} id @param {CarvedPlate} p @param {HTMLCanvasElement|ImageBitmap} canvas */
function filePrint(id, p, canvas) {
  if (prints.size >= 7 && !prints.has(id)) {
    const drop = [...prints.keys()].find((k) => k !== deep.pair?.a.id && k !== topScene()?.a.id);
    if (drop != null) {
      prints.get(drop)?.canvas.close?.();
      prints.delete(drop);
    }
  }
  const existing = prints.get(id);
  if (existing && existing.canvas !== canvas) existing.canvas?.close?.();
  prints.set(id, Object.assign(p, { canvas, generation: pressSeq, arrival: motion.now || performance.now() }));
}

function noPress() {
  pressFailed = true;
  pressBusy = null;
  pressQueue.clear();
  if (pressWorker) pressWorker.terminate();
  if (pressURL) URL.revokeObjectURL(pressURL);
  pressWorker = pressURL = null;
  loop.wake();
}

function setupPress() {
  if (typeof OffscreenCanvas === 'undefined' || typeof Worker === 'undefined') {
    noPress();
    return;
  }
  try {
    const source = PLATE_SOURCE;
    pressURL = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
    pressWorker = new Worker(pressURL);
    /** @type {(event:MessageEvent<PlateResponse>)=>void} */
    pressWorker.onmessage = ({ data: { id, seq, p, bitmap } }) => {
      if (seq === pressSeq) {
        filePrint(id, p, bitmap);
        loop.wake();
      } else bitmap.close?.();
      pressBusy = null;
      startPlate();
    };
    pressWorker.onerror = noPress;
  } catch (e) {
    noPress();
  }
}

function startPlate() {
  if (pressBusy || pressFailed || !pressQueue.size) return;
  const [id, p] = required([...pressQueue].at(-1), 'queued plate');
  pressQueue.delete(id);
  pressBusy = { id, seq: pressSeq, layoutSig: p.layoutSig, at: motion.now };
  try {
    if (!pressWorker) return noPress();
    pressWorker.postMessage({ id, seq: pressSeq, p, pal: platePalette() });
  } catch (e) {
    noPress();
  }
}

/** @param {PageNode|null} a @param {ReadingPlan|null} [plan] */
function requestPlate(a, plan, narrow = false) {
  if (!a) return;
  const spec = plateSpec(a, plan, narrow);
  const existing = prints.get(a.id);
  if (existing && existing.layoutSig === spec.layoutSig) return;
  if (existing && existing.layoutSig !== spec.layoutSig) {
    existing.canvas?.close?.();
    prints.delete(a.id);
  }
  if (pressFailed) return;
  if (pressBusy?.seq === pressSeq && pressBusy?.id === a.id && pressBusy?.layoutSig === spec.layoutSig) return;
  if (pressQueue.get(a.id)?.layoutSig === spec.layoutSig) return;
  if (pressQueue.size > 2) pressQueue.delete(required(pressQueue.keys().next().value, 'queued plate'));
  pressQueue.set(a.id, spec);
  startPlate();
}

/** @param {PageNode} a @param {ReadingPlan|null} plan */
function woodblock(a, plan, narrow = false) {
  const sig = signature(a, plan, narrow);
  const cached = prints.get(a.id);
  if (cached && cached.layoutSig === sig) return cached;
  if (cached && cached.layoutSig !== sig) {
    cached.canvas?.close?.();
    prints.delete(a.id);
  }
  if (pressBusy && motion.now - pressBusy.at > 5000) noPress();
  if (!pressFailed) {
    requestPlate(a, plan, narrow);
    return null;
  }
  const canvas = document.createElement('canvas');
  const spec = plateSpec(a, plan, narrow);
  filePrint(a.id, carvePlate(spec, canvas, platePalette()), canvas);
  return prints.get(a.id);
}

export let pressSeq = 0;
export function resetPlates() {
  pressSeq++;
  for (const p of prints.values()) p.canvas?.close?.();
  prints.clear();
  pressQueue.clear();
}

/** @param {PageNode} a @param {boolean} narrow */
function warmNeighbors(a, narrow) {
  const scene = topScene();
  if (!scene || scene.a !== a || (deep.box?.open ?? 0) < 0.999 || scene.entry?.closing || pointerState.drag) return;
  const key = neighborRevision(a.id, pressSeq, narrow);
  if (neighborWarmKey === key) return;
  neighborWarmKey = key;
  const warm = () => {
    const siblings = a.l === 2 ? domains : a.p.k;
    for (const direction of [-1, 1]) {
      const next = adjacent(siblings, a, direction, a.l === 2 ? null : deep.pair?.a);
      if (next) requestPlate(next, null, narrow);
    }
  };
  if (typeof window.requestIdleCallback === 'function') requestIdleCallback(warm, { timeout: 900 });
  else setTimeout(warm, 180);
}

// Lay out the complete block in page units. The same matrix positions both
// the transferred bitmap and F8's moving flame, including portrait and pairs.
/** @param {PrintedPlate} p @param {ReadingPlan|null} plan @param {boolean} narrow */
function placement(p, plan, narrow) {
  const { x, y, u } = required(deep.box, 'reading box');
  const leftEdge = -x / u,
    lower = (viewState.H - y) / u;
  const roll = p.motif === 'scroll-folio';
  if (narrow) {
    if (roll) {
      const top = min(251, max(138, (plan?.bottom ?? 190) + 43));
      const k = min(0.63, (viewState.W - 24) / u / p.w, (282 - top) / p.h);
      return { x: (-p.w * k) / 2, y: top, k };
    }
    const top = max(64, (plan?.bottom ?? 85) + 12);
    const end = 273;
    const k = min(0.65, (viewState.W - 28) / u / p.w, (end - top) / p.h);
    return { x: (-p.w * k) / 2, y: top, k };
  }
  if (roll) {
    const k = min(0.99, (viewState.W - 86) / u / p.w, (lower - 265) / p.h);
    return { x: (-p.w * k) / 2, y: 267, k: max(0.42, k) };
  }
  const left = max(-822, leftEdge + 103);
  const right = min(-65, (plan?.left ?? -350) - 22);
  // The fine wash to the right of a bridge stays below the short final column.
  const garden = p.motif === 'garden-pavilion' && plan?.vertical && !plan.limit;
  // The edge of a sparse final column can hang over mist, never over a roof.
  const clear =
    garden && plan.runs?.every((c) => c.x > plan.left + 105 || c.y + ((c.len + 1) * (plan.pitch ?? 0)) / 2 < 108);
  const k = max(0.28, min(1.06, (right - left) / (clear ? 440 : p.w)));
  return { x: left, y: min(garden ? 349 : 323, lower - 40) - p.h * k, k };
}

// A plate lives for one palette. Keep its seeded weather and reflection
// parameters with the bitmap so only their phases move from frame to frame.
/** @param {DrawContext} g @param {number} seed */
function rainField(g, seed) {
  const rd = rng(seed);
  const wash = g.createRadialGradient(287, 152, 8, 287, 152, 294);
  const tint = T.light ? '61,106,120' : '164,192,216';
  wash.addColorStop(0, rgba(tint, 0.27));
  wash.addColorStop(0.64, rgba(tint, 0.14));
  wash.addColorStop(1, rgba(tint, 0));
  const drops = Array.from({ length: 241 }, () => ({
    x: rd() * 574, start: rd(), speed: 0.26 + rd() * 0.11, length: 6 + rd() * 17,
  }));
  return { drops, wash };
}

/** @param {number} seed @param {number} k */
function reflections(seed, k) {
  const rd = rng(seed ^ 313);
  return Array.from({ length: 28 }, () => {
    const d = rd();
    return {
      color: rgba('233,165,78', (0.36 + rd() * 0.57) * (1 - d)),
      x: (rd() - 0.5) * (5 + d * 13),
      y: 18 * k + d * 39,
      w: 0.68 + rd() * 4,
    };
  });
}

/** @param {DrawContext} g @param {PrintedPlate} p @param {boolean} invited */
function accents(g, p, invited) {
  const t = preferences.paused ? 0 : motion.clock;
  if (p.rain && p.motif !== 'scroll-folio' && p.motif !== 'shizhuzhai-sprig') {
    const { drops, wash } = (p.weather ??= rainField(g, p.seed));
    g.save();
    g.fillStyle = wash;
    g.transform(1, 0, -0.23, 1, 54, 0);
    g.beginPath();
    for (const drop of drops) {
      const phase = (drop.start + t * drop.speed) % 1;
      g.rect(drop.x, -29 + phase * 330, 0.67, sin(phase * Math.PI) * drop.length);
    }
    g.fill();
    g.restore();
  }
  if (!p.lampPos) return;
  const { x, y, k } = p.lampPos;
  if (invited) harbour(x, y);
  const v = invited ? flamePower() : 1;
  g.save();
  g.translate(x, y);
  g.globalAlpha *= v * (0.91 + 0.09 * sin(t * 4.2));
  g.fillStyle = 'rgba(245,166,79,0.055)';
  g.beginPath();
  g.ellipse(0, 0, 6.2, 6.5, 0, 0, TAU);
  g.fill();
  g.fillStyle = 'rgba(245,166,79,0.105)';
  g.beginPath();
  g.ellipse(0, 0, 3.55, 3.8, 0, 0, TAU);
  g.fill();
  g.fillStyle = T.light ? '#b45c29' : '#ffb451';
  g.beginPath();
  g.ellipse(0, 0, 1.58, 1.8, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#ffdb8a';
  g.fillRect(-0.63, -0.94, 1.26, 1.88);
  const glints = (p.glints ??= reflections(p.seed, k));
  for (let i = 0; i < glints.length; i++) {
    const ray = glints[i];
    g.fillStyle = ray.color;
    g.fillRect(ray.x + sin(i + t * 1.5), ray.y, ray.w, 0.68);
  }
  g.restore();
}

/** @param {PageNode} a @param {ReadingPlan|null} plan */
function landscapeAt(a, plan, narrow = false, alpha = 1) {
  const p = woodblock(a, plan, narrow);
  if (!p) return;
  const amount = preferences.paused ? 1 : min(deep.box?.relief ?? 1, ease((motion.now - p.arrival) / 250));
  if (amount <= 0) return;
  const g = canvasContext.ctx;
  const pos = placement(p, plan, narrow);
  p.placement = pos;
  g.save();
  g.translate(pos.x, pos.y);
  g.scale(pos.k, pos.k);
  g.globalAlpha *= alpha * amount;
  g.drawImage(p.canvas, 0, 0, p.w, p.h);
  accents(g, p, a.l === 1 && a.n === '问刘十九' && a.p?.n === '白居易' && topScene()?.a === a);
  g.restore();
  if ((deep.box?.open ?? 0) >= 0.999 && !topScene()?.entry?.closing) warmNeighbors(a, narrow);
}

export { landscapeAt, pressFailed, prints, requestPlate, setupPress };
