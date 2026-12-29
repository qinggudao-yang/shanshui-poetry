import { letter } from '../winter/letter.js';
import { chart } from '../edition/overview.js';
import { rgba, T } from '../art/paint.js';
import { updateBar } from './commands.js';
import { setHover } from './hover.js';
import { chartNames, clearDepth, farDepth, mounted } from './depth.js';
import { arrows, coordinates } from './input-state.js';
import { ring } from './layers.js';
import { hitAt, hotspot } from './hits.js';
import { scheduleSave, storeState } from './records.js';
import { $, MH, MW, front, journalState, motion, pointerState, viewState } from './session.js';
import { blend, constrain, projectPoint } from './viewState.js';
import { canvasContext, stroke } from '../art/drawing.js';
import { clamp, ease, hypot, max, sqrt } from '../shared/math.js';

function updatePeek() {
  if (!pointerState.peek) return;
  const p = pointerState.peek,
    x = pointerState.mx < 0 ? viewState.W / 2 : clamp(pointerState.mx, 0, viewState.W),
    y = pointerState.my < 0 ? viewState.vY : clamp(pointerState.my, 0, viewState.H);
  if (p.far) {
    const z = max(3.1, p.cam.z * 2.3);
    motion.dest = {
      z,
      x: p.cam.x + ((x - viewState.W * 0.5) * (1 / p.cam.z - 1 / z)) / viewState.sx,
      y: p.cam.y + ((y - viewState.vY) * (1 / p.cam.z - 1 / z)) / viewState.sy,
    };
    constrain(motion.dest);
  } else {
    motion.dest = { x: p.cam.x, y: p.cam.y, z: 1 };
    p.to =
      pointerState.mx >= 0 && hypot(p.x - x, p.y - y) > 14
        ? {
            x: p.cam.x + (x - viewState.W * 0.5) / viewState.sx,
            y: p.cam.y + (y - viewState.vY) / viewState.sy,
            z: p.cam.z,
          }
        : p.cam;
    constrain(p.to);
  }
}
function unpeek(go = true) {
  if (!pointerState.peek) return;
  motion.dest = { ...(go && pointerState.peek.to ? pointerState.peek.to : pointerState.peek.cam) };
  pointerState.peek = null;
  motion.moveUntil = motion.now + 162;
  updateBar();
  scheduleSave();
}
function scopeRect() {
  if (!pointerState.peek?.to || pointerState.peek.far) return;
  const q = pointerState.peek.to,
    { px: x, py: y } = projectPoint(q.x, q.y),
    w = (MW * viewState.sx * motion.cam.z) / q.z,
    h = (MH * viewState.sy * motion.cam.z) / q.z;
  stroke(0.98, 1);
  canvasContext.ctx.strokeRect(x - w / 2, y - h / 2, w, h);
  canvasContext.ctx.fillStyle = rgba(T.strokeRgb, 0.07);
  canvasContext.ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ring(x, y, 6);
  return true;
}
/** @param {number} x @param {number} y */
const viewWorld = (x, y) => [
  motion.cam.x + (x - viewState.W * 0.5) / viewState.sx / motion.cam.z,
  motion.cam.y + (y - viewState.vY) / viewState.sy / motion.cam.z,
];

