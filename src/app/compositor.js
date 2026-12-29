import { required } from '../shared/required.js';
import { strokes } from '../edition/strokes.js';
import { detailReady, fieldInk } from '../press/faces.js';
import { silkTone, tintVerse, winterPass, night } from '../winter/treat.js';
import { paint } from '../art/paint.js';
import { preferences, MW, MH, checks, display, live, loop, motion, pointerState, viewState, drift } from './session.js';
import { canvasContext } from '../art/drawing.js';
import { createWater } from '../render/water.js';
import { takeStreamWarmup } from '../render/streams.js';
import { THEMES, THEME_ORDER } from '../theme/registry.js';
import { createDetail } from '../render/detail.js';
import { createTextRenderer } from '../render/glyphs.js';
import { SONG, fontLibrary } from '../edition/font.js';
import { buildTide, currents, tideFrame } from '../edition/flow.js';
import { createGround } from '../edition/washes.js';
import { N } from '../edition/library.js';
import { deep } from './depth-state.js';
import { EDITION } from 'edition';

// This is the only binding between the three render passes and this edition.
const water = createWater({ strokes, paint, live, pointerState, viewState, buildTide, tideFrame, width: MW, height: MH });
/** @param {number} tier */
const fieldFamily = (tier) => (fieldInk(tier) === 'song' ? null : fontLibrary[fieldInk(tier)].family);
const authorFace = () => fieldFamily(2);
const detail = createDetail({
  paint,
  live,
  viewState,
  display,
  canvasContext,
  face: SONG,
  fieldFamily,
  detailReady,
  silkTone,
  tintVerse,
});
export const { bead, commitStroke, draft, tide } = water;
export const { closeNodes, drawClose, getGlyph, prepareClose, printGlyph } = detail;

/** @type {ReturnType<typeof createTextRenderer>} */
let labels;
/** @type {{gl:GL, backdrop:Backdrop} | undefined} */
let pipelines;
export function typeset() {
  labels = createTextRenderer({
    preferences,
    winterPass(gl, backdrop) {
      const pass = winterPass(gl, backdrop);
      // Let FrameLoop finish the current step before waking a paused view.
      backdrop.warm.wake = () => queueMicrotask(() => loop.wake());
      pipelines = { gl, backdrop };
      return pass;
    },
    silkTone,
    night,
    pointerState,
    MW,
    MH,
    paint,
    nodes: N,
    ground: createGround(
      MW,
      MH,
      N,
      () => currents,
      () => required(display.atlas, 'glyph atlas'),
      authorFace,
      display,
    ),
    face: SONG,
    encoded: EDITION.alpha,
    live,
    viewState,
    display,
    motion,
    checks,
    drift,
    resting: () => deep.resting,
    paintTide: water.paintTide,
    tideRenderer: water.tideRenderer,
    readOpen: () => deep.box?.open ?? 0,
  });
  return labels.typeset();
}
export function bootRenderer() {
  const draw = labels.bootRenderer();
  if (!display.supportsWorldProjection) {
    pipelines = undefined;
    return draw;
  }
  const owner = required(pipelines, 'render pipelines');
  const { gl, backdrop } = owner;
  const { warm, periodic } = backdrop;
  const streams = required(takeStreamWarmup(gl), 'stream preparation');
  /** @type {Map<Generator<boolean | void>, 'paper' | 'streams'>} */
  const jobs = new Map([[required(warm.paper, 'paper preparation'), 'paper']]);
  let started = false, scheduled = false, timer = 0, idle = 0;
  /** @type {ThemeSpec} */
  let initial;
  /** @type {ImageSheet|undefined} */
  let primed;
  let primedWinter = 0;
  const scene = display.scene;
  scene.addEventListener('webglcontextlost', () => {
    clearTimeout(timer);
    if (idle) cancelIdleCallback(idle);
    jobs.clear();
  }, { once: true });

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    if (typeof requestIdleCallback === 'function') idle = requestIdleCallback(step, { timeout: 80 });
    else timer = setTimeout(step, 8);
  }
  /** @param {IdleDeadline} [deadline] */
  function step(deadline) {
    scheduled = false;
    if (owner !== pipelines || gl.isContextLost()) {
      jobs.clear();
      return;
    }
    if (!jobs.size) {
      if (!preferences.atmosphere || !periodic.available || (deep.clean && deep.resting === 1)) return;
      // Only the active winter may fill the single shared reading slot.
      const active = paint.current;
      if (active.winterKind) {
        if (!warm.primeWinter?.(active.winterKind, 3)) return;
      } else warm.primePaper?.(active.materialId);
      if (!periodic.available) return;
      for (const id of THEME_ORDER) {
        if (id === active.id) continue;
        const { winterKind, materialId } = THEMES[id];
        if (winterKind) {
          if (!warm.primeWinter?.(winterKind)) return;
        } else warm.primePaper?.(materialId);
        if (!periodic.available) return;
      }
      primed = backdrop.terrain;
      primedWinter = active.winterKind;
      return;
    }
    const end = performance.now() + Math.min(3, deadline?.timeRemaining() ?? 3);
    const program = gl.getParameter(gl.CURRENT_PROGRAM);
    const vao = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
    const buffer = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
    try {
      for (const [job, kind] of jobs) {
        // Only CPU mesh batches may advance repeatedly in one idle slice.
        // Yield between links and poll KHR at most once per callback.
        let result;
        try {
          do result = job.next();
          while (!result.done && result.value && performance.now() < end);
        } catch {
          jobs.delete(job);
          if (gl.isContextLost()) {
            jobs.clear();
            return;
          }
          continue;
        }
        if (result.done) {
          jobs.delete(job);
          const visible = kind === 'paper' ? preferences.atmosphere : !(deep.clean && deep.resting === 1);
          if (visible && !silkTone()) loop.wake();
        }
      }
    } finally {
      if (!gl.isContextLost()) {
        gl.useProgram(program);
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      }
    }
    if (jobs.size) schedule();
  }
  function render() {
    draw();
    // Switching back before the idle scan finishes can also evict the old silk.
    if (paint.current.winterKind && paint.current.winterKind !== primedWinter) primed = undefined;
    if (!started) {
      started = true;
      initial = paint.current;
      // prepareSky replaces the array between boot and the first frame.
      jobs.set(streams(currents), 'streams');
      timer = setTimeout(schedule, silkTone() ? 400 : 0);
    } else if (paint.current !== initial && jobs.size && !scheduled) {
      clearTimeout(timer);
      schedule();
    } else if (!jobs.size && preferences.atmosphere && primed !== backdrop.terrain && periodic.available) {
      schedule();
    }
  }
  return render;
}
/** @param {unknown} error */
export function fallbackRenderer(error) {
  pipelines = undefined;
  console.warn('WebGL2 初始化失败，改用 Canvas 2D', error);
  return labels.fallbackRenderer();
}
