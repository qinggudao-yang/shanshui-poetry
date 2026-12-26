import { required } from '../shared/required.js';
import { THEMES } from '../theme/registry.js';
import { canvasContext } from '../art/drawing.js';
import { rgba, T } from '../art/paint.js';
import { viewState } from '../app/session.js';
import { isNarrowViewport } from '../shared/geometry.js';
import { sin, TAU } from '../shared/math.js';

// Only the pigment is baked in. Both page scale and the slow pulse of
// the sky remain continuous, even while the user opens a second leaf.
/** @type {Map<string,HTMLCanvasElement>} */
const glazes = new Map();
/** @param {string} color */
function glaze(color) {
  const cached = glazes.get(color);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 180;
  const g = required(canvas.getContext('2d'), '2D context');
  g.setTransform(160, 0, 0, 90, 160, 90);
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  grad.addColorStop(0, rgba(color, 1));
  grad.addColorStop(0.36, rgba(color, 0.62));
  grad.addColorStop(0.68, rgba(color, 0.22));
  grad.addColorStop(1, rgba(color, 0));
  g.fillStyle = grad;
  g.fillRect(-1, -1, 2, 2);
  glazes.set(color, canvas);
  return canvas;
}

export function warmPageArt() {
  glaze(T.spotRgb);
  const { narrowGlazes, skyGlazes } = THEMES[T.id];
  const narrow = isNarrowViewport(viewState.W, viewState.H);
  for (const layer of narrow ? narrowGlazes : skyGlazes) glaze(layer[4]);
  // Leave box unset until the real basin, reserve and plate are available.
  prepareEdges({ width: viewState.W, height: viewState.H, narrow });
  if (!current.box) {
    // Touch the backing store even on canvases that allocate on first draw.
    current.g.fillRect(0, 0, 1, 1);
    current.g.clearRect(0, 0, 1, 1);
  }
}

/** @param {number} x @param {number} y @param {number} rx @param {number} ry @param {number} strength */
export function folioVeil(x, y, rx, ry, strength) {
  const g = canvasContext.ctx,
    alpha = g.globalAlpha;
  g.globalAlpha = alpha * strength * T.veil;
  g.drawImage(glaze(T.spotRgb), x - rx, y - ry, 2 * rx, 2 * ry);
  g.globalAlpha = alpha;
}

/** @type {WeakMap<ReadingScene,{theme:ThemeSpec,narrow:boolean,id:number,layers:ReturnType<typeof skyLayers>}>} */
const skies = new WeakMap();
/** @param {boolean} narrow */
function skyLayers(narrow) {
  /** @type {(Rect & {canvas:HTMLCanvasElement,strength:number,drift:number,pulse:number})[]} */
  const layers = [];
  /** @param {number} x @param {number} y @param {number} w @param {number} h @param {string} color @param {number} strength */
  function bloom(x, y, w, h, color, strength, drift = 0, pulse = 0) {
    layers.push({ canvas: glaze(color), x: x - w, y: y - h, w: 2 * w, h: 2 * h, strength, drift, pulse });
  }
  const { narrowGlazes, skyGlazes } = THEMES[T.id];
  for (const layer of narrow ? narrowGlazes : skyGlazes) bloom(...layer);
  return layers;
}

/** @param {ReadingScene} f @param {boolean} narrow @param {number} t */
export function skyWash(f, narrow, t) {
  let sky = skies.get(f);
  if (!sky || sky.theme !== T || sky.narrow !== narrow || sky.id !== f.a.id) {
    sky = { theme: T, narrow, id: f.a.id, layers: skyLayers(narrow) };
    skies.set(f, sky);
  }
  const breath = sin(t * (T.light ? 0.09 : 0.13) + sky.id * 2.39996);
  const g = canvasContext.ctx,
    alpha = g.globalAlpha;
  for (const layer of sky.layers) {
    g.globalAlpha = alpha * (layer.strength + layer.pulse * breath);
    g.drawImage(layer.canvas, layer.x + layer.drift * breath, layer.y, layer.w, layer.h);
  }
  g.globalAlpha = alpha;
}

