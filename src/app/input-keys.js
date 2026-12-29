import { centerZoom } from './lens.js';
import { invalidateInk } from './invalidation.js';
import { closeStudio, openStudio } from '../press/studio.js';
import { cycleTheme } from './palette.js';
import { mark, updateBar } from './commands.js';
import { chime, toast } from './feedback.js';
import { setHover } from './hover.js';
import { home, toggleMem } from './navigation.js';
import { mounted, readSpace, recite, retreat, togglePair, topScene, turnPage } from './depth.js';
import { switchEdge } from './edge.js';
import { toggleSetting } from './setting.js';
import { closePanel, help, openSaved, openSearch } from './panels.js';
import { scheduleSave } from './records.js';
import { $, journalState, motion, pointerState, preferences } from './session.js';
import { togglePen, toggleWorld, undoInk, unpeek, updatePeek } from './tools.js';
import { openTrail, stepTrail, trailKey } from './trail.js';
import { stepPage } from '../edition/folio.js';
import { domains } from '../edition/library.js';
import { arrows, endDrag } from './input-state.js';
import { releaseOpening } from './input-wheel.js';

function toggleSound() {
  try {
    preferences.soundOn = !preferences.soundOn;
    if (preferences.soundOn) {
      if (!preferences.audioCtx) preferences.audioCtx = new AudioContext();
      preferences.audioCtx.resume();
      chime(domains[0], true);
    }
  } catch (e) {
    preferences.soundOn = false;
    toast('当前设备无法播放声音');
  }
  updateBar();
}
async function screenMode() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch (e) {
    toast('无法全屏');
  }
}
export function bindKeys() {
  document.onfullscreenchange = () => {
    $('screen').title = document.fullscreenElement ? '退出全屏　F' : '全屏　F';
    $('screen').textContent = document.fullscreenElement ? '还原' : '全屏';
    $('screen').classList.toggle('on', !!document.fullscreenElement);
  };
  $('panel').onclick = (e) => {
    if (e.target === $('panel')) closePanel();
  };
  $('brand').onclick = () => ($('path5').hidden ? home() : retreat());
  $('home').onclick = home;
  $('pair5').onclick = togglePair;
  $('read5').onclick = () => readSpace();
  $('find').onclick = openSearch;
  $('saved').onclick = openSaved;
  $('screen').onclick = screenMode;
  $('sound').onclick = toggleSound;
  $('help').onclick = help;
  $('pinWork').onclick = () => {
    const a = topScene()?.a;
    if (a) mark(a);
  };
  $('less').onclick = () => centerZoom(1 / 1.5);
  $('more').onclick = () => centerZoom(1.5);

  $('recall').onclick = () => (topScene()?.a.l === 1 ? recite() : toggleMem());
  $('clear').onclick = () => {
    journalState.floats = [];
    invalidateInk();
    pointerState.connect = null;
    updateBar();
    scheduleSave();
  };
  window.onkeydown = (e) => {
    if (e.isComposing) return;
    let key = e.key.toLowerCase();
    if (e.target instanceof Element && e.target.closest('input[type="range"], [role="slider"], #studio input, #studio select, #studio textarea') &&
        ['pageup', 'pagedown', 'home', 'end', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key))
      return;
    if (!$('studio').hidden) {
      if (key === 'escape' || (key === 'u' && !e.repeat)) {
        e.preventDefault();
        closeStudio();
        return;
      }
      if (
        e.target instanceof Node && $('studio').contains(e.target) &&
        [' ', 'enter', 'pageup', 'pagedown', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'home', 'end'].includes(key)
      )
        return;
    }
    if ((key === 'enter' || key === ' ') && e.target instanceof Element && e.target.closest('.chrome button')) return;
    if (!e.ctrlKey && !e.altKey && !e.metaKey) {
      if (pointerState.mode === 'trail' && trailKey(e, key)) return;
      if (
        !pointerState.mode &&
        !pointerState.drag &&
        !pointerState.drawing &&
        !pointerState.gesture &&
        !pointerState.peek &&
        !pointerState.inkMode &&
        !pointerState.connect &&
        !e.repeat
      ) {
        if (key === 'y' || key === 'j' || key === 'k') {
          e.preventDefault();
          if (key === 'y') openTrail();
          else stepTrail(key === 'j' ? -1 : 1);
          return;
        }
      }
    }
    if (key === 'escape') {
      if (pointerState.peek) {
        unpeek(false);
        return;
      }
      e.preventDefault();
      if (pointerState.mode) closePanel();
      else if (pointerState.inkMode) togglePen();
      else if (pointerState.drag) endDrag();
      else if (pointerState.connect) {
        pointerState.connect = null;
        updateBar();
      } else if (retreat()) return;
      else if (document.body.classList.contains('hideHUD')) document.body.classList.remove('hideHUD');
      else if (pointerState.hideNames) toggleMem();
      else home();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && key === 'k') {
      e.preventDefault();
      if (pointerState.mode !== 'search') openSearch();
      return;
    }
    if (!pointerState.mode && (e.ctrlKey || e.metaKey) && key === 'z') {
      e.preventDefault();
      undoInk();
      return;
    }
    if (pointerState.mode || pointerState.drawing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (key === 'v' && !e.repeat) {
      toggleSetting(mounted() && topScene()?.a.l === 1 ? 'pageVertical' : 'mapVertical');
      return;
    }
    if (key === 't' && !e.repeat) {
      switchEdge();
      return;
    }
    if (!pointerState.drag && !pointerState.peek && !pointerState.mode && !e.repeat && mounted()) {
      if (key === 'c') {
        e.preventDefault();
        togglePair();
        return;
      }
      if (key === 'backspace') {
        e.preventDefault();
        retreat();
        return;
      }

      if (key === '[' || key === ']' || key === 'pageup' || key === 'pagedown') {
        if (stepPage(key === '[' || key === 'pageup' ? -1 : 1)) e.preventDefault();
        return;
      }
      if (['enter', 'q', 'x', 'd'].includes(key)) {
        e.preventDefault();
        if (key === 'x') recite();
        else readSpace();
        return;
      }
    }
    if ((key === 'arrowleft' || key === 'arrowright') && turnPage(key === 'arrowleft' ? -1 : 1)) {
      e.preventDefault();
      return;
    }
    if (!pointerState.drag && !pointerState.drawing && !pointerState.peek && key.startsWith('arrow')) {
      e.preventDefault();
      arrows.add(key);
      return;
    }
    if (!e.repeat && !pointerState.drag && !pointerState.drawing && !pointerState.peek) {
      if (key === 'g') {
        toggleWorld();
        return;
      }
      if (key === 'p') {
        togglePen();
        return;
      }
      if (key === 'm') {
        $('map').click();
        return;
      }
      if (key === 'e') {
        $('probe').click();
        return;
      }
    }
    if (
      key === ' ' &&
      !pointerState.drag &&
      !pointerState.gesture &&
      !(e.target instanceof Element && e.target.tagName === 'BUTTON' && e.target.matches(':focus-visible'))
    ) {
      e.preventDefault();
      if (!pointerState.peek) {
        pointerState.peek = {
          cam: { ...motion.dest },
          x: pointerState.mx,
          y: pointerState.my,
          far: motion.dest.z < 1.5,
        };
        setHover(null);
        updatePeek();
        updateBar();
      }
      return;
    }
    if (pointerState.peek) return;
    if (key === '+' || key === '=') {
      centerZoom(1.32);
      return;
    }
    if (key === '-' || key === '_') {
      centerZoom(1 / 1.32);
      return;
    }
    if (e.repeat) return;
    /** @type {Record<string, Action>} */
    const acts = {
      u: openStudio,
      '/': openSearch,
      b: openSaved,
      r: toggleMem,

      s: toggleSound,
      f: screenMode,
      h: () => document.body.classList.toggle('hideHUD'),
      home,
      0: home,
      '?': help,
    };
    if (key === 'i') {
      cycleTheme(e.shiftKey ? -1 : 1);
      return;
    }
    const scene = topScene();
    if (key === 'a' && scene) {
      mark(scene.a);
      return;
    }
    if (acts[key]) {
      e.preventDefault();
      acts[key]();
    }
  };
  window.onkeyup = (e) => {
    if (e.key === 'Shift') releaseOpening();
    arrows.delete(e.key.toLowerCase());
    if (e.key === ' ') unpeek();
  };
}
