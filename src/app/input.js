import { invalidateInk } from './invalidation.js';
import { cycleTheme } from './palette.js';
import { linkTo, updateBar } from './commands.js';
import { pop } from './feedback.js';
import { setHover } from './hover.js';
import { home } from './navigation.js';
import { enterNode, leavePage, mounted, topScene, turnRandom } from './depth.js';
import { drift, loop, $, display, front, journalState, motion, pointerState, preferences, viewState } from './session.js';
import { spatialZoom, centerZoom } from './lens.js';
import { pick } from './map.js';
import { boundPin, hitAt, pin } from './pins.js';
import { scheduleSave, flushPending } from './records.js';
import {
  finishInk,
  mapActive,
  navTarget,
  paintStatus,
  penDown,
  penMove,
  togglePen,
  toggleWorld,
  undoInk,
  unpeek,
  updatePeek,
} from './tools.js';
import { openTrail } from './trail.js';
import { trail } from './trail-state.js';
import { constrain, size, zoomAt } from './viewState.js';
import { readingAt, dragReading, releaseReading } from './reading.js';
import { addWake, silkField } from '../edition/wake.js';
import { bootRenderer, fallbackRenderer } from './compositor.js';
import { hypot, max } from '../shared/math.js';
import { bindKeys } from './input-keys.js';
import { releaseOpening, wheelZoom } from './input-wheel.js';
import { arrows, touches, coordinates, endDrag, cancelActiveInteractions, resetWheelOwner } from './input-state.js';

