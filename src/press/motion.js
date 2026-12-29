import { detailScale } from '../shared/geometry.js';
import { letter } from '../winter/letter.js';
import { OPEN_TIME, neighbor, deep, topScene } from '../app/depth-state.js';
import { display, preferences, motion, viewState, loop } from '../app/session.js';
import { min, max, ease, mix, abs } from '../shared/math.js';
import { canvasContext } from '../art/drawing.js';
import { inkSlot, dotVerse } from './composition.js';
import { previewSlot } from './unfold.js';
import { fontLibrary } from '../edition/font.js';
import { typeOptics, printInk } from './optics.js';
import { T } from '../art/paint.js';
import { silkTone } from '../winter/treat.js';
export { entryTime, rememberWord, sheetAnchor, transferInk, reverseReading };
// A reader carries the word they actually recognised. Other phrases move
// inside the emerging text block. They do not converge from offscreen.
/** @param {ReadingScene} f */
function entryTime(f) {
  if (letter.landing?.a === f.a) return 965;
  return f.entry?.unfold ? 555 : f.entry?.remote ? 435 : OPEN_TIME;
}
/** @param {ReadingScene} f @param {ReadingScene|null|undefined} old @param {WorldNode} a @param {boolean} remote */
function rememberWord(f, old, a, remote) {
  if (preferences.paused || f.a.l !== 1) return;
  if (old) {
    const directory = old.a.l === 2;
    const spot = directory ? old.spots?.find((p) => p.kind === 'title' && p.a === a) : null;
    f.transfer = {
      time: motion.now,
      dir: neighbor(old.a, -1) === a ? -1 : 1,
      spot,
      directory,
      duration: directory ? 380 : 257,
    };
    return;
  }
  const e = f.entry;
  if (!e) return;
  if (!e.source || remote) {
    e.remote = true;
    e.source = null;
    return;
  }

  e.size = Math.max(4, Math.min(e.size, detailScale(a.fs, a.detail, a.l)));
}
/** @param {ReadingScene} f @param {Pick<ReadingBox,'x'|'y'|'narrow'>} b @param {DepthModel} deep @param {View} viewState @param {number} tx @param {number} ty */
function sheetAnchor(f, b, deep, viewState, tx, ty) {
  const e = f.entry;
  if (!e || !b || e.progress >= 1 || deep.pair || deep.clean || b.narrow) return;
  const t = e.progress;
  // The map moves under the book. Ease out projection displacement early,
  // so the letters never bounce with the camera or reverse on a long trip.
  const px = viewState.W / 2 + max(0, tx),
    py = viewState.vY - max(0, ty);
  const freeze = 1 - ease((t - 0.76) / 0.24);
  const follow = e.remote ? 0 : (1 - ease(t / 0.69)) * 0.22;
  b.x = mix(b.x, mix(px, e.x * viewState.W, follow), freeze);
  b.y = mix(b.y, mix(py, e.y * viewState.H, follow), freeze);
}
/** @param {PoemScene} f @param {InkSlot} c @param {ReadingPlan} plan @param {boolean} masked */
function transferInk(f, c, plan, masked) {
  const { bodyPose: pose, entry: e, transfer } = f,
    v = plan.vertical,
    g = canvasContext.ctx;
  if (preferences.paused || deep.pair || masked) return false;
  if (transfer) {
    const t = (motion.now - transfer.time) / transfer.duration;
    if (t >= 1) {
      f.transfer = null;
      return false;
    }
    const site = transfer.spot;
    if (c.role === 1 && site && !c.sub) {
      const k = ease(t / 0.82),
        x = mix((site.x - pose.x) / pose.u, c.x, k);
      const y = mix((site.y - pose.y) / pose.u, c.y, k);
      g.save();
      g.globalAlpha = 0.79 + 0.21 * k;
      inkSlot(g, c, v, 1, x, y, 0.57 + 0.43 * k);
      g.restore();
      return true;
    }
    const lag = c.role ? 0 : Math.min(0.28, 0.08 + c.row * 0.028),
      q = ease((t - lag) / (0.92 - lag));
    inkSlot(g, c, v, q, c.x + (v ? 18 : 5) * transfer.dir * (1 - q), c.y + (v ? 3 : 13) * (1 - q));
    return true;
  }
  if (!e || e.progress >= 1) return false;
  const p = e.progress,
    open = e.unfold;
  if (open && open.plan === plan) {
    const at = open.slots.find(
      (t) => t.a === c.a && t.start === c.start && t.sub === c.sub && t.era === c.era,
    );
    if (at) {
      const from = previewSlot(open, at);
      const lag = c.role === 0 ? 0.07 + min(0.14, c.row * 0.016) : c.role === 1 ? 0 : 0.045;
      const q = ease((p - lag) / (0.94 - lag));
      g.save();
      g.globalAlpha = mix(from.alpha, 1, q);
      inkSlot(
        g,
        c,
        v,
        1,
        mix((from.x - pose.x) / pose.u, c.x, q),
        mix((from.y - pose.y) / pose.u, c.y, q),
        mix(from.scale / pose.u, 1, q),
      );
      g.restore();
      return true;
    }
  }
  const seed = c.a === e.source ? e : c.role === 1 ? e.heading : null;
  if (seed && !e.remote && !c.sub && !c.start) {
    const k = ease((p - 0.075) / 0.655),
      handoff = ease((p - 0.13) / 0.37);
    const dx = seed.x * viewState.W,
      dy = seed.y * viewState.H;
    const x = mix((dx - pose.x) / pose.u, c.x, k);
    const y =
      mix((dy - pose.y) / pose.u, c.y, k) -
      Math.sin(k * Math.PI) * min(22, abs((dx - pose.x) / pose.u - c.x) * 0.044);
    const size = mix(seed.size / pose.u, c.size, ease((p - 0.014) / 0.61));
    g.save();
    g.globalAlpha = ease(p / 0.085);
    // Move the baseline through one shallow arc. Each glyph stays upright
    // and has a single position, even when the writing direction changes.
    const id = c.role === 1 ? preferences.headingFont : preferences.verseFont;
    const face = fontLibrary[id];
    const em = Math.min(size, c.size * 1.21);
    const phi = mix(seed.vertical ? Math.PI / 2 : 0, v ? Math.PI / 2 : 0, handoff);
    const advance = em * mix(1, c.pitch / c.size, handoff) + Math.sin(handoff * Math.PI) * em * 0.115;
    const pitchX = Math.cos(phi) * advance,
      pitchY = Math.sin(phi) * advance;
    const opt = typeOptics(id, v, T.light, c.role);
    g.font = face.weight + ' ' + em * opt.size + 'px ' + face.family;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = c.role ? T.heading : silkTone() === 1 ? '#f1eee4' : T.ink;
    let lastX = x,
      lastY = y;
    let edge = -(c.text.length - (c.text.includes('·') ? 0.42 * handoff : 0)) * 0.5;
    for (const ch of c.text) {
      const w = ch === '·' ? 1 - 0.42 * handoff : 1;
      lastX = x + (edge + w / 2) * pitchX;
      lastY = y + (edge + w / 2) * pitchY;
      edge += w;
      if (ch === '·') {
        g.beginPath();
        g.arc(lastX, lastY, em * 0.064, 0, Math.PI * 2);
        g.fill();
      } else printInk(g, ch, lastX, lastY, em, opt, display.movingInk);
    }
    if (!c.role && handoff > 0.87) {
      g.globalAlpha *= ease((handoff - 0.87) / 0.13);
      dotVerse(g, c, lastX, lastY, em, v);
    }
    g.restore();
    return true;
  }
  const focus = Math.max(0, plan.cells[f.selected]?.row ?? 0);
  const dist = c.role ? 0 : abs(c.row - focus);
  const lag = e.remote
    ? c.role
      ? 0.015
      : 0.07 + min(0.21, dist * 0.046)
    : c.role === 1
      ? 0.18
      : c.role === 2
        ? 0.3
        : 0.36 + min(0.32, dist * 0.045);
  const k = ease((p - lag) / (0.96 - lag));
  const sign = c.role === 0 && c.row < focus ? -1 : 1;
  const shift = 1 - k;
  inkSlot(
    g,
    c,
    v,
    k,
    c.x + shift * (v ? sign * 17 : 8),
    c.y + shift * (v ? 7 : sign * 13),
    1 - 0.037 * shift,
  );
  return true;
}
function reverseReading() {
  const f = topScene();
  if (
    !f ||
    f.a.l !== 1 ||
    preferences.paused ||
    deep.pair ||
    deep.clean ||
    deep.path.length > 1 ||
    !deep.origin ||
    deep.previous
  )
    return false;
  const e = (f.entry ??= /** @type {PageEntry} */ ({ source: null, remote: true, x: 0.5, y: 0.44, progress: 1 }));
  if (e.progress <= 0) return false;
  if (!e.closing) e.closing = { start: e.progress, time: motion.now };
  delete e.wheel;
  delete e.shift;
  loop.wake();
  return true;
}
