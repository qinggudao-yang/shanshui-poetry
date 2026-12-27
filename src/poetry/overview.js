import { required } from '../shared/required.js';
import { T, rgba } from '../art/paint.js';
import { min, max, abs, clamp, ease } from '../shared/math.js';
import { MH, MW, motion, viewState } from '../app/session.js';
import { closestPointTo } from '../app/projection.js';
import { SONG } from './typography.js';
import { currents } from './currents.js';
import { domains } from './library.js';

// A reduction of the same river system, printed into the corner. Keep the
// paths coarse but preserve the bends. Each path is expressed in world units.
let brush;
/** @type {ReturnType<typeof keyNames> & {ink?:ThemeSpec,pixels:number,atlas:HTMLCanvasElement,sw:number,sh:number,rows:Map<string,number>}} */
let catalogue;
/** @param {string[]} names @param {number} w @param {number} h @param {boolean} pinned */
function keyNames(names, w, h, pinned) {
  const size = pinned ? 13 : 11.7,
    selected = /** @type {AuthorNode[]} */ ([]);
  /** @param {AuthorNode} a */
  const priority = (a) => a.baseSize + (names.includes(a.n) ? 8 : 0);
  const order = domains.slice().sort((a, b) => priority(b) - priority(a));
  // Select a balanced set on the full sheet. Cropping only fades the
  // labels crossing an outside edge; it cannot swap any interior labels.
  for (const a of order) {
    if (a.n.length > 4 || selected.length >= (pinned ? 16 : 11)) continue;
    const crowded = selected.some((b) => {
      const p = closestPointTo(b.x, b.y, a.x, a.y);
      const x = (abs(p.x - a.x) * w) / (3 * MW),
        y = (abs(p.y - a.y) * h) / (3 * MH);
      const width = (a.n.length + b.n.length) * size * 0.5 + 9;
      return (
        (x < width && y < size * 1.68) || (x * x) / (width * width) + (y * y) / (size * size * 6.25) < 1.4
      );
    });
    if (!crowded) selected.push(a);
  }
  return { w, h, pinned, vertical: domains[0]?.vertical, size, keep: new Set(selected) };
}
function cutBanks() {
  const strokes = [];
  for (const river of currents) {
    if (river.kind === 3) continue;
    const pts = river.p;
    for (let first = 0; first < pts.length - 1; first += 160) {
      const last = min(pts.length - 1, first + 160),
        p = pts[(first + last) >> 1];
      const line = new Path2D();
      line.moveTo(pts[first].x / MW, pts[first].y / MH);
      for (let i = first + 6; i < last; i += 6) line.lineTo(pts[i].x / MW, pts[i].y / MH);
      line.lineTo(pts[last].x / MW, pts[last].y / MH);
      strokes.push({ x: p.x / MW, y: p.y / MH, line, strong: river.kind === 1 });
    }
  }
  return strokes;
}