/** @type {{dx:number,dy:number,color:string,grad:CanvasGradient}} */
let accent;
/** @param {number} x @param {number} y @param {number} dx @param {number} dy */
export function lineAccent(x, y, dx, dy) {
  const g = canvasContext.ctx;
  g.save();
  g.translate(x, y);
  if (!accent || accent.dx !== dx || accent.dy !== dy || accent.color !== T.sealRgb) {
    const grad = g.createLinearGradient(0, 0, dx, dy);
    grad.addColorStop(0, rgba(T.sealRgb, 0.02));
    grad.addColorStop(0.17, rgba(T.sealRgb, 0.52));
    grad.addColorStop(0.73, rgba(T.sealRgb, 0.38));
    grad.addColorStop(1, rgba(T.sealRgb, 0.01));
    accent = { dx, dy, color: T.sealRgb, grad };
  }
  g.strokeStyle = accent.grad;
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(dx, dy);
  g.stroke();
  g.restore();
}

// Gradients live in ribbon-local coordinates. Both opposite edges use the
// same three inks, even when the basin moves or the page opens.
/** @param {DrawContext} g @param {number} length @param {number} gain @param {boolean} side */
function ribbonInks(g, length, gain, side) {
  const [ink, mineral] = T.edgeColors;
  const stops = side
    ? [[0, 0], [0.14, 0.02], [0.4, 0.43], [0.54, 0.07], [0.76, 0.34], [0.94, 0], [1, 0]]
    : [[0, 0.03], [0.18, 0.56], [0.33, 0.14], [0.54, 0], [0.76, 0.43], [0.94, 0.17], [1, 0]];
  /** @param {string} color @param {number} weight */
  function strand(color, weight) {
    const gradient = g.createLinearGradient(0, 0, length, 0);
    for (const [u, a] of stops) gradient.addColorStop(u, rgba(color, a * gain * weight));
    return gradient;
  }
  return { gain, ink: strand(ink, 0.39), gold: strand(mineral, 0.39), center: strand(mineral, 0.79) };
}

/** @type {EdgeLayer} */
let current;
/** @typedef {ReturnType<typeof edgeLayer> & {box?:ReadingBox,time:number}} EdgeLayer */
/** @typedef {Pick<ReadingBox, 'width'|'height'|'narrow'>} EdgeViewport */
/** @param {EdgeViewport} b @param {number} dpr */
function edgeLayer(b, dpr) {
  const { width, height, narrow } = b;
  /** @type {HTMLCanvasElement} */
  const canvas = current?.canvas ?? document.createElement('canvas');
  const w = Math.ceil(width * dpr), h = Math.ceil(height * dpr);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const g = required(canvas.getContext('2d'), '2D context');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const [, mineral] = T.edgeColors;
  const dust = Array.from({ length: 12 }, (_, i) => rgba(mineral, T.edgeDust * (i + 0.5) / 12));
  return {
    canvas, g, width, height, narrow, dpr, theme: T, dust, time: 0,
    horizontal: ribbonInks(g, width, narrow ? 0.64 : 0.87, false),
    vertical: narrow ? null : ribbonInks(g, height, 0.56, true),
  };
}

/** @param {EdgeViewport} b */
function prepareEdges(b) {
  const dpr = Math.min(viewState.DPR, 1);
  if (!current || current.theme !== T || current.narrow !== b.narrow || current.dpr !== dpr ||
      current.width !== b.width || current.height !== b.height) current = edgeLayer(b, dpr);
}

/** @param {number[]} a @param {number[]} b */
function sameRect(a, b) {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];
}

