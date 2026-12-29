import { letter, firstVoyage, flamePower, harbour } from './letter.js';
import {
  portrait,
  MW,
  MH,
  pointerState,
  preferences,
  motion,
  plane,
  viewState,
  loop,
  stage,
} from '../app/session.js';
import { mounted, deep, enterNode, topScene } from '../app/depth.js';
import { arrows } from '../app/input-state.js';
import { N, textsInWorld } from '../edition/library.js';
import { copy } from '../edition/copy.js';
import { hypot, mix, min, max, ease, exp, clamp, sin, PI, cos, TAU, abs } from '../shared/math.js';
import { currents } from '../edition/currents.js';
import { setHover } from '../app/hover.js';
import { clearReading } from '../edition/gloss.js';
import { tracePlace } from '../app/wayfinding.js';
import { stopDrift } from '../app/edge.js';
import { requestPlate } from '../edition/scenery.js';
import { canvasContext } from '../art/drawing.js';
import { T } from '../art/paint.js';
export { firstVoyage, letter, journey, cinder, invite, harbour, flamePower };
/** @param {number} u @param {number} v */
function threadPoint(u, v) {
  return portrait ? [v * MW, u * MH] : [u * MW, v * MH];
}
function warmStart() {
  if (
    mounted() ||
    deep.box ||
    deep.save ||
    pointerState.drag ||
    pointerState.drawing ||
    pointerState.mode ||
    pointerState.peek ||
    pointerState.inkMode ||
    pointerState.connect ||
    pointerState.hideNames ||
    pointerState.gesture ||
    arrows.size ||
    document.querySelector('.chrome[inert]') ||
    document.activeElement?.matches('input,textarea')
  )
    return;
  const a =
    N.find((node) => node.l === 1 && node.n === copy.openingTitle && node.p?.n === copy.openingAuthor) ??
    textsInWorld[0];
  if (!a || a.l !== 1) return;
  if (preferences.paused) {
    enterNode(a);
    return;
  }
  const c = motion.cam,
    s = threadPoint(0.5, 0.5),
    o = plane.closest(s[0], s[1], c.x, c.y),
    ox = o.x - s[0],
    oy = o.y - s[1];
  const pos = { x: a.x + ox, y: a.y + oy };
  const span = hypot((c.x - o.x) / MW, (c.y - o.y) / MH);
  const start = span > 0.33 || c.z > 2;
  const dx = MW * 0.046,
    dy = MH * 0.053;
  const knots = [[0, c.x, c.y, Math.log(c.z)]];
  /** @param {number} at @param {number} x @param {number} y @param {number} z */
  const frame = (at, x, y, z) => {
    const [X, Y] = threadPoint(x, y);
    knots.push([at, X + ox, Y + oy, Math.log(z)]);
  };
  if (start) {
    knots.push([0.14, mix(c.x, o.x, 0.48), mix(c.y, o.y, 0.48), Math.log(0.54)]);
    frame(0.29, 0.482, 0.52, 0.545);
  } else {
    frame(0.15, 0.531, 0.451, min(c.z + 0.08, 0.925));
    frame(0.29, 0.587, 0.4, 0.602);
  }
  frame(0.426, 0.698, 0.402, 0.438);
  frame(0.54, 0.854, 0.501, 0.543);
  frame(0.677, 1.028, 0.675, 0.975);
  knots.push([0.805, pos.x - dx * 1.6, pos.y - dy, Math.log(1.54)]);
  knots.push([0.93, pos.x - dx * 0.67, pos.y + dy * 0.599, Math.log(2.21)]);
  knots.push([1, pos.x - dx * 0.65, pos.y + dy * 0.68, Math.log(2.28)]);
  // Follow the actual spine of the river until we leave it for the poem.
  const river = currents[0].p;
  const q = river.filter(({ x, y }) => {
    const u = portrait ? y / MH : x / MW;
    return u > 0.321 && u < 0.945;
  });
  const path = /** @type {(XY & {len:number})[]} */ ([]),
    last = q.at(-1);
  if (!last) return;
  let len = 0;
  /** @param {number} x @param {number} y */
  const push = (x, y) => {
    if (path.length) len += hypot(x - path[path.length - 1].x, y - path[path.length - 1].y);
    path.push({ x, y, len });
  };
  for (const p of q) push(p.x + ox, p.y + oy);
  const M = threadPoint(1.083, 0.552),
    H = threadPoint(1.036, 0.793);
  for (let i = 1; i <= 92; i++) {
    let t = i / 92,
      h = 1 - t;
    push(
      ox +
        last.x * h * h * h +
        3 * h * h * t * M[0] +
        3 * h * t * t * H[0] +
        t * t * t * (a.x - (a.vertical ? 1.32 : a.n.length * 0.5 + 0.95) * a.size),
      oy +
        last.y * h * h * h +
        3 * h * h * t * M[1] +
        3 * h * t * t * H[1] +
        t * t * t * (a.y + 0.12 * a.size),
    );
  }
  setHover(null);
  clearReading();
  tracePlace(null);
  stopDrift();
  requestPlate(a);
  letter.run = /** @type {Journey} */ ({ a, pos, knots, path, len, start, u: 0, k: 0, age: 0 });
  letter.landing = null;
  loop.wake();
}
function journey() {
  const j = letter.run;
  if (!j) return;
  if (mounted() || preferences.paused) {
    letter.run = null;
    return;
  }
  j.age += motion.delta;
  const u = (j.u = min(1, j.age / 12.1));
  const K = j.knots;
  while (j.k < K.length - 2 && u > K[j.k + 1][0]) j.k++;
  const i = j.k,
    A = K[max(0, i - 1)],
    B = K[i],
    C = K[i + 1],
    D = K[min(K.length - 1, i + 2)];
  const h = C[0] - B[0],
    f = (u - B[0]) / h,
    g = 1 - f;
  /** @param {number} m */
  function spline(m) {
    const d0 = i === 0 ? 0 : ((C[m] - A[m]) * h) / (C[0] - A[0]),
      d1 = i === K.length - 2 ? 0 : ((D[m] - B[m]) * h) / (D[0] - B[0]);
    return mix(B[m], C[m], ease(f)) + g * f * (g * d0 - f * d1);
  }
  const cam = motion.cam;
  cam.x = spline(1);
  cam.y = spline(2);
  cam.z = exp(spline(3));
  stage.constrain(cam);
  Object.assign(motion.dest, cam);
  motion.moveUntil = motion.now + 83;
  const r = u / 0.966,
    pace = ease(r);
  j.s = j.len * pace;
  j.power = ease((u - (j.start ? 0.22 : 0.014)) / 0.147);
  const petal = way(j, 0);
  j.x = petal.x;
  j.y = petal.y;
  stopDrift();
  setHover(null);
  if (u >= 1) {
    letter.run = null;
    letter.landing = { a: j.a, x: j.x, y: j.y, born: motion.now };
    enterNode(j.a);
  }
}
/** @param {Journey} j @param {number} back */
function way(j, back) {
  const s = max(0, j.s - back),
    p = j.path;
  let l = 0,
    r = p.length - 1;
  while (r - l > 1) {
    let m = (l + r) >> 1;
    if (p[m].len < s) l = m;
    else r = m;
  }
  const a = p[l],
    b = p[r],
    f = (s - a.len) / max(0.0001, b.len - a.len),
    v = viewState,
    c = motion.cam;
  return {
    x: v.W * 0.5 + (mix(a.x, b.x, f) - c.x) * v.sx * c.z,
    y: v.vY + (mix(a.y, b.y, f) - c.y) * v.sy * c.z,
  };
}
/** @param {DrawContext} c @param {number} x @param {number} y @param {number} r @param {number} glow */
function flare(c, x, y, r, glow) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, 'rgba(255,245,198,.98)');
  g.addColorStop(0.047, 'rgba(255,209,109,.88)');
  g.addColorStop(0.176, 'rgba(255,145,39,.39)');
  g.addColorStop(0.423, 'rgba(240,102,26,.15)');
  g.addColorStop(1, 'rgba(207,45,20,0)');
  c.fillStyle = g;
  c.globalAlpha = glow;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}