function movingKeys() {
  if (!arrows.size || pointerState.mode || pointerState.drag || pointerState.drawing) return;
  const rate = Math.min(0.05, motion.delta) * 0.77;
  motion.dest.x += (((+arrows.has('arrowright') - +arrows.has('arrowleft')) * MW) / motion.dest.z) * rate;
  motion.dest.y += (((+arrows.has('arrowdown') - +arrows.has('arrowup')) * MH) / motion.dest.z) * rate;
  setHover(null);
  pointerState.returnCamera = null;
  motion.moveUntil = motion.now + 140;
  scheduleSave();
}
function toggleWorld() {
  if (pointerState.drawing) return;

  unpeek(false);
  if (farDepth()) return;
  setHover(null);
  if (motion.dest.z > viewState.minimumZoom + 0.01) {
    pointerState.returnCamera = { ...motion.dest };
    motion.dest = { x: motion.dest.x, y: motion.dest.y, z: viewState.minimumZoom };
  } else {
    motion.dest = { x: motion.dest.x, y: motion.dest.y, z: pointerState.returnCamera?.z || 1 };
    pointerState.returnCamera = null;
  }
  constrain(motion.dest);
  motion.moveUntil = motion.now + 195;
  scheduleSave();
}
function togglePen() {
  clearDepth();
  if (pointerState.drawing) finishInk();
  pointerState.inkMode = !pointerState.inkMode;

  pointerState.connect = null;
  setHover(null);
  front.style.cursor = pointerState.inkMode ? 'crosshair' : 'grab';
  updateBar();
}
/** @param {PointerEvent} e */
function penDown(e) {
  if (pointerState.drawing) return true;
  if (!pointerState.inkMode || e.button !== 0 || e.altKey || hitAt(e.clientX, e.clientY)) return false;
  e.preventDefault();
  front.focus({ preventScroll: true });
  front.setPointerCapture(e.pointerId);
  setHover(null);
  motion.dest = { ...motion.cam };
  coordinates(e);
  pointerState.drawing = {
    id: e.pointerId,
    z: motion.cam.z,
    points: [viewWorld(pointerState.mx, pointerState.my)],
  };
  return true;
}
/** @param {PointerEvent} e */
function penMove(e) {
  if (!pointerState.drawing || e.pointerId !== pointerState.drawing.id) return;
  for (let p of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
    const pt = viewWorld(p.clientX, p.clientY),
      last = pointerState.drawing.points.at(-1);
    if (!last || hypot((pt[0] - last[0]) * viewState.sx, (pt[1] - last[1]) * viewState.sy) * motion.cam.z >= 1.6)
      pointerState.drawing.points.push(pt);
  }
}
function finishInk() {
  if (!pointerState.drawing) return;
  journalState.handwriting.push({ z: pointerState.drawing.z, points: pointerState.drawing.points });
  pointerState.drawing = null;
  updateBar();
  storeState();
}
function undoInk() {
  if (pointerState.drawing) {
    pointerState.drawing = null;
    return;
  }
  if (journalState.handwriting.length) {
    journalState.handwriting.pop();
    storeState();
    updateBar();
  }
}
function penLayer() {
  if (!journalState.handwriting.length && !pointerState.drawing) return;
  let drawn = false;
  canvasContext.ctx.save();
  canvasContext.ctx.lineCap = 'round';
  canvasContext.ctx.lineJoin = 'round';
  for (let strokePath of pointerState.drawing
    ? journalState.handwriting.concat(pointerState.drawing)
    : journalState.handwriting) {
    const a = strokePath.points,
      p = a[0],
      { px: x, py: y } = projectPoint(p[0], p[1]),
      s = motion.cam.z / strokePath.z;

    const u = viewState.sx * motion.cam.z,
      v = viewState.sy * motion.cam.z;
    const width = clamp(2.1 * sqrt(s), 1.3, 6);
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const x0 = x + (3 * i - 2 * j) * MW * u,
          y0 = y + (2 * i + 3 * j) * MH * v;
        const padX = viewState.W * s + 15,
          padY = viewState.H * s + 15;
        if (x0 < -padX || x0 > viewState.W + padX || y0 < -padY || y0 > viewState.H + padY) continue;
        canvasContext.ctx.beginPath();
        canvasContext.ctx.moveTo(x0, y0);
        let left = x0, right = x0, top = y0, bottom = y0;
        for (let i = 1; i < a.length; i++) {
          const px = x0 + (a[i][0] - p[0]) * u, py = y0 + (a[i][1] - p[1]) * v;
          left = Math.min(left, px);
          right = Math.max(right, px);
          top = Math.min(top, py);
          bottom = Math.max(bottom, py);
          canvasContext.ctx.lineTo(px, py);
        }
        if (right < -6 || left > viewState.W + 6 || bottom < -6 || top > viewState.H + 6) continue;
        if (a.length === 1) canvasContext.ctx.lineTo(x0 + 1, y0 + 1);
        drawn = true;
        canvasContext.ctx.strokeStyle = rgba(T.bg255, 0.72);
        canvasContext.ctx.lineWidth = width + 2;
        canvasContext.ctx.stroke();
        canvasContext.ctx.strokeStyle = T.pen;
        canvasContext.ctx.lineWidth = width;
        canvasContext.ctx.stroke();
      }
  }
  canvasContext.ctx.restore();
  return drawn;
}
/** @param {NavRect} r @param {number} x @param {number} y */
function navTarget(r, x, y) {
  motion.dest.x = (r.i + clamp((x - r.left) / r.w, 0, 1) * 3) * MW;
  motion.dest.y = (r.j + clamp((y - r.top) / r.h, 0, 1) * 3) * MH;
  setHover(null);
  motion.moveUntil = motion.now + 220;
  scheduleSave();
}
/** @type {{i:number,j:number}|null} */
let atlasFocus = null,
  presence = 0,
  holdMapUntil = 0;
