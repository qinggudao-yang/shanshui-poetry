import { hitAt, hotspot } from './hits.js';
import { invalidateInk } from './invalidation.js';
import { T } from '../art/paint.js';
import { mark, startLink, updateBar } from './commands.js';
import { chime, toast } from './feedback.js';
import { enterNode } from './depth.js';
import { ring, wire } from './layers.js';
import { scheduleSave } from './records.js';
import { journalState, motion, pointerState, preferences, viewState } from './session.js';
import { canvasContext, disc, line, stroke } from '../art/drawing.js';
import { N, cue, lineage } from '../edition/library.js';
import { SONG, UI, txt } from '../edition/typography.js';
import { PI, clamp, cos, ease, min, mix, sin } from '../shared/math.js';

const pinLimit = 6;
/** @param {WorldNode[]} nodes */
export function missingSlots(nodes) {
  const occupied = new Set(journalState.floats.map((p) => p.a));
  for (const a of nodes) occupied.add(a);
  return Math.max(0, occupied.size - pinLimit);
}
function pinSize() {
  return { w: min(282, viewState.W - 34), h: 130 };
}
/** @param {Pin} p */
function boundPin(p) {
  const { w, h } = pinSize();
  p.x = clamp(p.x, w / 2 + 7, viewState.W - w / 2 - 7);
  p.y = clamp(p.y, h / 2 + 55, viewState.H - h / 2 - 49);
  return p;
}
function freeSlot() {
  const wid = pinSize().w;
  for (let idx = 0; idx < pinLimit; idx++) {
    let x = idx % 2 ? viewState.W - wid * 0.56 - 16 : wid * 0.56 + 16;
    let y = Math.max(123, viewState.H * 0.205) + Math.floor(idx / 2) * 146;
    if (viewState.W < 730) {
      x = viewState.W / 2;
      y = 128 + idx * 136;
    }
    if (idx === pinLimit - 1 || !journalState.floats.some((r) => Math.abs(r.x - x) < wid && Math.abs(r.y - y) < 132)) return { x, y };
  }
  return { x: viewState.W / 2, y: viewState.H / 2 };
}
/** @param {WorldNode} a @param {number} [x] @param {number} [y] */
function pin(a, x, y, boot = false) {
  let p = journalState.floats.find((r) => r.a === a);
  if (!p) {
    if (journalState.floats.length >= pinLimit) {
      toast('对照已满');
      return;
    }
    if (x == null || y == null) ({ x, y } = freeSlot());
    p = { a, x, y, ox: a.px, oy: a.py, t: boot ? -9999 : motion.now };
    invalidateInk();
    journalState.floats.push(p);
  } else if (x != null && y != null) {
    p.x = x;
    p.y = y;
  } else if (!boot) {
    toast('已在对照中');
  }
  boundPin(p);
  if (!boot) {
    chime(a, true);
    scheduleSave();
    updateBar();
  }
  return p;
}
/** @param {Pin} p */
function dismiss(p) {
  invalidateInk();
  journalState.floats = journalState.floats.filter((q) => q !== p);
  if (pointerState.connect === p.a) pointerState.connect = null;
  scheduleSave();
  updateBar();
}
/** @param {string} s @param {number} x @param {number} y @param {number} w @param {number} size @param {number} lh @param {number} alpha @param {number} [limit] @param {CanvasTextAlign} [align] */
function paragraph(s, x, y, w, size, lh, alpha, limit = 3, align = 'left') {
  canvasContext.ctx.save();
  canvasContext.ctx.font = '400 ' + size + 'px ' + UI;
  let line = '',
    lines = [];
  for (let ch of s) {
    if (canvasContext.ctx.measureText(line + ch).width > w && !'，。？、：'.includes(ch)) {
      lines.push(line);
      line = ch;
    } else line += ch;
  }
  if (line) lines.push(line);
  for (let i = 0; i < min(lines.length, limit); i++)
    txt(lines[i], x, y + i * lh, size, alpha, UI, 400, align);
  canvasContext.ctx.restore();
  return lines.length;
}
/** @param {number} x @param {number} y @param {boolean} on */
function star(x, y, on) {
  canvasContext.ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    let u = (i * PI) / 5 - PI / 2,
      r = i % 2 ? 3.65 : 8.1;
    canvasContext.ctx.lineTo(x + cos(u) * r, y + sin(u) * r);
  }
  canvasContext.ctx.closePath();
  stroke(0.9, 1, on ? T.sealRgb : T.strokeRgb);
  if (on) {
    canvasContext.ctx.fillStyle = T.seal;
    canvasContext.ctx.fill();
  } else canvasContext.ctx.stroke();
}
/** @param {Pin} p */
function drawPin(p, loose = false) {
  let { w, h } = pinSize(),
    a = p.a,
    t = loose || preferences.paused ? 1 : ease((motion.now - p.t) / 390);
  let x = mix(p.ox, p.x, t),
    y = mix(p.oy, p.y, t) - sin(t * PI) * 43;
  canvasContext.ctx.save();
  wire(a.px, a.py, x, y, 0.75, 1.23);
  ring(a.px, a.py, min(21, a.fs * 0.68 + 3), 0.7);
  canvasContext.ctx.translate(x, y);
  canvasContext.ctx.scale(0.48 + 0.52 * t, 0.48 + 0.52 * t);
  canvasContext.ctx.globalAlpha = 0.25 + 0.75 * t;
  canvasContext.ctx.fillStyle = T.cardCanvas;
  canvasContext.ctx.shadowBlur = 26;
  canvasContext.ctx.shadowOffsetY = 10;
  canvasContext.ctx.shadowColor = T.shadowCanvas;
  canvasContext.ctx.fillRect(-w / 2, -h / 2, w, h);
  canvasContext.ctx.shadowBlur = 0;
  canvasContext.ctx.shadowOffsetY = 0;
  stroke(0.39, 0.8);
  canvasContext.ctx.strokeRect(-w / 2, -h / 2, w, h);
  stroke(0.93, 1.6);
  canvasContext.ctx.beginPath();
  line(-w / 2, -h / 2, -w / 2 + 32, -h / 2);
  canvasContext.ctx.stroke();
  txt(lineage(a), -w / 2 + 17, -43, 11, 0.75, UI, 400, 'left');
  txt(a.n, -w / 2 + 16, -10, min(24, (w - 35) / a.n.length), 1, SONG, 600, 'left');
  paragraph(cue(a), -w / 2 + 17, 22, w - 36, 12.6, 19, 0.82, 2);
  const end = w / 2 - 18;
  stroke(0.86, 1.2);
  canvasContext.ctx.beginPath();
  line(end - 4, -47, end + 4, -39);
  line(end + 4, -47, end - 4, -39);
  canvasContext.ctx.stroke();
  star(end - 58, -43, journalState.marked.has(a.id));
  stroke(0.91, 0.98);
  disc(end - 33, -40, 2.7, false);
  disc(end - 24, -46, 2.7, false);
  canvasContext.ctx.beginPath();
  line(end - 30, -42, end - 27, -44);
  canvasContext.ctx.stroke();
  canvasContext.ctx.restore();
  if (!loose) {
    hotspot(x, y, w, h, 'pin', a, p, () => enterNode(a));
    hotspot(x + end, y - 43, 26, 28, 'button', a, p, () => dismiss(p));
    hotspot(x + end - 58, y - 43, 26, 28, 'button', a, p, () => mark(a));
    hotspot(x + end - 29, y - 43, 26, 28, 'button', a, p, () => startLink(a));
  }
}
function pinsLayer() {
  for (let [i, j] of journalState.myLines) {
    const p = journalState.floats.find((v) => v.a.id === i),
      q = journalState.floats.find((v) => v.a.id === j);
    if (p || q)
      wire(p ? p.x : N[i].px, p ? p.y : N[i].py, q ? q.x : N[j].px, q ? q.y : N[j].py, 0.95, 1.2, 1.25);
  }
  let drawn = false;
  for (let p of journalState.floats) {
    drawPin(p);
    drawn = true;
  }
  if (pointerState.connect) {
    let q = journalState.floats.find((v) => v.a === pointerState.connect);
    if (wire(
      q ? q.x : pointerState.connect.px,
      q ? q.y : pointerState.connect.py,
      pointerState.mx,
      pointerState.my,
      0.94,
      0.54,
      1.4,
    )) drawn = true;
  }
  if (pointerState.drag && pointerState.drag.mode === 'pluck' && pointerState.drag.a && pointerState.drag.moved) {
    drawn = true;
    drawPin(
      {
        a: pointerState.drag.a,
        t: motion.now,
        x: pointerState.mx,
        y: pointerState.my,
        ox: pointerState.mx,
        oy: pointerState.my,
      },
      true,
    );
  }
  return drawn;
}

export { boundPin, hitAt, hotspot, pin, pinsLayer, star };