function pinch() {
  let [p, q] = touches.values();
  return { x: (p.x + q.x) * 0.5, y: (p.y + q.y) * 0.5, d: max(3, hypot(p.x - q.x, p.y - q.y)) };
}
/** @param {number} id */
function releasePointer(id) {
  const drag = pointerState.drag?.id === id ? pointerState.drag : null;
  if (touches.delete(id)) {
    pointerState.gesture = touches.size >= 2 ? beginGesture() : null;
  }
  if (drag) endDrag();
  return drag;
}
function beginGesture() {
  const start = pinch();
  return { start, last: start, consumed: false };
}
function moveGesture() {
  const g = pointerState.gesture;
  if (!g) return;
  const { start, last } = g, now = pinch();
  g.last = now;
  if (g.consumed) return;
  if (mounted()) {
    // One delayed finger changes distance by at most twice the centroid travel.
    const radial = Math.abs(now.d - start.d) / 2;
    const travel = hypot(now.x - start.x, now.y - start.y);
    const ratio = now.d / start.d;
    if (radial <= travel + 3 || Math.abs(Math.log(ratio)) < 0.12) return;
    g.consumed = true;
    resetWheelOwner();
    spatialZoom(now.x, now.y, ratio);
    return;
  }
  zoomAt(now.x, now.y, now.d / last.d);
  motion.dest.x -= (now.x - last.x) / viewState.sx / motion.dest.z;
  motion.dest.y -= (now.y - last.y) / viewState.sy / motion.dest.z;
  constrain(motion.dest);
}
/** @param {Hit|null} hit */
function isPageControl(hit) {
  return hit?.kind === 'turn';
}
function bindInput() {
  $('probe').onclick = () => turnRandom();
  $('paper').onclick = () => cycleTheme(1);
  $('map').onclick = () => {
    pointerState.showingMap = !mapActive();
    paintStatus();
  };
  $('panorama').onclick = toggleWorld;
  $('pen').onclick = togglePen;
  $('undo').onclick = undoInk;
  front.onpointerdown = (e) => {
    if (pointerState.mode) return;
    const entry = topScene()?.entry;
    if (entry?.closing || (e.button === 0 && entry?.wheel != null && !entry.shift &&
        entry.progress > 0 && entry.progress < 1)) leavePage(true);
    if (penDown(e)) return;
    if (pointerState.peek) {
      pointerState.peek = null;
      updateBar();
      scheduleSave();
    }
    e.preventDefault();
    coordinates(e);
    front.focus({ preventScroll: true });
    front.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, { x: pointerState.mx, y: pointerState.my });
    if (touches.size > 1) {
      endDrag();
      setHover(null);

      pointerState.gesture = beginGesture();
      return;
    }
    const hit = hitAt(pointerState.mx, pointerState.my),
      a = hit ? hit.a : pick(pointerState.mx, pointerState.my);
    if (e.button === 2) {
      if (a) {
        pin(a);
      }
      return;
    }
    const reader =
      e.button === 0 && !e.altKey && !e.shiftKey && (!hit || hit.kind === 'line')
        ? readingAt(pointerState.mx, pointerState.my)
        : null;
    const kind = reader?.layout?.limit
      ? 'reading'
      : e.button === 1 || e.altKey
        ? 'pan'
        : hit?.kind === 'nav'
          ? 'nav'
          : hit?.kind === 'button' || (isPageControl(hit) && !e.shiftKey)
            ? 'button'
            : hit?.kind === 'pin'
              ? 'pin'
              : a
                ? e.shiftKey
                  ? 'pluck'
                  : 'explore'
                : 'pan';

    const p = hit?.p;
    pointerState.drag = {
      epoch: pointerState.interactionEpoch,
      reader,
      start: reader?.offset,
      lastPos: reader?.offset,
      lastTime: motion.now,
      sampleTime: e.timeStamp, sampleX: 0, sampleY: 0, vx: 0, vy: 0,
      speed: 0,
      a,
      hit,
      mode: kind,
      p,
      x: pointerState.mx,
      y: pointerState.my,
      moved: false,
      id: e.pointerId,
      sx: motion.dest.x,
      sy: motion.dest.y,
      ox: p && 'x' in p ? p.x : undefined,
      oy: p && 'y' in p ? p.y : undefined,
    };
    if (p && 'a' in p && kind === 'pin') {
      journalState.floats = [...journalState.floats.filter((i) => i !== p), p];
      invalidateInk();
    }
    front.style.cursor = kind === 'button' ? 'pointer' : 'grabbing';
  };
  front.onpointermove = (e) => {
    if (pointerState.mode || (pointerState.drawing && e.pointerId !== pointerState.drawing.id &&
        !touches.has(e.pointerId))) return;
    coordinates(e);
    addWake(e);
    if (drift.active && drift.inside) {
      front.style.cursor = 'default';
      return;
    }
    if (pointerState.drawing?.id === e.pointerId) {
      penMove(e);
      return;
    }
    if (pointerState.inkMode && !pointerState.drag && !hitAt(pointerState.mx, pointerState.my)) {
      setHover(null);
      front.style.cursor = 'crosshair';
      return;
    }
    if (pointerState.peek) {
      updatePeek();
      return;
    }
    if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: pointerState.mx, y: pointerState.my });
    if (pointerState.gesture && touches.size >= 2) {
      moveGesture();
      return;
    }
    if (pointerState.drag && pointerState.drag.id === e.pointerId) {
      const { x, y, mode: k } = pointerState.drag,
        dx = pointerState.mx - x,
        dy = pointerState.my - y;
      // A turn is a button press. Slight finger travel must not pan the map.
      if (k === 'button' && isPageControl(pointerState.drag.hit)) return;
      if (!pointerState.drag.moved && hypot(dx, dy) > (e.pointerType === 'touch' ? 10 : 5)) {
        pointerState.drag.moved = true;
        setHover(null);
        if (k === 'pluck') {
          pointerState.connect = null;
          updateBar();
        }
      }
      if (pointerState.drag.moved) {
        if (k === 'reading') dragReading(pointerState.drag, dx, dy);
        const { p, ox, oy } = pointerState.drag;
        if (k === 'nav' && p && 'i' in p) navTarget(p, pointerState.mx, pointerState.my);
        if (k === 'pan' || k === 'explore') {
          const d = pointerState.drag;
          const elapsed = e.timeStamp - d.sampleTime;
          if (elapsed >= 3) {
            const gain = 1 - Math.exp(-elapsed / 24);
            d.vx += ((dx - d.sampleX) / elapsed - d.vx) * gain;
            d.vy += ((dy - d.sampleY) / elapsed - d.vy) * gain;
            d.sampleTime = e.timeStamp;
            d.sampleX = dx;
            d.sampleY = dy;
          }
          motion.dest.x = pointerState.drag.sx - dx / viewState.sx / motion.dest.z;
          motion.dest.y = pointerState.drag.sy - dy / viewState.sy / motion.dest.z;
          constrain(motion.dest);
          motion.moveUntil = motion.now + 55;
        }
        if (k === 'pin' && p && 'a' in p && ox != null && oy != null) {
          p.x = ox + dx;
          p.y = oy + dy;
          boundPin(p);
        }
      }
      return;
    }
    if (touches.size || pointerState.mode) return;
    const hit = hitAt(pointerState.mx, pointerState.my),
      a = hit ? null : pick(pointerState.mx, pointerState.my);
    setHover(a);
    front.style.cursor = hit || a ? 'pointer' : pointerState.connect ? 'crosshair' : 'grab';
  };
  front.onpointerup = (e) => {
    const drag = releasePointer(e.pointerId);
    if (pointerState.mode) return;
    if (pointerState.drawing?.id === e.pointerId) {
      coordinates(e);
      penMove(e);
      finishInk();
    }
    // A card pressed before the pen went down must not open a poem and
    // implicitly finish another pointer's stroke on release.
    if (!drag || drag.epoch !== pointerState.interactionEpoch || pointerState.drawing) return;
    coordinates(e);
    const { moved, a, hit, mode: k } = drag;
    if (k === 'reading') releaseReading(drag);
    if (moved) {
      // A bounded destination lets normal camera damping finish the coast.
      if ((k === 'pan' || k === 'explore') && !mounted() && !preferences.paused) {
        const speed = hypot(drag.vx, drag.vy);
        const age = max(0, e.timeStamp - drag.sampleTime);
        if (speed > 0.12 && age < 80) {
          const travel = Math.min(48, (speed - 0.12) * 39) * (1 - age / 80) ** 2 / speed;
          motion.dest.x -= drag.vx * travel / (viewState.sx * motion.dest.z);
          motion.dest.y -= drag.vy * travel / (viewState.sy * motion.dest.z);
          motion.moveUntil = motion.now + 90;
        }
      }
      if (k === 'pluck' && a) {
        const p = pin(a, pointerState.mx, pointerState.my);
        if (p) p.t = -9999;
      }
      scheduleSave();
    } else if (pointerState.connect && a) {
      linkTo(a);
    } else if (k === 'button' && hit && isPageControl(hit)) {
      const over = hitAt(pointerState.mx, pointerState.my);
      if (over?.kind === hit.kind && over.a === hit.a && Math.abs(over.x - hit.x) < hit.w / 2) {
        front.style.cursor = 'pointer';
        over.cb();
      }
    } else if (hit) hit.cb();
    else if (k === 'pluck' || k === 'explore') {
      enterNode(a);
    } else if (k === 'pan') {
      if (pointerState.connect) {
        pointerState.connect = null;
        updateBar();
      }
      pop(pointerState.mx, pointerState.my);
    }
    if (e.pointerType === 'touch') {
      pointerState.mx = -500;
      pointerState.my = -500;
      setHover(null);
    }
  };
  front.onpointercancel = front.onlostpointercapture = (e) => {
    const drag = releasePointer(e.pointerId);
    const pen = pointerState.drawing?.id === e.pointerId;
    if (pen) pointerState.drawing = null;
    if (drag || pen) setHover(null);
  };
  front.onpointerleave = () => {
    if (!pointerState.drag && !pointerState.gesture) {
      silkField.wakes.length = 0;
      pointerState.mx = -500;
      pointerState.my = -500;
      setHover(null);
    }
  };
  front.oncontextmenu = (e) => e.preventDefault();
  front.ondblclick = (e) => {
    if (mounted()) return;
    if (!hitAt(e.clientX, e.clientY) && !pick(e.clientX, e.clientY)) home();
  };
  front.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      if (pointerState.mode || pointerState.drag || pointerState.peek || pointerState.drawing) return;
      coordinates(e);
      setHover(null);
      wheelZoom(e);
    },
    { passive: false },
  );

  bindKeys();
  window.addEventListener('blur', () => {
    releaseOpening();
    arrows.clear();
    if (pointerState.drawing) finishInk();
    unpeek(false);
    cancelActiveInteractions();
    setHover(null);
  });
  window.addEventListener('resize', () => { resetWheelOwner(); size(); });
  window.addEventListener('pagehide', flushPending);
  window.addEventListener('pageshow', () => {
    motion.moveUntil = performance.now() + 300;
  });
  let contextLost = false;
  function refreshLoop() {
    loop.pause(contextLost || document.hidden);
  }
  document.addEventListener('visibilitychange', refreshLoop);
  display.scene.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    contextLost = true;
    refreshLoop();
  });
  display.scene.addEventListener('webglcontextrestored', () => {
    try {
      display.render = bootRenderer();
    } catch (error) {
      display.render = fallbackRenderer(error);
    } finally {
      trail.frozen = false;
      invalidateInk();
      contextLost = false;
      refreshLoop();
      loop.wake();
    }
  });
  $('trail').onclick = openTrail;
}

export { bindInput, coordinates, cancelActiveInteractions, resetWheelOwner, centerZoom };