/** @type {HTMLCanvasElement} */
let paper;
/** @typedef {Pick<NavRect, 'w'|'h'|'i'|'j'>} ChartArea */
/** @typedef {ChartArea & {pixels:number,pinned:boolean,ink:ThemeSpec,vertical:boolean,wash:CanvasGradient,rule:CanvasGradient,labels:(XY & {dx:number,text:string,radius:number})[]}} ChartCache */
/** @type {ChartCache} */
let old;
/** @param {ChartArea} r @param {string[]} names @param {boolean} pinned */
function mapPaper(r, names, pinned) {
  const { w, h, i, j } = r;
  const pixels = min(2, max(1.5, viewState.DPR));
  if (
    old &&
    old.w === w &&
    old.h === h &&
    old.pixels === pixels &&
    abs(old.i - i) <= 0.45 &&
    abs(old.j - j) <= 0.45 &&
    old.pinned === pinned &&
    old.ink === T &&
    old.vertical === domains[0]?.vertical
  )
    return paper;
  old = /** @type {ChartCache} */ ({ w, h, pixels, i, j, pinned, ink: T, vertical: domains[0]?.vertical });
  if (!paper) paper = document.createElement('canvas');
  // The chart shows three cells. Cache an extra half-cell on each side.
  const cw = Math.ceil(w * pixels * 4 / 3),
    ch = Math.ceil(h * pixels * 4 / 3);
  if (paper.width !== cw || paper.height !== ch) {
    paper.width = cw;
    paper.height = ch;
  }
  const g = required(paper.getContext('2d'), '2D context');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, cw, ch);
  g.setTransform(0.75 * cw / w, 0, 0, 0.75 * ch / h, cw / 8, ch / 8);

  const wash = g.createLinearGradient(0, 0, w, h);
  wash.addColorStop(0, rgba(T.bg255, 1));
  wash.addColorStop(0.52, rgba(T.spotRgb, 1));
  wash.addColorStop(1, rgba(T.bg255, 1));
  old.wash = wash;
  brush ??= cutBanks();
  const cx = i + 1.5,
    cy = j + 1.5;
  g.save();
  g.scale(w / 3, h / 3);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  for (const p of brush) {
    const u = Math.round((3 * (cx - p.x) + 2 * (cy - p.y)) / 13);
    const v = Math.round((3 * (cy - p.y) - 2 * (cx - p.x)) / 13);
    for (let a = u - 1; a <= u + 1; a++)
      for (let b = v - 1; b <= v + 1; b++) {
        const dx = a * 3 - b * 2 - i,
          dy = a * 2 + b * 3 - j;
        if (abs(p.x + dx - 1.5) > 2.32 || abs(p.y + dy - 1.5) > 2.52) continue;
        g.save();
        g.translate(dx, dy);
        if (p.strong) {
          g.lineWidth = 0.109;
          g.strokeStyle = rgba(T.waterBrightRgb, 0.085);
          g.stroke(p.line);
        }
        g.lineWidth = p.strong ? 0.024 : 0.015;
        g.strokeStyle = rgba(T.waterBrightRgb, p.strong ? 0.67 : 0.34);
        g.stroke(p.line);
        g.restore();
      }
  }
  g.restore();

  // Names keep their true positions and are admitted in a stable order.
  // Smaller sites stay present as tiny flecks, including while travelling.
  if (
    !catalogue ||
    catalogue.vertical !== domains[0]?.vertical ||
    catalogue.w !== w ||
    catalogue.h !== h ||
    catalogue.pinned !== pinned
  )
    catalogue = /** @type {typeof catalogue} */ (keyNames(names, w, h, pinned));
  const { size, keep } = catalogue;
  old.labels = [];
  g.fillStyle = rgba(T.etchRgb, 0.45);
  for (const a of domains) {
    const p = closestPointTo(a.x, a.y, MW * cx, MH * cy);
    const dx = size * (a.n.length * 0.5);
    // A four-cell crop can contain two copies of the same landmark.
    for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) {
      const x = ((p.x / MW + 3 * u - 2 * v - i) * w) / 3,
        y = ((p.y / MH + 2 * u + 3 * v - j) * h) / 3;
      if (x < -w / 6 || y < -h / 6 || x > w * 7 / 6 || y > h * 7 / 6) continue;
      if (keep.has(a)) old.labels.push({ x, y, dx, text: a.n, radius: a.baseSize > 44 ? 1.18 : 0.64 });
      else {
        g.beginPath();
        g.arc(x, y, a.baseSize > 44 ? 1.18 : 0.64, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  // Keep edge fades tied to the crop. Rasterize the lettering once per style.
  if (catalogue.ink !== T || catalogue.pixels !== pixels) {
    const atlas = document.createElement('canvas');
    const sw = Math.ceil((size * 4 + 6) * pixels), sh = Math.ceil((size * 1.5 + 4) * pixels);
    atlas.width = sw;
    atlas.height = sh * keep.size;
    const label = required(atlas.getContext('2d'), '2D context');
    label.scale(pixels, pixels);
    label.font = '500 ' + size + 'px ' + SONG;
    label.textBaseline = 'middle';
    label.textAlign = 'center';
    label.lineWidth = 2.2;
    label.strokeStyle = rgba(T.bg255, 0.68);
    label.fillStyle = T.ink;
    /** @type {Map<string,number>} */
    const rows = new Map();
    for (const a of keep) {
      const row = rows.size * sh;
      rows.set(a.n, row);
      label.strokeText(a.n, sw / (2 * pixels), (row + sh / 2) / pixels);
      label.fillText(a.n, sw / (2 * pixels), (row + sh / 2) / pixels);
    }
    Object.assign(catalogue, { ink: T, pixels, atlas, sw, sh, rows });
  }
  // The ends of two fine rules dissolve into the paper.
  const rule = g.createLinearGradient(0, 0, w, 0);
  rule.addColorStop(0, rgba(T.etchRgb, 0.02));
  rule.addColorStop(0.23, rgba(T.etchRgb, 0.5));
  rule.addColorStop(0.78, rgba(T.etchRgb, 0.28));
  rule.addColorStop(1, rgba(T.etchRgb, 0.04));
  old.rule = rule;
  return paper;
}

/** @param {string[]} names */
export function warmOverview(names) {
  if (viewState.W < 920) return;
  // Match the unpinned navigatorLayer in app/tools.js. Only the focus snaps.
  const w = clamp(viewState.W * 0.112, 159, 212), h = w * 0.545;
  const i = Math.round((motion.cam.x / MW - 1.5) * w) / w;
  const j = Math.round((motion.cam.y / MH - 1.5) * h) / h;
  const tile = mapPaper({ w, h, i, j }, names, false);
  // Exercise both image sources without stamping lettering onto the moving crop.
  const canvas = document.createElement('canvas');
  canvas.width = max(tile.width, catalogue.atlas.width);
  canvas.height = max(tile.height, catalogue.atlas.height);
  const g = required(canvas.getContext('2d'), '2D context');
  g.drawImage(tile, 0, 0);
  g.drawImage(catalogue.atlas, 0, 0);
}

/** @param {DrawContext} ctx @param {NavRect} r @param {string[]} names @param {boolean} pinned @param {number} opacity */
export function chart(ctx, r, names, pinned, opacity) {
  const { left, top, w, h, i, j } = r;
  ctx.save();
  ctx.globalAlpha *= opacity;
  ctx.translate(left, top);
  // Solid paper behind miniature lettering, with just a trace of the
  // stock showing at either edge. Large map type must not bleed through.
  const tile = mapPaper(r, names, pinned);
  const di = i - old.i, dj = j - old.j;
  ctx.fillStyle = old.wash;
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(tile, tile.width * (0.5 + di) / 4, tile.height * (0.5 + dj) / 4,
    tile.width * 0.75, tile.height * 0.75, 0, 0, w, h);
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.clip();
  const { size, atlas, sw, sh, rows, pixels } = catalogue;
  const alpha = ctx.globalAlpha;
  ctx.fillStyle = rgba(T.etchRgb, 0.45);
  for (const label of old.labels) {
    const x = label.x - di * w / 3, y = label.y - dj * h / 3;
    if (x < 0 || y < 0 || x > w || y > h) continue;
    const edge = min(x - label.dx, w - x - label.dx, y - size * 0.58, h - y - size * 0.58);
    if (edge <= 0) {
      ctx.beginPath();
      ctx.arc(x, y, label.radius, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.globalAlpha = alpha * 0.9 * ease(edge / 7);
      ctx.drawImage(atlas, 0, rows.get(label.text) ?? 0, sw, sh,
        x - sw / (2 * pixels), y - sh / (2 * pixels), sw / pixels, sh / pixels);
      ctx.globalAlpha = alpha;
    }
  }
  ctx.fillStyle = old.rule;
  ctx.fillRect(0, 0, w, 0.85);
  ctx.fillRect(0, h - 0.85, w, 0.85);
  const px = (w * (motion.cam.x / MW - i)) / 3,
    py = (h * (motion.cam.y / MH - j)) / 3;
  const width = (w * viewState.W) / (3 * MW * viewState.sx * motion.cam.z);
  const height = (h * viewState.H) / (3 * MH * viewState.sy * motion.cam.z);
  ctx.fillStyle = rgba(T.sealRgb, 0.12);
  ctx.fillRect(px - width / 2, py - height / 2, width, height);
  ctx.lineWidth = 1.26;
  ctx.strokeStyle = rgba(T.sealRgb, 1);
  ctx.beginPath();
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      const x = px + (sx * width) / 2,
        y = py + (sy * height) / 2;
      ctx.moveTo(x - sx * min(9, width / 3), y);
      ctx.quadraticCurveTo(x, y, x, y - sy * min(6, height / 3));
    }
  ctx.stroke();
  ctx.restore();
}