/** @param {ReadingBox} b @param {number} time */
export function edgeCurrent(b, time) {
  if (b.open < 0.08) return;
  prepareEdges(b);
  const last = current.box;
  if (!last || (b.open >= 0.999 && (time < current.time || time - current.time >= 0.14)) ||
      last.basinX !== b.basinX || last.basinY !== b.basinY ||
      !sameRect(last.reserve, b.reserve) || !sameRect(last.plate, b.plate)) {
    paintCurrent(current, b, time);
    current.box = b;
    current.time = time;
  }
  const { canvas, dpr } = current;
  const ctx = canvasContext.ctx;
  ctx.save();
  ctx.globalAlpha *= b.open;
  ctx.drawImage(canvas, 0, 0, canvas.width / dpr, canvas.height / dpr);
  ctx.restore();
}

// Strands of the outer current skim the clean edge of a leaf. Their turns
// follow the open basin, keeping gold dust well outside the type and plate.
/** @param {EdgeLayer} layer @param {ReadingBox} b @param {number} time */
function paintCurrent(layer, b, time) {
  const { g, canvas, dpr, dust } = layer;
  const { width: w, height: h, reserve: r, plate: p } = b;
  g.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
  g.save();
  g.globalAlpha = T.light ? 0.77 : 0.94;
  /** @param {number} length @param {number} room @param {number} phase */
  function ribbon(length, room, phase, side = false) {
    if (room < 20) return;
    const depth = Math.min(room - 5, length * 0.14);
    const strands = b.narrow || side ? 2 : 4;
    const colors = side && layer.vertical ? layer.vertical : layer.horizontal;
    const gain = colors.gain;
    /** @param {number} t @param {number} i */
    const height = (t, i) =>
      depth *
      (0.43 +
        0.2 * sin(8 * t + phase) +
        0.14 * sin(21 * t + phase * 0.7) +
        0.04 * sin(time * 0.32 + 15 * t) +
        i * (0.024 + 0.026 * sin(20 * t + phase + i * 0.35 + time * 0.08)));
    for (let i = -strands; i <= strands; i++) {
      g.strokeStyle = i === 0 ? colors.center : i % 3 ? colors.ink : colors.gold;
      g.lineWidth = i === 0 ? 0.96 : 0.58;
      g.beginPath();
      for (let j = 0; j <= 136; j++) g.lineTo((length * j) / 136, height(j / 136, i));
      g.stroke();
    }
    /** @type {Path2D[]} */
    const flecks = [];
    for (let j = 0; j < 64; j++) {
      const t = (j * 0.61803 + time * 0.006) % 1;
      const a = (0.5 + 0.5 * sin(j * 11.42 + phase + time * 0.48)) * Math.sin(Math.PI * t) * gain;
      const y = height(t, (j % 7) - 3) + Math.sin(j * 4.7) * a * depth * 0.09;
      const path = (flecks[Math.floor(a * dust.length)] ??= new Path2D());
      const x = length * t, rx = 0.4 + 0.82 * a;
      path.moveTo(x + rx, y);
      path.ellipse(x, y, rx, 0.35 + 0.56 * a, 0, 0, TAU);
    }
    for (let i = 0; i < flecks.length; i++) {
      if (!flecks[i]) continue;
      g.fillStyle = dust[i];
      g.fill(flecks[i]);
    }
  }
  const phase = 1.8 * sin(b.basinX * 0.014 + b.basinY * 0.012);
  ribbon(w, Math.min(r[1], p[1]), 0.3 + b.basinX / w + phase);
  g.translate(w, h);
  g.scale(-1, -1);
  ribbon(w, h - Math.max(r[3], p[3]), 3.7 + b.basinY / h - phase * 0.75);
  if (!b.narrow) {
    g.rotate(Math.PI / 2);
    g.scale(1, -1);
    ribbon(h, w - Math.max(r[2], p[2]), 3.12 + phase, true);
    g.translate(h, w);
    g.scale(-1, -1);
    ribbon(h, Math.min(r[0], p[0]), 1.09 - phase, true);
  }
  g.restore();
}
