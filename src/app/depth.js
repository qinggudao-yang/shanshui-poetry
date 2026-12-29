import { isPoemScene, OPEN_TIME, deep, mounted, topScene, neighbor, syncDepthStore } from './depth-state.js';
import { isNarrowViewport, detailScale } from '../shared/geometry.js';
import { warmReadingFaces } from '../press/faces.js';
import { reverseReading, rememberWord } from '../press/motion.js';
import { returnUnfold, takeUnfold } from '../winter/inward.js';
import { tracePlace } from './wayfinding.js';
import { linkTo, updateBar } from './commands.js';
import { chime } from './feedback.js';
import { setHover } from './hover.js';
import { stopDrift } from './edge.js';
import { scheduleSave } from './records.js';
import { hits, live, display, motion, pointerState, preferences, viewState } from './session.js';
import { closestPoint } from './projection.js';
import { mod } from '../engine/space.ts';
import { textsInWorld } from '../edition/library.js';
import { requestPlate } from '../edition/scenery.js';
import { planReading } from '../edition/verse-layout.js';
import { fontLibrary } from '../edition/font.js';
import { renderDepthBar, firstOnShelf, chartNames, indexMap } from './depth-chrome.js';
import { makeScene, restorePage } from './depth-store.js';

let togglePen = () => {}, rememberVista = () => {};
/** @type {DepthHandlers["unpeek"]} */
let unpeek = () => {};

/** @param {DepthHandlers} handlers */
export function bindDepthActions(handlers) {
  ({ togglePen, unpeek, rememberVista } = handlers);
}

function depthBar() {
  renderDepthBar(leavePage, enterNode);
}

function clearDepth(record = true) {
  if (record && mounted()) rememberVista();
  Object.assign(deep, {
    active: null,
    path: [],
    pair: null,
    box: null,
    origin: null,
    departure: null,
    anchor: null,
    open: 0,
    spread: 0,
    clean: false,
    resting: 0,
    replacing: false,
    transitions: {},
    previous: null,
    save: null,
    stamp: '',
    gesture: 0,
  });
  hits.length = 0;
  pointerState.returnCamera = null;
}

