import { detailScale, detailOnset } from '../shared/geometry.js';
import { invalidateInk, settleFrame, observeStyle } from './invalidation.js';
import { createRevision } from '../shared/revision.js';
import { atlasState, atlasIndex, pressure, atlasPatternX } from '../press/atlas.js';
import { silkTone, night, stir } from '../winter/treat.js';
import { atlasRank } from '../edition/cadence.js';
import { deep, mounted, topScene } from './depth-state.js';
import { drift, MW, MH, artHit, display, hi, journalState, live, motion, pointerState, preferences, viewState } from './session.js';
import { bendSpace } from './lens-field.js';
import { owners } from '../engine/space.ts';
import { blend, projectPoint } from './projection.js';
import { skyWeight } from '../edition/flow.js';
import { N, domains } from '../edition/library.js';
import { abs, clamp, ease, hypot, max, min, pow, sin } from '../shared/math.js';
import { visibleStep, projectDirect, response, visibleCandidates, onSheet, advanceVisibility, refreshEnd } from './map-layout.js';
import { pick } from './map-pick.js';
export { pickMap, pickWorld } from './map-pick.js';

function initIndex(keepAnchor = false) {
  // Keep one actual title under the eye when changing writing direction.
  let focus = null,
    score = Infinity;
  if (keepAnchor && !mounted() && !deep.save) {
    for (const a of live) {
      if (a.l !== (atlasState.mask & 2 ? 1 : atlasState.mask & 1 ? 2 : 0) || a.alpha < 0.22) continue;
      const dist = hypot(a.px - viewState.W / 2, a.py - viewState.vY);
      if (dist < score) {
        focus = a;
        score = dist;
      }
    }
  }
  const x = focus?.x,
    y = focus?.y;
  const vertical = preferences.mapVertical;
  for (const a of N) {
    a.vertical = vertical;
    a.ang = vertical ? 0 : a.baseAng;
  }
  atlasIndex();
  if (focus && x != null && y != null) {
    for (const target of new Set([motion.cam, motion.dest])) {
      target.x += focus.x - x;
      target.y += focus.y - y;
    }
  }
  for (const a of N) {
    a.hot = a.relay = 0;
    a.fs = a.size;
    a.sh = a.size * 1.13;
    // Give every node a double field before zoom first writes a fraction.
    a.detail = -0;
    a.alpha = 0;
    a.rot = 0;
    a.visibleAt = -1;
    a.setAt = 0;
    a.rank = atlasRank(a);
    a.pressure = pressure[a.id] || 0;
  }
  accents.clear();
  snapshot = -1;
  display.gpuDirect = false;

}

const geometryRevision = createRevision();

function reuseGeometry() {
  const reading = mounted(), scene = topScene(), box = deep.box;
  const settled = reading
    ? scene && (box?.open ?? 0) >= 0.999 && (!scene.entry || scene.entry.progress >= 1) &&
      deep.spread === Number(!!deep.pair) && deep.resting === Number(deep.clean)
    : !deep.save && deep.resting === 0;

  const idle =
    settled &&
    !atlasState.fade &&
    !display.closePending &&
    motion.now - motion.birth > 710 &&
    (!pointerState.force || pointerState.force > 0.998 || pointerState.force < 0.001) &&
    (pointerState.mx < 0 || (abs(pointerState.fx - pointerState.mx) < 0.15 && abs(pointerState.fy - pointerState.my) < 0.15)) &&
    motion.now > motion.moveUntil + 60 &&
    motion.cam.x === motion.dest.x &&
    motion.cam.y === motion.dest.y &&
    motion.cam.z === motion.dest.z &&
    !pointerState.gesture &&
    !pointerState.drag &&
    !pointerState.mode &&
    !pointerState.drawing &&
    !pointerState.connect &&
    !pointerState.inkMode &&
    !pointerState.hideNames &&
    !pointerState.peek &&
    !drift.active &&
    motion.now - pointerState.hold > (pointerState.hover ? 480 : 300);
  if (!idle) {
    if (display.cacheStamp) invalidateInk();
    return false;
  }
  const r = box?.reserve, p = box?.plate;
  const stamp = geometryRevision(
    display.inkVersion, motion.cam.x, motion.cam.y, motion.cam.z,
    pointerState.mx, pointerState.my, pointerState.hover?.id,
    display.viewportVersion, display.themeVersion, drift.intensity,
    preferences.paused, preferences.atmosphere, reading, scene?.a.id,
    deep.pair?.a.id, deep.clean, deep.spread, box?.open,
    r?.[0], r?.[1], r?.[2], r?.[3], p?.[0], p?.[1], p?.[2], p?.[3],
  );
  if (!settleFrame(stamp)) return false;
  if (pointerState.mx >= 0) {
    pointerState.fx = pointerState.mx;
    pointerState.fy = pointerState.my;
  }
  if (display.gpuDirect) {
    // Let highlighted lines finish their staggered arrival before reusing the pose.
    if (display.idleFrames < 2 || (pointerState.hover && motion.now - pointerState.hold < 600) ||
        (pointerState.force !== 0 && pointerState.force !== 1)) return false;
    if (pointerState.hover && silkTone()) {
      for (const a of accents) {
        if (a !== pointerState.hover && !hi.has(a)) continue;
        a.relay = stir(a, pointerState.hover, motion.now - pointerState.hold, a.px, a.py);
      }
    }
    return true;
  }
  if (display.idleFrames > 1 && pointerState.hover && silkTone() && !reading && !night.open) {
    // The relay travels for longer than the lens. Its changing ink does
    // not affect positions or the reserve, only the affected glyphs.
    const focus = pointerState.hover, dwell = motion.now - pointerState.hold;
    /** @param {WorldNode} a */
    const update = (a) => {
      if (a.visibleAt !== visibleStep) return;
      const value = stir(a, focus, dwell, a.px, a.py);
      if (a.relay !== value) {
        a.relay = value;
        display.relights.push(a);
      }
    };
    update(focus);
    for (const a of hi) update(a);
  }
  return display.idleFrames > 1;
}

