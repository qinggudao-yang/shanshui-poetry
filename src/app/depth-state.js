import { adjacent } from '../edition/catalogue.js';
import { domains } from '../edition/library.js';

export const OPEN_TIME = 720;
/** @type {ReadingDepth} */
const deep = {
  path: [],
  active: null,
  box: null,
  pair: null,
  previous: null,
  save: null,
  anchor: null,
  origin: null,
  resting: 0,
  clean: false,
  open: 0,
  spread: 0,
  stamp: '',
  gesture: 0,
  lastWheel: 0,
  created: 0,
  departure: null,
  replacing: false,
  inset: 0,
};
const mounted = () => deep.path.length > 0,
  topScene = () => deep.path.at(-1);

/** @param {PageNode} a @param {number} step */
export function neighbor(a, step) {
  const author = a.l === 2;
  return adjacent(author ? domains : a.p.k, a, step, author ? null : deep.pair?.a);
}

/** @param {ReadingScene} f @returns {SavedPage} */
function savedScene(f) {
  // Keep the old array indices stable for the reading history and poet directory.
  return [
    f.a.id,
    f.selected,
    -1,
    Math.floor(f.shelf / 10),
    f.shelf,
    { line: f.reference, key: f.layout?.key ?? f.resume?.key, offset: f.target ?? f.resume?.offset },
  ];
}
/** @returns {Passage|null} */
export function syncDepthStore() {
  if (!mounted() || !deep.origin || !deep.anchor) return null;
  return {
    pages: deep.path.map(savedScene),
    pair: deep.pair ? savedScene(deep.pair) : null,
    origin: deep.origin,
    anchor: deep.anchor,
    clean: deep.clean,
  };
}

/** @param {ReadingScene|undefined} scene @returns {scene is PoemScene} */
export function isPoemScene(scene) {
  return scene?.a.l === 1;
}

export { deep, mounted, topScene };