/** @param {WorldNode|null} a */
function enterNode(a, seed = false, remote = false) {
  if (!a) return;
  if (pointerState.connect) {
    linkTo(a);
    return;
  }
  if (pointerState.peek) unpeek(false);
  if (pointerState.inkMode) togglePen();
  pointerState.hideNames = false;
  setHover(null);
  stopDrift();
  const d = deep,
    f = makeScene(a),
    current = topScene();
  const redirect =
    !remote && f.a.l === 1 && current?.entry && current.entry.progress < 1 && !current.entry.remote &&
    !d.pair && !d.clean && !d.previous && d.path.length === 1 && live.includes(a);
  if (!redirect && (!d.pair || d.pair !== current)) rememberVista();
  // Return to the title that was just being read, including after a turn.
  if (f.a.l === 2 && current?.a.p === f.a) {
    f.shelf = f.a.k.indexOf(current.a);
    f.bookmark = current.a;
  }
  d.replacing = !!current && !redirect;
  if (d.save) {
    d.previous = d.save;
    d.save = null;
  }
  if (d.pair && d.pair.a === f.a) {
    d.pair = null;
    d.spread = 0;
  }
  if (!mounted() || redirect) {
    if (f.a.l === 1) {
      const picked = display.gpuDirect && !remote && display.projectNode;
      if (picked) {
        picked(a);
        if (a !== f.a) picked(f.a);
      }
      const onMap =
        (picked || live.includes(a)) &&
        a.alpha > 0.06 &&
        a.px >= 0 &&
        a.px <= viewState.W &&
        a.py >= 0 &&
        a.py <= viewState.H;
      f.entry = {
        source: onMap ? a : null,
        progress: preferences.paused ? 1 : 0,
        x: onMap ? a.px / viewState.W : 0.53,
        y: onMap ? a.py / viewState.H : 0.41,
        size: onMap ? Math.min(a.fs, (viewState.W * 0.39) / f.a.n.length) : 16,
        vertical: onMap && a.vertical,
      };
      const title = f.a;
      if (onMap && a !== title && (picked || live.includes(title)) && title.alpha > 0.1 &&
          title.px >= 0 && title.px <= viewState.W && title.py >= 0 && title.py <= viewState.H) {
        f.entry.heading = {
          a: title, x: title.px / viewState.W, y: title.py / viewState.H, vertical: title.vertical,
          size: Math.min(detailScale(title.fs, title.detail, 1), viewState.W * 0.39 / title.n.length),
        };
      }
      if (redirect && d.box) {
        f.entry.pickup = { box: d.box, camera: { ...motion.cam }, time: motion.now };
      }
    }
    d.departure = (f.entry?.source === a || live.includes(a)) && a.alpha > 0.06 ? a : null;
    if (!redirect) d.origin = { ...motion.dest };
    d.path = [f];
    if (!redirect) d.open = preferences.paused ? 1 : 0;
  } else if (f.a.l === 1 && current?.a.l === 2 && current.a === f.a.p) {
    d.path.push(f);
  } else if (f.a.l === 2) {
    d.path = [f];
    d.pair = null;
    d.spread = 0;
    d.clean = false;
  } else {
    if (current && current.a !== f.a) d.clean = false;
    if (d.path.length === 2 && d.path[0].a !== f.a.p) d.path = [];
    if (d.path.length) d.path[d.path.length - 1] = f;
    else d.path = [f];
  }
  rememberWord(f, redirect ? null : current, a, remote);
  if (!remote && f.entry) takeUnfold(f);
  d.active = null;
  d.created = motion.now;
  const narrow = isNarrowViewport(viewState.W, viewState.H);
  const face = fontLibrary[preferences.verseFont];
  const plan = f.a.l === 1
    ? planReading(f.a, narrow, preferences.pageVertical, preferences.verseScale, preferences.verseFont, face.scale)
    : null;
  // A reader can enter a sheet before the delayed map warm-up.
  if (performance.now() - motion.birth < 300) warmReadingFaces(preferences).catch(() => {});
  requestPlate(f.a, plan, narrow);
  const base = closestPoint(f.a.x, f.a.y);
  d.anchor = { ...base, z: f.a.l === 2 ? 1.4 : 1.88 };
  motion.dest = { ...(f.entry?.source && !preferences.paused ? motion.cam : d.anchor) };
  if (f.entry?.remote || preferences.paused) {
    Object.assign(motion.cam, d.anchor);
    d.replacing = true;
  }
  d.entryX = pointerState.mx;
  d.entryY = pointerState.my;
  d.lastWheel = seed ? motion.now : -10000;
  d.gesture = 0;
  hits.length = 0;
  motion.moveUntil = motion.now + 165;
  chime(f.a, true);
  updateBar();
  scheduleSave();
}

export function leavePage(keepCamera = false) {
  const o = deep.origin;
  const unfold = topScene()?.entry?.unfold;
  tracePlace(deep.departure, true);
  clearDepth();
  returnUnfold(unfold);
  if (keepCamera) motion.dest = { ...motion.cam };
  else if (o) motion.dest = { ...o };
  const drag = pointerState.drag;
  if (drag?.mode === 'pan' || drag?.mode === 'explore') {
    drag.sx = motion.dest.x;
    drag.sy = motion.dest.y;
    drag.x = pointerState.mx;
    drag.y = pointerState.my;
    // Velocity samples are displacements from the same pointer origin.
    drag.sampleX = drag.sampleY = drag.vx = drag.vy = 0;
  }
  setHover(null);
  motion.moveUntil = motion.now + 138;
  updateBar();
  scheduleSave();
}

function retreat() {
  if (deep.save) {
    farDepth();
    return true;
  }
  const scene = topScene();
  if (!scene) return false;
  if (scene.mask) {
    scene.mask = 0n;
    updateBar();
    return true;
  }
  if (deep.clean) {
    readSpace();
    return true;
  }
  if (deep.pair) {
    togglePair();
    return true;
  }
  if (deep.path.length > 1) {
    const a = deep.path[0].a;
    enterNode(a);
    return true;
  }
  if (deep.previous) {
    const x = deep.previous;
    clearDepth();
    deep.save = x;
    farDepth();
    return true;
  }
  if (!reverseReading()) leavePage();
  return true;
}

