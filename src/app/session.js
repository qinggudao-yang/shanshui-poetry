import { defaultFonts } from '../edition/font.js';
import { Stage, FrameLoop } from '../engine/stage.ts';
import { PeriodicPlane } from '../engine/space.ts';
import { ease, min } from '../shared/math.js';

/** @overload @param {'front'|'scene'|'ridge'} s @returns {HTMLCanvasElement} */
/** @overload @param {'lazy-fonts'|'slipMargin'} s @returns {HTMLTemplateElement} */
/** @overload @param {'query'|'verseScale'|'travelSpeed'|'silk'} s @returns {HTMLInputElement} */
/** @overload @param {'applyMine'|'trailEarlier'|'trailLater'|'undo'} s @returns {HTMLButtonElement} */
/** @overload @param {string} s @returns {HTMLElement} */
/** @param {string} s */
function $(s) {
  const element = document.getElementById(s);
  if (!element) throw Error('Missing interface element #' + s);
  return element;
}
const front = $('front');
/** @type {Checks} */
const checks = {};
const portrait = innerWidth < innerHeight * 0.84,
  MW = portrait ? 1380 : 2640,
  MH = portrait ? 2640 : 1360;
const plane = new PeriodicPlane(MW, MH);
// Broader opening on a large display. Keep type larger on a laptop or phone.
const homeScale = () => 1 - 0.1 * ease((min(innerWidth, innerHeight * 1.82) - 1640) / 680);
/** @type {Stage<WorldNode>} */
const stage = new Stage({
  plane,
  initial: { x: MW / 2, y: MH / 2, z: homeScale() },
  columns: portrait ? 10 : 19,
  rows: portrait ? 19 : 10,
  padding: [225, 225],
  zoom: [0.415, 12],
  maxPixels: 5490000,
});
const { view: viewState, motion } = stage;
const loop = new FrameLoop(
  (cb) => requestAnimationFrame(cb),
  (id) => cancelAnimationFrame(id),
  () => stage.resetClock(),
);
/** @type {WorldNode[]} */
const live = [];
/** @type {Hit[]} */
const hits = [];
/** @type {ArtHit[]} */
const artHit = [];
/** @type {Set<WorldNode>} */
const hi = new Set();
const initialDisplay = {
  scene: $('scene'),
  atlas: /** @type {Atlas|null} */ (null),
  render: /** @type {Action|null} */ (null),
  supportsWorldProjection: false,
  gpuDirect: false,
  idleFrames: 0,
  worldVersion: 0,
  layoutRevision: 0,
  coverageRevision: 0,
  styleEpoch: 0,
  viewportVersion: 0,
  themeVersion: 0,
  inkVersion: 0,
  cacheStamp: 0,
  lastInk: -1,
  closePending: false,
  hasDetail: false,
  relights: /** @type {WorldNode[]} */ ([]),
  transitFont: 0,
  movingInk: /** @type {MovingInk|null} */ (null),
  fontRevision: 0,
};
// Typesetting, backend selection and direct projection each supply their own resources.
/** @type {typeof initialDisplay & {
 * gpuFrame?: GPUFrame, projectNode?: (a:WorldNode)=>void,
 * patch?: (patches:Patches)=>void, glyphTable?: AtlasGlyph[]
 * }} */
const display = initialDisplay;
// Edge scrolling uses screen distance. World coordinates are only applied once per frame.
export const drift = {
  enabled: true,
  speed: 1,
  intensity: 1,
  ox: 0,
  oy: 0,
  vx: 0,
  vy: 0,
  x: 0,
  y: 0,
  start: 0,
  blocked: 0,
  active: false,
  inside: false,
  shift: false,
};

const pointerState = {
  hover: /** @type {WorldNode|null} */ (null),
  hold: 0,
  hideNames: false,
  connect: /** @type {WorldNode|null} */ (null),
  interactionEpoch: 0,
  drag: /** @type {Drag|null} */ (null),
  gesture: /** @type {Gesture|null} */ (null),
  fx: 0,
  fy: 0,
  force: 0,
  flash: /** @type {(XY & {t:number})|null} */ (null),
  mode: '',
  mx: -500,
  my: -500,
  peek: /** @type {(XY & {cam:CameraState,far:boolean,to?:CameraState})|null} */ (null),
  inkMode: false,
  drawing: /** @type {(NoteStroke & {id:number})|null} */ (null),
  showingMap: /** @type {boolean|null} */ (null),
  returnCamera: /** @type {CameraState|null} */ (null),
};
/** @type {{marked:Set<number>,myLines:number[][],floats:Pin[],handwriting:NoteStroke[],persistence:boolean}} */
const journalState = { marked: new Set(), myLines: [], floats: [], handwriting: [], persistence: true };
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
reducedMotion.addEventListener('change', () => loop.wake());
const preferences = {
  audioCtx: /** @type {AudioContext|null} */ (null),
  net: false,
  soundOn: false,
  cornerMode: 'auto',
  cornerScale: 0.75,
  cornerZone: 32,
  mapVertical: false,
  pageVertical: true,
  ...defaultFonts,
  settingLines: 'auto',
  verseScale: 100,
  atmosphere: true,
  manualPause: false,
  get systemPause() {
    return reducedMotion.matches;
  },
  get paused() {
    return this.manualPause || this.systemPause;
  },
  set paused(value) {
    this.manualPause = value;
  },
};
const searchState = { query: '', matches: /** @type {WorldNode[]} */ ([]), choice: 0 };

export {
  stage,
  loop,
  $,
  MH,
  MW,
  artHit,
  checks,
  display,
  front,
  hi,
  hits,
  homeScale,
  journalState,
  live,
  motion,
  plane,
  pointerState,
  portrait,
  preferences,
  searchState,
  viewState,
};
