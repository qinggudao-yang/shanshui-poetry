import { required } from '../shared/required.js';
import { changed, wheelChoice, toggleSetting, setScale } from './setting.js';
import { closePanel, visit } from './panels.js';
import { invalidateFont } from './invalidation.js';
import { pulseInk } from '../winter/treat.js';
import { journey, letter, cinder, invite } from '../winter/journey.js';
import { atlasState, atlasTick, atlasPreload } from '../press/atlas.js';
import { updateUnfold, reserveUnfold, drawUnfold, bindInward } from '../winter/inward.js';
import { bindStudio, syncStudio, studioSnapshot, permanentFont, restoreStudio } from '../press/studio.js';
import { prepareFaces, warmReadingFaces, usesReadingFace, inkTypeset } from '../press/faces.js';
import { bindCorners } from './corners.js';
import { THEMES } from '../edition/palettes.js';
import { copy } from '../edition/copy.js';
import { setPaint } from '../art/paint.js';
import { bindBar, updateBar } from './commands.js';
import { toast } from './feedback.js';
import { arrows } from './input-state.js';
import { toggleMem } from './navigation.js';
import { applyTheme } from './palette.js';
import { bindDepthActions, chartNames, depthBar, leavePage, deep, indexMap, mounted, restorePage, topScene } from './depth.js';
import { drift, edgeMark, edgeTick, installCurrent, stopDrift } from './edge.js';
import { bindInput } from './input.js';
import { drawHover, groundLayer } from './layers.js';
import { centerZoom, tickDepth } from './lens.js';
import { reuseGeometry, initIndex, place, pickMap } from './map.js';
import { boundPin, pin, pinsLayer } from './pins.js';
import { bindStoreHandlers, loadState, scheduleSave, storeState } from './records.js';
import {
  stage,
  loop,
  $,
  display,
  front,
  hits,
  journalState,
  motion,
  pointerState,
  preferences,
  viewState,
} from './session.js';
import { mapActive, movingKeys, navigatorLayer, paintStatus, penLayer, scopeRect, togglePen, unpeek } from './tools.js';
import { rememberVista } from './trail.js';
import { trail } from './trail-state.js';
import { bindViewport, easeTo, size } from './viewState.js';
import { canvasContext } from '../art/drawing.js';

import { initTide, prepareSky } from '../edition/flow.js';
import { renderSpace } from '../edition/folio.js';
import { warmOverview } from '../edition/overview.js';
import { warmPageArt } from '../edition/page-art.js';
import { warmBoats } from '../edition/imprint.js';
import { addVerseRegions, separatePrints } from '../edition/library.js';
import { prints, setupPress } from '../edition/scenery.js';
import { prepareClose, bootRenderer, fallbackRenderer, typeset } from './compositor.js';

// Wire synchronous actions before either the reader or the prepress entry can use them.
bindBar({ paintStatus, depthBar, syncStudio });
bindDepthActions({ togglePen, unpeek, rememberVista });
bindStoreHandlers({ applyTheme, restorePage, pin, studioSnapshot, permanentFont, restoreStudio });
bindViewport({
  scheduleSave,
  onResize() {
    for (const p of journalState.floats) boundPin(p);
  },
});

let frontHasContent = false, settleTimer = 0, asleep = false;
function cleanReadingSettled() {
  if (!deep.clean || deep.resting !== 1 || !deep.box || deep.box.open < 0.999) return false;
  const f = topScene();
  if (!f || (f.entry && (f.entry.progress < 1 || f.entry.closing))) return false;
  if (Math.abs((f.offset ?? 0) - (f.target ?? 0)) > 0.01) return false;
  if (deep.spread !== Number(!!deep.pair)) return false;
  if (atlasState.fade || display.closePending || pointerState.drag || pointerState.gesture || pointerState.hover)
    return false;
  const p = prints.get(f.a.id);
  if (p && (motion.now - p.arrival < 650 || p.lampPos || (p.rain && p.motif !== 'scroll-folio' && p.motif !== 'shizhuzhai-sprig')))
    return false;
  return true;
}
function keepAnimating() {
  if (motion.cam.x !== motion.dest.x || motion.cam.y !== motion.dest.y ||
      motion.cam.z !== motion.dest.z || arrows.size || drift.active || drift.start || letter.run) {
    asleep = false;
    return true;
  }
  const mode = pointerState.mode;
  if (mode === 'search' || mode === 'saved' || mode === 'help') {
    clearTimeout(settleTimer);
    asleep = true;
    return false;
  }
  if (cleanReadingSettled()) {
    clearTimeout(settleTimer);
    asleep = true;
    return false;
  }
  if (!preferences.paused || display.closePending) {
    asleep = false;
    return true;
  }
  // A dormant view still has one-shot deadlines (hover caption, transient
  // navigator). Wake at those deadlines rather than spinning the frame loop.
  clearTimeout(settleTimer);
  const deadlines = [motion.moveUntil, motion.moveUntil + 1110];
  if (pointerState.hover) deadlines.push(pointerState.hold + 133);
  const next = Math.min(...deadlines.filter(t => t > motion.now));
  if (Number.isFinite(next)) settleTimer = setTimeout(() => loop.wake(), next - motion.now + 1);
  asleep = true;
  return false;
}