let focusStrength = 0, snapshot = -1;
let cxLast = NaN, cyLast = NaN, scaleLast = NaN, widthLast = NaN, heightLast = NaN;

/** @type {Set<WorldNode>} */
const accents = new Set();

function place() {
  const tone = silkTone();
  const k = motion.cam.z,
    base = viewState.sc * k;
  const pulse = preferences.paused ? 0 : sin(motion.clock * 0.62) * 0.003;
  const start = preferences.paused ? 1 : ease((motion.now - motion.birth) / 550);
  const can = !(
    pointerState.mx < 0 ||
    pointerState.inkMode ||
    pointerState.drawing ||
    pointerState.peek ||
    pointerState.drag ||
    pointerState.gesture ||
    pointerState.mode ||
    motion.moveUntil > motion.now ||
    pointerState.my < 35 ||
    pointerState.my > viewState.H - 38
  );
  const s = blend(pointerState.force, can ? 1 : 0, 23);
  pointerState.force = s < 0.001 ? 0 : s > .999 ? 1 : s;
  if (pointerState.mx >= 0) {
    pointerState.fx = blend(pointerState.fx, pointerState.mx, 34);
    pointerState.fy = blend(pointerState.fy, pointerState.my, 34);
  }
  const rad = clamp(viewState.W * 0.115, 96, 220),
    lens = 0.285 * pointerState.force,
    inv = 1 / (rad * rad);
  motion.ground = 0.35 + 0.65 * start;
  const far = skyWeight(),
    guideDim = 1 - deep.resting * 0.94;
  const focus = pointerState.hover;
  const dwell = motion.now - pointerState.hold;
  const delay = focus ? (preferences.paused ? 1 : ease((dwell + 14) / 92)) : 0;
  focusStrength = blend(focusStrength, can && focus ? (focus.l === 0 ? 0.4 : 0.265) * delay : 0, 22);
  if (focusStrength < 0.001) focusStrength = 0;
  if (can && focus && delay === 1) {
    const target = focus.l === 0 ? .4 : .265;
    if (abs(focusStrength - target) < .0005) focusStrength = target;
  }
  const farLimit = 1 / min(318, rad * 1.64) ** 2;
  const fineInk = 0.14 * (1 - ease((k - 1.05) / 1.63));
  const relief = (1 - 0.34 * far) * (1 - ease((k - 1.02) / 2.86));
  const weights = atlasState.weights;
  const steady =
    start === 1 && !deep.box && guideDim === 1 && !pointerState.mode && !pointerState.hideNames;
  const hasMarks = journalState.marked.size !== 0;
  const moving =
    motion.cam.x !== motion.dest.x ||
    motion.cam.y !== motion.dest.y ||
    motion.cam.z !== motion.dest.z ||
    !!pointerState.drag ||
    !!pointerState.gesture ||
    motion.moveUntil > motion.now;
  const limit = min(atlasState.pixelLimit / viewState.DPR, atlasState.detailLimit);
  // A saved red dot never enlarges its label. Check actual hot nodes so a
  // tiny focused verse cannot send every large author to the CPU.
  /** @param {WorldNode} a @param {number} boost */
  const scaleFits = (a, boost) => {
    const fs = base * a.size * (1 + lens * .56 + boost);
    return fs * viewState.DPR <= a.box[4] * 1.05 && (!a.l ||
      fs <= detailOnset(a.l, a.n.length));
  };
  let hotFits = !focus || scaleFits(focus, .128);
  if (hotFits && base * (1 + lens * .56 + .064) > limit) {
    for (const a of accents) if (a.hot && !scaleFits(a, .064 * a.hot)) hotFits = false;
    for (const a of hi) if (!scaleFits(a, .064)) hotFits = false;
  }
  const canGpuDirect = display.supportsWorldProjection && steady && !mounted() &&
    !night.open && !atlasState.fade && !pointerState.peek && !pointerState.inkMode &&
    hotFits && base * (1 + lens * .56) <= limit;
  if (canGpuDirect) {
    if (!display.gpuDirect) invalidateInk();
    display.gpuDirect = true;
    display.projectNode = projectDirect;
    display.hasDetail = false;
    display.gpuFrame = {
      tone, focus, focusStrength, farLimit, accents, nearby: hi, marked: journalState.marked,
      fx: pointerState.fx,
      fy: pointerState.fy,
      lens,
      inv,
      force: pointerState.force,
      fineInk,
      relief,
      far,
      raise: atlasState.raise || 0,
      w0: weights[0],
      w1: weights[1],
      w2: weights[2],
      w3: weights[3],
    };
    // Only the ink touched by the pointer, marks or front-layer objects changes.
    if (focus) accents.add(focus);
    for (const a of hi) accents.add(a);
    for (const id of journalState.marked) accents.add(N[id]);
    for (const a of accents) {
      projectPoint(a.x, a.y, a);
      const distance = (a.px - pointerState.fx) ** 2 + (a.py - pointerState.fy) ** 2;
      const active = a === focus, nearby = hi.has(a);
      const h = active ? 1 : nearby && focus ? response(a, focus) * ease(1 - distance * farLimit * .59) : 0;
      const after = !preferences.paused && nearby && focus?.l === 0 && !a.l && a.unit !== focus.unit;
      const light = after ? ease((dwell - 54 - min(105, abs(a.row - focus.row) * 8)) / 162) : delay;
      a.hot = blend(a.hot, h * light, active ? 39 : 27);
      if (a.hot < .0005) a.hot = 0;
      a.relay = (active || nearby) && can && tone ? stir(a, focus, dwell, a.px, a.py) : 0;
      if (!a.hot && !active && !nearby && !journalState.marked.has(a.id)) accents.delete(a);
      projectDirect(a);
    }
    // Keep the settled snapshot for the navigator, margin notes and keyboard.
    if (!moving && (snapshot !== display.layoutRevision || cxLast !== motion.cam.x ||
        cyLast !== motion.cam.y || scaleLast !== base || widthLast !== viewState.W || heightLast !== viewState.H)) {
      live.length = 0;
      for (const a of visibleCandidates()) {
        projectDirect(a);
        if (a.alpha >= .001 && onSheet(a)) live.push(a);
      }
      snapshot = display.layoutRevision;
      cxLast = motion.cam.x;
      cyLast = motion.cam.y;
      scaleLast = base;
      widthLast = viewState.W;
      heightLast = viewState.H;
    }
    for (const [i, j] of journalState.myLines) {
      projectDirect(N[i]);
      projectDirect(N[j]);
    }
    if (pointerState.connect) projectDirect(pointerState.connect);
    if (pointerState.drag?.a && !pointerState.drag.hit) {
      const a = pointerState.drag.a;
      projectDirect(a);
      if (!a.l) projectDirect(a.p);
    }
    for (const f of journalState.floats) projectDirect(f.a);
    let artCount = 0;
    for (let d of domains) {
      if (!d.iw) continue;
      const h = artHit[artCount] ?? (artHit[artCount] = { a: d, px: 0, py: 0, x: 0, y: 0, s: 0, alpha: 0 });
      artCount++;
      h.a = d;
      projectPoint(atlasPatternX(d), d.iy, h);
      const x = h.px, y = h.py;
      const dx = x - pointerState.fx, dy = y - pointerState.fy;
      const bend = lens * pow(1 - min(1, (dx * dx + dy * dy) * inv), 2);
      h.x = x + dx * bend;
      h.y = y + dy * bend;
      h.s = base * d.iw * (1 + bend * 0.53 + pulse);
      h.alpha = (1 - (d.region ? 0.52 : 0.025) * far) * (0.9 + 0.09 * d.hot) * weights[0];
    }
    artHit.length = artCount;
    return;
  }
  if (display.gpuDirect) {
    snapshot = -1;
    invalidateInk();
  }
  display.gpuDirect = false;
  live.length = 0;
  display.hasDetail = false;

  let artCount = 0;
  if (steady) observeStyle(base, k, viewState.DPR, tone, weights);
  const noLens = !focusStrength && !lens;
  const safeDistance = max(1 / inv, 1 / farLimit);
  const { x: cx, y: cy } = motion.cam;
  const { W, H, vY } = viewState;
  const halfW = W * 0.5, invMW = 1 / MW, invMH = 1 / MH;
  const xs = viewState.sx * k, ys = viewState.sy * k;
  const candidates = visibleCandidates();
  const scene = topScene();
  advanceVisibility();
  for (let index = 0; index < candidates.length; index++) {
    const a = candidates[index], weight = weights[a.rank];
    if (weight < 1e-4) {
      a.alpha = a.hot = a.setAt = a.relay = 0;
      continue;
    }
    a.visibleAt = visibleStep;
    // PeriodicPlane.project, with frame constants hoisted out of the loop.
    const u = a.x - cx, v = a.y - cy;
    const i = Math.floor(u * invMW + 0.5), j = Math.floor(v * invMH + 0.5);
    const region = i + 5 * j;
    const owner = owners[region - 13 * Math.floor(region / 13)];
    const x = a.px = halfW + (u + (owner.x - i) * MW) * xs;
    const y = a.py = vY + (v + (owner.y - j) * MH) * ys;
    const margin = base * max(a.size * a.n.length * 0.68, 86);
    if (x < -margin || x > W + margin || y < -margin || y > H + margin) {
      a.setAt = 0;
      a.fs = base * a.size;
      a.sw = a.fs * (a.vertical ? 1.13 : a.n.length);
      a.sh = a.fs * (a.vertical ? a.n.length : 1.13);
      a.hot = 0;
      continue;
    }
    const dx = x - pointerState.fx,
      dy = y - pointerState.fy;
    const distance = dx * dx + dy * dy;
    const mark = hasMarks && journalState.marked.has(a.id);
    const active = a === focus,
      nearby = hi.size > 0 && hi.has(a);
    a.relay =
      (nearby || active) && tone && can && !night.open && !mounted() ? stir(a, focus, dwell, x, y) : 0;
    const reusable =
      steady && (noLens || distance >= safeDistance) && !mark && !active && !a.hot && !nearby;
    if (reusable && a.setAt === display.styleEpoch) {
      if (a.alpha >= 0.001 && onSheet(a)) live.push(a);
      continue;
    }
    const r = 1 - min(1, distance * inv);
    const bend = lens * r * r;
    const falloff = focusStrength ? ease(1 - distance * farLimit) : 0;
    const h = active ? 1 : nearby && focus ? response(a, focus) * ease(1 - distance * farLimit * 0.59) : 0;
    if (h || a.hot) {
      const after = !preferences.paused && nearby && focus?.l === 0 && a.l === 0 && a.unit !== focus.unit;
      const light = after ? ease((dwell - 54 - min(105, abs(a.row - focus.row) * 8)) / 162) : delay;
      a.hot = blend(a.hot, h * light, active ? 39 : 27);
      if (a.hot < 0.0005) {
        a.hot = 0;
        accents.delete(a);
      }
      else accents.add(a);
    }
    const join = (1 - start) * (1 - a.l * 0.16);
    a.px = x + dx * bend + (x - viewState.W * 0.5) * join * 0.16;
    a.py = y + dy * bend + (y - viewState.vY) * join * 0.18 + join * 27;
    const unit = base * a.size;
    a.fs = unit * (1 + bend * 0.56 + (active ? 0.128 : 0.064) * a.hot) * (1 - join * 0.16);
    a.vector = a.fs * viewState.DPR > a.box[4] * 1.05;
    // Beyond reading size, let titles grow more slowly, never shrink
    // while zooming in. Keep every label on its original centre.
    const onset = detailOnset(a.l, a.n.length);
    a.detail = a.l && a.fs > onset ? 1 - onset / a.fs : -0;
    a.vector = a.vector || a.detail > 0;
    a.rot = a.ang * (1 - a.hot) * max(0.2, 1 - 0.18 * (k - 1));
    const drawn = detailScale(a.fs, a.detail, a.l);
    a.sh = drawn * (a.vertical ? a.n.length : 1.13);
    a.sw = drawn * (a.vertical ? 1.13 : a.n.length);
    const val = min(
      1,
      a.op +
        min(0.22, (k - 1) * 0.13) +
        (active ? 0.23 : 0.09) * r * pointerState.force +
        0.64 * a.hot +
        (mark ? 0.25 : 0),
    );
    const minor = !a.l && !mark && !active;
    const ink = minor ? 1 - fineInk * (a.keyline ? 0.29 : 1) : 1;
    const hush = mark || active ? 0 : relief * pressure[a.id] * (1 - min(1, a.hot * 2.1));
    const soft = mark || active ? 0 : nearby ? (a.l ? 0 : 0.41) : 1;
    a.alpha = clamp(val * ink * (1 - join * 0.9) * (1 - soft * focusStrength * falloff) * (1 - hush), 0, 1);
    if (far && !mark) {
      const haze = far * (1 - min(1, 1.65 * a.hot));
      if (a.l === 0) a.alpha *= 1 - 0.74 * haze * (a.wave - (a.keyline ? 0.115 : 0));
      if (a.l === 1) a.alpha *= 1 - (0.44 - 0.43 * a.lit) * haze;
    }
    if (tone) {
      if (tone >= 2 && a.carmine) a.alpha = min(1, a.alpha * 1.41);
      a.alpha = min(1, a.alpha * (a.l === 2 ? 1.11 : !a.l ? 1.13 + 0.21 * far : 1.08));
    }
    if (!active && !nearby) a.alpha *= guideDim;
    if (!a.l && atlasState.raise) a.alpha += atlasState.raise * (1 - a.alpha);

    a.alpha *= weight;
    a.setAt = reusable && !a.vector ? display.styleEpoch : 0;
    if (a.alpha < 0.001) continue;
    if (deep.box) {
      bendSpace(a);
      if (scene?.entry?.source === a) a.alpha *= 1 - ease(scene.entry.progress / 0.09);
    }
    if (pointerState.hideNames && a !== pointerState.hover && a.l < 2) a.alpha = 0;
    if (onSheet(a)) {
      live.push(a);
      if (a.vector) display.hasDetail = true;
    }
  }
  for (const [i, j] of journalState.myLines) {
    refreshEnd(N[i]);
    refreshEnd(N[j]);
  }
  if (pointerState.hover) for (const q of hi) refreshEnd(q);
  if (pointerState.connect) refreshEnd(pointerState.connect);
  for (const f of journalState.floats) refreshEnd(f.a);
  for (let d of domains) {
    if (!d.iw) continue;
    // One projection per engraving. Keep the screen records across frames.
    const h = artHit[artCount] ?? (artHit[artCount] = { a: d, px: 0, py: 0, x: 0, y: 0, s: 0, alpha: 0 });
    artCount++;
    h.a = d;
    projectPoint(atlasPatternX(d), d.iy, h);
    const x = h.px,
      y = h.py;
    let dx = x - pointerState.fx,
      dy = y - pointerState.fy,
      bend = lens * pow(1 - min(1, (dx * dx + dy * dy) * inv), 2);
    const iw = base * d.iw * (1 + bend * 0.53 + pulse);
    h.x = x + dx * bend;
    h.y = y + dy * bend;
    h.s = iw;
    h.alpha =
      (1 - (d.region ? 0.52 : 0.025) * far) *
      (0.9 + 0.09 * d.hot) *
      start *
      (focusStrength && !hi.has(d) && focus !== d
        ? 1 - focusStrength * ease(1 - (dx * dx + dy * dy) * farLimit)
        : 1);
    if (deep.box) bendSpace(h, true);
    h.alpha *= guideDim * weights[0];
  }
  artHit.length = artCount;
}

export { reuseGeometry, initIndex, visibleCandidates, pick, place };