function cinder() {
  const j = letter.run,
    l = letter.landing;
  if (!j && !l) return;
  const p = j || l;
  if (!p) return;
  const ctx = canvasContext.ctx,
    t = motion.clock;
  let x = p.x,
    y = p.y,
    w = j ? j.power : 1;
  if (l) {
    const f = clamp((motion.now - l.born) / 1460, 0, 1);
    if (f >= 1 || !mounted() || topScene()?.a !== l.a) {
      letter.landing = null;
      return;
    }
    const to = letter.target;
    const a = ease((f - 0.227) / 0.69);
    if (to && motion.now - to.at < 64) {
      x = mix(x, to.x, a);
      y = mix(y, to.y, a) - viewState.H * 0.16 * sin(PI * a);
    }
    w = 1 - ease((f - 0.86) / 0.14);
  }
  if (!(w > 0.001) || !Number.isFinite(x + y)) return;
  const scale = clamp(viewState.W / 1536, 0.72, 1.72);
  ctx.save();
  ctx.globalCompositeOperation = T.light ? 'source-over' : 'lighter';
  const farLight = j ? 1 - ease((j.u - 0.713) / 0.21) : 0;
  flare(ctx, x, y, (55 + 61 * farLight) * scale, w * (T.light ? 0.58 : 0.97));
  if (!T.light) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.235);
    ctx.scale(1, 0.054);
    flare(ctx, 0, 0, (96 + 56 * farLight) * scale, w * (0.23 + farLight * 0.35));
    ctx.restore();
  }
  ctx.fillStyle = T.light ? '#c9360c' : '#ffedb0';
  if (j) {
    let u = (1 - ease((j.u - 0.888) / 0.112)) * w;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      let tail = { x, y };
      for (let i = 0; i < 31; i++) {
        let s = i / 30,
          v = way(j, 186 * s),
          r = k * 2.1 + 4 * s - t * 2.3;
        let d = sin(s * PI) * scale;
        ctx.lineTo(v.x + 6 * d * sin(r), v.y + d * (4 + k * 3) * cos(r));
        tail = v;
      }
      let g = ctx.createLinearGradient(x, y, tail.x, tail.y);
      g.addColorStop(0, T.light ? '#c4341e' : '#ffefc6');
      g.addColorStop(1, 'rgba(237,102,30,0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = scale * 0.93;
      ctx.globalAlpha = u * (0.92 - 0.21 * k);
      ctx.stroke();
    }
    for (let i = 0; i < 105; i++) {
      const s = (i * 0.618034 + t * 0.58) % 1,
        v = way(j, 178 * s);
      const f = t * 1.76 + i * 1.3;
      ctx.globalAlpha = u * (1 - s) * (0.54 + 0.33 * sin(f * 3.7));
      ctx.beginPath();
      ctx.arc(
        v.x + s * sin(f * 4.7) * 10,
        v.y + s * cos(f) * 18,
        scale * (0.48 + 0.78 * sin(i + 1) ** 2),
        0,
        TAU,
      );
      ctx.fill();
    }
  }
  ctx.globalAlpha = w;
  ctx.beginPath();
  ctx.arc(x, y, scale * (2.16 + 0.32 * sin(t * 4.2)), 0, TAU);
  ctx.fill();
  ctx.restore();
  return true;
}
// Carry the travelling flame into the line drawing, in the boat's own coordinate system.
function invite() {
  const cancel = () => {
    letter.waiting = false;
    if (letter.run) {
      letter.run = null;
      motion.moveUntil = motion.now + 32;
      loop.wake();
    }
  };
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'F8' && !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey && !e.repeat) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (letter.run) {
          cancel();
          return;
        }
        letter.waiting = false;
        warmStart();
        return;
      }
      if (letter.run && e.key === 'Escape') {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
      cancel();
    },
    true,
  );
  for (const n of ['pointerdown', 'wheel', 'resize'])
    window.addEventListener(n, cancel, { capture: true, passive: true });
  window.addEventListener(
    'pointermove',
    (e) => {
      if (letter.run && e.isTrusted && abs(e.movementX) + abs(e.movementY) > 2) cancel();
    },
    { capture: true, passive: true },
  );
  if (letter.waiting)
    setTimeout(() => {
      if (letter.waiting) {
        letter.waiting = false;
        if (!document.hidden) warmStart();
      }
    }, 1570);
}
