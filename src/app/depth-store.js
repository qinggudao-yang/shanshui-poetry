import { deep, topScene, isPoemScene } from './depth-state.js';
import { isNarrowViewport } from '../shared/geometry.js';
import { READING_DELAY } from '../engine/opening.ts';
import { legacyLine } from '../edition/legacy-position.js';
import { stage, motion, preferences, viewState } from './session.js';
import { N } from '../edition/library.js';

/** @param {WorldNode} a */
function makeScene(a, selected = -1) {
  if (!a.l) {
    selected = a.row;
    a = a.p;
  }
  return /** @type {ReadingScene} */ ({
    a,
    selected,
    markedUnit: -1,
    spots: /** @type {Site[]} */ ([]),
    created: motion.now,
    readableAt: performance.now() + READING_DELAY,
    mask: 0n,
    over: -1,
    reference: selected >= 0 ? selected : 0,
    shelf: 0,
  });
}

/** @param {Passage} q */
function restorePage(q) {
  if (!Array.isArray(q?.pages) || !q.pages.length || q.pages.length > 2 ||
      q.pages.some((e) => !Array.isArray(e) || !N[e[0]]?.l)) return false;
  const origin = stage.restoredCamera(q.origin), anchor = stage.restoredCamera(q.anchor);
  if (!origin || !anchor) return false;
  // In older saves slot 3 was a page of ten. Slot 4 follows a title through reflow.
  /** @param {SavedPage} options */
  const restore = ([i, row, oldFold = -1, oldPage = 0, index = oldPage * 10, position]) => {
    const shelf = Number.isInteger(index) && N[i].k[index] ? index : 0;
    const scene = makeScene(N[i], row);
    scene.shelf = shelf;
    if (scene.a.l === 1) {
      const narrow = isNarrowViewport(viewState.W, viewState.H);
      if (position?.line != null && Number.isInteger(position.line) && scene.a.k[position.line]) {
        scene.reference = position.line;
        scene.resume = position;
      } else
        scene.reference = legacyLine(
          scene.a,
          oldFold,
          scene.selected,
          narrow,
          preferences.pageVertical,
          preferences.verseScale,
        );
    }
    return scene;
  };
  deep.path = q.pages.map(restore);
  deep.origin = origin;
  deep.anchor = anchor;
  deep.created = motion.now;
  const current = topScene();
  const pair = isPoemScene(current) && Array.isArray(q.pair) &&
    N[q.pair[0]]?.l === 1 && N[q.pair[0]] !== current.a ? restore(q.pair) : undefined;
  deep.pair = isPoemScene(pair) ? pair : null;
  deep.clean = !deep.pair && isPoemScene(current) && q.clean === true;
  deep.open = 1;
  deep.spread = deep.pair ? 1 : 0;
  return true;
}

export { makeScene, restorePage };
