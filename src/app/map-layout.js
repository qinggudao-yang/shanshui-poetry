import { required } from '../shared/required.js';
import { atlasState } from '../press/atlas.js';
import { stage, display, hi, journalState, motion, viewState } from './session.js';
import { projectPoint } from './projection.js';
import { N } from '../edition/library.js';
import { clamp, ease, max, min } from '../shared/math.js';

let visibleStep = 0;

function advanceVisibility() { visibleStep++; }

function visibleCandidates() {
  return atlasState.fade ? N : stage.candidates();
}

/** @param {WorldNode} a */
function refreshEnd(a) {
  if (a && a.visibleAt !== visibleStep) {
    projectPoint(a.x, a.y, a);
    a.fs = a.size * viewState.sc * motion.cam.z;
    a.setAt = 0;
    a.sw = a.fs * (a.vertical ? 1.13 : a.n.length);
    a.sh = a.fs * (a.vertical ? a.n.length : 1.13);
    a.hot = 0;
  }
}

// A glance only opens the lens. On a pause, bring up the selected line,
// its matching half and title. The rest of a long poem stays in place.
/** @param {WorldNode} a @param {WorldNode} focus */
function response(a, focus) {
  if (focus.l === 2) return a.l ? 0.32 : a.keyline ? 0.13 : 0.04;
  if (focus.l === 1) return a.l ? 0.41 : a.keyline ? 0.48 : 0.23;
  if (a.l) return 0.43;
  if (a.p === focus.p && a.unit === focus.unit) return 0.72;
  return 0.14;
}

/** @param {WorldNode} a */
function onSheet(a) {
  return (
    a.px + a.sw * 0.64 >= -5 &&
    a.px - a.sw * 0.64 <= viewState.W + 5 &&
    a.py + a.sh >= 0 &&
    a.py - a.sh <= viewState.H
  );
}

// Mirror the world shader for a single hit or overlay. Never advance animation here.
/** @param {WorldNode} a */
function projectDirect(a) {
  const f = required(display.gpuFrame, 'projection frame'), k = motion.cam.z;
  projectPoint(a.x, a.y, a);
  const dx = a.px - f.fx, dy = a.py - f.fy, d = dx * dx + dy * dy;
  const r = 1 - min(1, d * f.inv), bend = f.lens * r * r;
  const hot = a.hot, active = f.focus === a, marked = journalState.marked.has(a.id);
  a.px += dx * bend;
  a.py += dy * bend;
  a.fs = viewState.sc * k * a.size * (1 + bend * .56 + (active ? .128 : .064) * hot);
  a.sw = a.fs * (a.vertical ? 1.13 : a.n.length);
  a.sh = a.fs * (a.vertical ? a.n.length : 1.13);
  a.rot = a.ang * (1 - hot) * max(.2, 1 - .18 * (k - 1));
  a.vector = false;
  a.detail = -0;
  a.setAt = 0;
  let alpha = min(1, a.op + min(.22, (k - 1) * .13) + (active ? .23 : .09) * r * f.force +
    .64 * hot + (marked ? .25 : 0));
  if (!marked && !active) {
    if (!a.l) alpha *= 1 - f.fineInk * (a.keyline ? .29 : 1);
    alpha *= 1 - f.relief * a.pressure * (1 - min(1, hot * 2.1));
    alpha *= 1 - (hi.has(a) ? (a.l ? 0 : .41) : 1) * f.focusStrength * ease(1 - d * f.farLimit);
  }
  const haze = marked ? 0 : f.far * (1 - min(1, hot * 1.65));
  if (!a.l) alpha *= 1 - .74 * haze * (a.wave - (a.keyline ? .115 : 0));
  if (a.l === 1) alpha *= 1 - (.44 - .43 * a.lit) * haze;
  if (f.tone) alpha = min(1, alpha * (f.tone >= 2 && a.carmine ? 1.41 : 1) *
    (a.l === 2 ? 1.11 : a.l ? 1.08 : 1.13 + .21 * f.far));
  if (!a.l) alpha += f.raise * (1 - alpha);
  a.alpha = clamp(alpha, 0, 1) * atlasState.weights[a.rank];
}

export { visibleStep, projectDirect, response, visibleCandidates, onSheet, advanceVisibility, refreshEnd };