function advanceView() {
  journey();
  if (!letter.run) edgeTick();
  if (
    pointerState.flash &&
    (preferences.paused ||
      motion.now - pointerState.flash.t > 812 ||
      drift.active ||
      pointerState.gesture ||
      pointerState.drag ||
      motion.moveUntil > motion.now)
  )
    pointerState.flash = null;
  movingKeys();
  const direct =
    (pointerState.drag?.moved &&
      (pointerState.drag.mode === 'pan' || pointerState.drag.mode === 'explore')) ||
    pointerState.gesture;
  const pace = direct ? Infinity : pointerState.peek ? 29 : 18;
  stage.advance(preferences.paused ? 1 : easeTo(pace));
  atlasTick();
}

/** @param {number} ms */
export function frame(ms) {
  const freeze = pointerState.mode === 'trail';
  if (freeze && trail.frozen) return false;
  if (freeze) trail.frozen = true;
  stage.begin(ms, preferences.paused);
  pulseInk();
  tickDepth(advanceView);
  display.relights.length = 0;
  if (updateUnfold() || !reuseGeometry()) {
    place();
    reserveUnfold();
    prepareClose();
  }
  required(display.render, 'renderer')();
  if (frontHasContent) canvasContext.ctx.clearRect(0, 0, viewState.W, viewState.H);
  hits.length = 0;
  // Every pass must run even when a previous pass already put ink on the front.
  frontHasContent = !!groundLayer();
  if (renderSpace()) frontHasContent = true;
  if (drawUnfold() || drawHover()) frontHasContent = true;
  if (scopeRect()) frontHasContent = true;
  if (navigatorLayer()) frontHasContent = true;
  if (penLayer()) frontHasContent = true;
  if (pinsLayer()) frontHasContent = true;
  if (cinder()) frontHasContent = true;
  if (edgeMark()) frontHasContent = true;
  if ($('map').getAttribute('aria-pressed') !== String(mapActive())) {
    $('map').setAttribute('aria-pressed', String(mapActive()));
    $('map').classList.toggle('on', mapActive());
  }
  let label = Math.round(motion.cam.z * 100) + '%';
  if ($('home').textContent !== label) $('home').textContent = label;
  return !freeze && keepAnimating();
}
async function init() {
  canvasContext.ctx = required(front.getContext('2d'), '2D context');
  setPaint(THEMES.indigo);
  document.title = copy.title;
  const brand = document.querySelector('#brand b');
  if (brand) brand.textContent = copy.title;
  const splash = document.querySelector('#splash span');
  if (splash) splash.textContent = copy.title;
  $('front').setAttribute('aria-label', copy.canvasLabel);
  const titleReady = document.fonts.load('400 36px ShanshuiBrush', copy.title).catch(() => []);
  size();

  addVerseRegions();
  separatePrints();
  indexMap();
  display.atlas = await typeset();
  try {
    display.render = bootRenderer();
  } catch (error) {
    display.render = fallbackRenderer(error);
  }
  bindInput();
  /** @param {Event} event */
  const wake = (event) => {
    const mode = pointerState.mode;
    if ((mode === 'search' || mode === 'saved' || mode === 'help') &&
        (event?.type === 'pointermove' || event?.type === 'pointerleave')) return;
    if (asleep || preferences.paused || mode) {
      motion.now = motion.last = performance.now();
      asleep = false;
    }
    loop.wake();
  };
  for (const event of ['pointerdown','pointerup','pointermove','pointercancel','pointerleave',
    'wheel','keydown','keyup','click','input','change','blur'])
    window.addEventListener(event, wake, { capture: true, passive: true });
  setupPress();
  if (copy.id === 'wenlun') preferences.pageVertical = false;
  loadState();
  initIndex();
  bindStudio({
    changed, wheelChoice, toggleSetting, setScale, initIndex, toast, toggleMem,
    leavePage, closePanel, visit, stopDrift, centerZoom, storeState,
  });
  bindInward(pickMap);
  bindCorners();
  if (mounted()) await prepareFaces(preferences);
  await Promise.all([titleReady, inkTypeset(true)]);
  document.fonts.addEventListener('loadingdone', (event) => {
    invalidateFont();
    if (!asleep || !cleanReadingSettled() || usesReadingFace(preferences, event.fontfaces)) loop.wake();
  });

  initTide();
  prepareSky();
  installCurrent();
  updateBar();
  motion.birth = motion.last = performance.now();
  loop.start(frame, motion.birth);
  /** @param {Action} task */
  const idle = (task) => {
    if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(task, { timeout: 250 });
    else setTimeout(task, 16);
  };
  const warmMap = () => {
    if (!cleanReadingSettled() && pointerState.showingMap === null) warmOverview(chartNames);
  };
  const warm = () => {
    warmReadingFaces(preferences).catch(() => {}).then(() => idle(warmMap));
    warmPageArt();
    warmBoats();
  };
  setTimeout(() => idle(warm), 300);
  invite();
  setTimeout(atlasPreload, 1000);

  // Let the title clear before its place on the river fills with text.
  $('splash').classList.add('ready');
  setTimeout(() => ($('splash').hidden = true), 180);
}
if (!PREPRESS)
  init().catch((e) => {
    $('splash').textContent = '无法绘制　' + e.message;
    throw e;
  });