function farDepth() {
  if (deep.save) {
    const saved = deep.save;
    clearDepth();
    if (!restorePage(saved) || !deep.anchor) return false;
    const scenes = [...deep.path, deep.pair];
    saved.session?.forEach((state, i) => {
      const f = scenes[i];
      if (!state || !f) return;
      f.mask = state.mask;
      f.markedUnit = state.markedUnit;
      f.resume = state.position;
    });
    motion.dest = { ...deep.anchor };
    deep.open = 0.01;
    deep.created = motion.now;
  } else if (mounted()) {
    const saved = syncDepthStore(),
      a = topScene()?.a;
    if (!saved || !a) return false;
    // BigInt masks never enter syncDepthStore or the on-disk format.
    saved.session = [...deep.path, deep.pair].map((f) => f && ({
      mask: f.mask, markedUnit: f.markedUnit,
      position: f.layout ? { key: f.layout.key, offset: f.offset, target: f.target } : f.resume,
    }));
    clearDepth();
    deep.save = saved;
    motion.dest = { ...closestPoint(a.x, a.y), z: viewState.minimumZoom };
  } else return false;
  setHover(null);
  motion.moveUntil = motion.now + 182;
  updateBar();
  scheduleSave();
  return true;
}

/** @param {number} step */
function turnPage(step) {
  const current = topScene();
  if (!current || pointerState.peek) return false;
  const next = neighbor(current.a, step);
  if (!next) return false;
  // A second click can arrive before the next animation frame rebuilds the hit list.
  const turns = hits.filter((hit) => hit.kind === 'turn');
  enterNode(next);
  if (topScene() === current) return false;
  for (const hit of turns) {
    const target = neighbor(next, hit.a === neighbor(current.a, -1) ? -1 : 1);
    if (target) hits.push({ ...hit, a: target });
  }
  // Keep the opening composition through successive turns.
  const f = topScene();
  if (f && f !== current) f.sway = current.sway;
  return true;
}

function turnRandom() {
  const current = topScene()?.a;
  if (textsInWorld.length < 3 && !textsInWorld.some((p) => p !== current && p !== deep.pair?.a)) return;
  let a;
  do {
    a = textsInWorld[Math.floor(Math.random() * textsInWorld.length)];
  } while (a === current || a === deep.pair?.a);
  enterNode(a);
}

function poemForAction() {
  const f = topScene();
  if (!f || pointerState.connect) return null;
  if (f.a.l === 2) enterNode(firstOnShelf(f));
  const page = topScene();
  return isPoemScene(page) && page.a.p && page.a.units ? page : null;
}

/** @param {ReadingScene} f */
function settleForPair(f) {
  f.entry = f.transfer = null;
  f.created = motion.now - OPEN_TIME;
  f.ready = true;
  f.readableAt = 0;
  f.mask = 0n;
  if (f.layout) f.resume = { key: f.layout.key, offset: f.target };
  // spreadFolio installs the new pose before prepareReading rebuilds both.
  f.layout = f.readArea = null;
  f.spots.length = 0;
  deep.open = 1;
}

function togglePair() {
  const f = poemForAction();
  if (!f) return;
  rememberVista();
  deep.clean = false;
  if (deep.pair) deep.pair = null;
  else {
    const next = neighbor(f.a, 1) ?? textsInWorld[mod(f.a.volume + 1, textsInWorld.length)];
    if (!next || next === f.a || next.l !== 1) return;
    settleForPair(f);
    deep.pair = f;
    enterNode(next);
    if (topScene() === f) deep.pair = null;
  }
  updateBar();
  scheduleSave();
}

function recite() {
  const s = poemForAction();
  if (!s) return;
  const units = BigInt(s.a.units.length);
  s.markedUnit = -1;
  s.mask = s.mask ? 0n : (1n << units) - 1n;
  updateBar();
}

function readSpace() {
  const f = topScene();
  if (!f) return;
  if (f.a.l === 2) {
    enterNode(firstOnShelf(f));
    return;
  }
  deep.clean = !deep.clean;
  if (deep.clean) deep.pair = null;
  updateBar();
  scheduleSave();
}

export {
  OPEN_TIME,
  neighbor,
  chartNames,
  clearDepth,
  deep,
  depthBar,
  enterNode,
  farDepth,
  firstOnShelf,
  indexMap,
  makeScene,
  mounted,
  readSpace,
  recite,
  restorePage,
  retreat,
  togglePair,
  topScene,
  turnPage,
  turnRandom,
};
