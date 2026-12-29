import { activeSheet } from '../press/composition.js';
import { deep, topScene } from './depth-state.js';
import { motion, pointerState, preferences } from './session.js';
import { scheduleSave } from './records.js';
import { blend } from './projection.js';
import { clamp } from '../shared/math.js';
import { lineAt, offsetAt, planReading } from '../edition/verse-layout.js';
import { fontLibrary } from '../edition/font.js';

/** @param {PoemScene} f @param {boolean} narrow */
export function prepareReading(f, narrow, mini = false) {
  const name = preferences.verseFont,
    face = fontLibrary[name];
  const plan =
    !narrow && !mini
      ? activeSheet(f.a)
      : planReading(f.a, narrow, preferences.pageVertical, preferences.verseScale, name, face.scale, mini);
  if (f.layout !== plan) {
    const ref = f.reference ?? Math.max(0, f.selected);
    const position = f.resume;
    const destination =
      position && position.key === plan.key && position.offset != null && Number.isFinite(position.offset)
        ? clamp(position.offset, 0, plan.limit)
        : offsetAt(plan, ref);
    f.resume = null;
    f.offset = destination;
    f.target = position && position.key === plan.key && position.target != null && Number.isFinite(position.target)
      ? clamp(position.target, 0, plan.limit) : destination;
    f.reference = ref;
    f.layout = plan;
  }
  f.vertical = plan.vertical;
  f.wasNarrow = narrow;
  if (f.target !== f.offset) {
    const pos = blend(f.offset, f.target, 26);
    f.offset = Math.abs(pos - f.target) < 0.075 ? f.target : pos;
  }
  // Store the rectangle in screen coordinates using the animated body scale.
  const { x, y, u } = f.bodyPose;
  const padX = mini ? 9 : narrow ? 12 : 21,
    padY = mini ? 7 : narrow ? 16 : 24;
  f.readArea = {
    left: x + (plan.left - padX) * u,
    right: x + (plan.right + padX) * u,
    top: y + (plan.top - padY) * u,
    bottom: y + (plan.bottom + padY) * u,
    u,
  };
  return plan;
}

/** @param {number} x @param {number} y */
export function readingAt(x, y) {
  if (
    !deep.box ||
    pointerState.peek ||
    pointerState.inkMode ||
    pointerState.connect ||
    pointerState.hideNames
  )
    return null;
  for (const f of [topScene(), deep.pair]) {
    const a = f?.readArea;
    if (a && !f.entry?.closing && (f.entry?.progress ?? 1) >= 1 &&
        x >= a.left && x <= a.right && y >= a.top && y <= a.bottom) return f;
  }
  return null;
}

/** @param {ReadingScene} f @param {number} position */
function setOffset(f, position, direct = false) {
  const plan = f.layout;
  if (!plan) return;
  const target = clamp(position, 0, plan.limit);
  if (target === f.target && !direct) return;
  f.target = target;
  if (direct || preferences.paused) f.offset = target;
  f.reference = lineAt(plan, target);
  f.over = -1;
  scheduleSave();
}

/** @param {ReadingScene} f @param {WheelEvent} event */
export function wheelReading(f, event) {
  const { layout, readArea } = f;
  if (!layout?.limit || !readArea) return false;
  const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY);
  const distance = horizontal ? (layout.vertical ? -event.deltaX : event.deltaX) : event.deltaY;
  if (!Number.isFinite(distance)) return false;
  const unit =
    event.deltaMode === 1
      ? layout.step * 0.65
      : event.deltaMode === 2
        ? viewport(layout) * 0.86
        : 0.93 / Math.max(0.62, readArea.u);
  const before = f.target;
  setOffset(f, before + distance * unit);
  return f.target !== before;
}

/** @param {ReadingPlan} p */
function viewport(p) {
  return p.vertical ? p.right - p.left : p.bottom - p.top;
}

/** @param {ReadingScene|undefined} f @param {number} dir */
export function stepReading(f, dir) {
  if (!f?.layout) return false;
  setOffset(f, f.target + dir * viewport(f.layout) * 0.79);
  return true;
}

/** @param {Drag} drag @param {number} dx @param {number} dy */
export function dragReading(drag, dx, dy) {
  const f = drag.reader;
  if (!f?.layout?.limit || !f.readArea || drag.start == null || drag.lastPos == null) return;
  // Drag paper with the finger. An upward swipe is also a forward stroke
  // in vertical text, for one-handed reading on a narrow screen.
  drag.axis ??= f.layout.vertical && Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
  const delta = drag.axis === 'x' ? dx : -dy;
  const next = drag.start + delta / f.readArea.u;
  const dt = Math.max(8, motion.now - drag.lastTime);
  drag.speed = clamp((next - drag.lastPos) / dt, -2.4, 2.4);
  drag.lastPos = next;
  drag.lastTime = motion.now;
  setOffset(f, next, true);
}
/** @param {Drag|null} drag */
export function releaseReading(drag) {
  if (drag?.reader && drag.moved && motion.now - drag.lastTime < 60 && !preferences.paused) {
    const f = drag.reader;
    setOffset(f, f.offset + drag.speed * 75);
  }
}
