import { updateBar } from './commands.js';
import { clearDepth, mounted } from './depth.js';
import { setHover } from './hover.js';
import { arrows } from './input-state.js';
import { closePanel } from './panels.js';
import { closestPoint } from './projection.js';
import { scheduleSave } from './records.js';
import { MH, MW, homeScale, motion, pointerState } from './session.js';
import { unpeek } from './tools.js';
import { rememberVista } from './trail.js';

function home() {
  if (!mounted()) rememberVista();
  clearDepth();
  pointerState.showingMap = null;
  pointerState.inkMode = false;
  pointerState.hideNames = false;
  arrows.clear();

  unpeek(false);
  closePanel();

  motion.dest = { ...closestPoint(MW / 2, MH / 2), z: homeScale() };
  motion.moveUntil = motion.now + 195;
  pointerState.connect = null;
  setHover(null);
  scheduleSave();
  updateBar();
}
function toggleMem() {
  clearDepth();

  pointerState.hideNames = !pointerState.hideNames;
  setHover(null);
  updateBar();
}

export { home, toggleMem };
