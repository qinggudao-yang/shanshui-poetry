import { WheelStroke, WHEEL_REST } from '../engine/opening.ts';
import { deep, topScene } from './depth-state.js';
import { front, pointerState } from './session.js';

/** @type {Set<string>} */
export const arrows = new Set();
/** @type {Map<number,XY>} */
export const touches = new Map();
/** @param {MouseEvent} e */
export function coordinates(e) {
  pointerState.mx = e.clientX;
  pointerState.my = e.clientY;
}
export function endDrag() {
  pointerState.drag = null;
  front.style.cursor = 'grab';
}
/** @typedef {{scene: ReadingScene, pair: PoemScene|null, target: ReadingScene|null,
 * layout?: ReadingPlan|null, layoutKey: number, time: number}} WheelOwner */
export const wheel = {
  owner: /** @type {WheelOwner|null} */ (null),
  stroke: new WheelStroke(),
  quarantineUntil: -Infinity,
};
/** @type {ReadingScene|PageEntry|undefined} */
let wheelLayer;
export function currentStroke() {
  const scene = topScene(), entry = scene?.entry;
  // An opening gesture may own its tail, but never the newly readable sheet.
  const layer = entry && (entry.closing || entry.progress < 1 || entry.wheel != null) ? entry : scene;
  if (layer !== wheelLayer) {
    wheelLayer = layer;
    wheel.owner = null;
    wheel.quarantineUntil = -Infinity;
    wheel.stroke = new WheelStroke();
  }
  return wheel.stroke;
}
export function resetWheelOwner() {
  // Quarantine only the tail of the old stroke, measured from its last packet.
  if (wheel.owner?.target) wheel.quarantineUntil = wheel.owner.time + WHEEL_REST;
  wheel.owner = null;
  deep.gesture = 0;
  deep.lastWheel = -Infinity;
}
export function cancelActiveInteractions() {
  const ids = new Set(touches.keys());
  if (pointerState.drawing) ids.add(pointerState.drawing.id);
  if (pointerState.drag) ids.add(pointerState.drag.id);
  pointerState.interactionEpoch++;
  pointerState.drawing = pointerState.gesture = null;
  touches.clear();
  endDrag();
  resetWheelOwner();
  for (const id of ids) if (front.hasPointerCapture(id)) front.releasePointerCapture(id);
}