function mapActive() {
  if (letter.run && pointerState.showingMap !== true) return false;
  if (pointerState.showingMap !== null) return pointerState.showingMap;
  const until = Math.max(motion.moveUntil + 1110, holdMapUntil);
  return !mounted() && motion.cam.z >= 1.55 && viewState.W >= 920 && motion.now < until;
}
function navigatorLayer() {
  const pinned = pointerState.showingMap === true;
  const active = mapActive();
  if (
    pointerState.peek ||
    document.body.classList.contains('hideHUD') ||
    (!pinned && (mounted() || pointerState.showingMap === false))
  ) {
    atlasFocus = null;
    presence = 0;
    return;
  }
  const w = pinned ? clamp(viewState.W * 0.16, 190, 270) : clamp(viewState.W * 0.112, 159, 212);
  const h = w * 0.545;
  const left = viewState.W - w - (pinned ? 27 : 42);
  const top = viewState.H - h - (viewState.W <= 1030 && viewState.H > 480 ? 156 : pinned ? 104 : 88);
  const grip = pointerState.drag?.mode === 'nav' ? pointerState.drag.p : null;
  const inside =
    active &&
    pointerState.mx >= left &&
    pointerState.mx < left + w &&
    pointerState.my >= top &&
    pointerState.my < top + h;
  // Once the reader stops moving, give those letters their screen back.
  // A manually pinned map or a gesture on the map always takes priority.
  if (inside || grip) holdMapUntil = motion.now + 390;
  const amount = pinned || grip || inside ? 1 : ease((motion.cam.z - 1.55) / 0.32);
  presence = blend(presence, active ? amount : 0, active ? 18 : 12);
  if (presence < 0.004) {
    atlasFocus = null;
    return;
  }
  // Freeze the chart under the pointer so the exact place seen under it
  // remains the target while clicking or scrubbing. Ease back on departure.
  const i = motion.cam.x / MW - 1.5,
    j = motion.cam.y / MH - 1.5;
  if (!atlasFocus) atlasFocus = { i, j };
  if (grip && 'i' in grip) {
    atlasFocus.i = grip.i;
    atlasFocus.j = grip.j;
  } else if (!inside) {
    for (const [key, value] of /** @type {const} */ ([['i', i], ['j', j]])) {
      const gap = Math.abs(value - atlasFocus[key]);
      atlasFocus[key] = gap > 1.5 || gap < 0.001 ? value : blend(atlasFocus[key], value, 22);
    }
  }
  const r = { w, h, left, top, i: Math.round(atlasFocus.i * w) / w, j: Math.round(atlasFocus.j * h) / h };
  chart(canvasContext.ctx, r, chartNames, pinned, presence);
  if (active && (pinned || presence > 0.45))
    hotspot(left + w * 0.5, top + h * 0.5, w, h, 'nav', null, r, () =>
      navTarget(r, pointerState.mx, pointerState.my),
    );
  return true;
}
function paintStatus() {
  $('pen').classList.toggle('on', pointerState.inkMode);
  $('pen').setAttribute('aria-pressed', String(pointerState.inkMode));
  $('undo').hidden = !pointerState.inkMode && !journalState.handwriting.length;
  $('undo').disabled = !journalState.handwriting.length;
  $('map').classList.toggle('on', mapActive());
}

export {
  finishInk,
  mapActive,
  movingKeys,
  navTarget,
  navigatorLayer,
  paintStatus,
  penDown,
  penLayer,
  penMove,
  scopeRect,
  togglePen,
  toggleWorld,
  undoInk,
  unpeek,
  updatePeek,
};
