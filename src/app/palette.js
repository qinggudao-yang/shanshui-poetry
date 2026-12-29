import { required } from '../shared/required.js';
import { abs } from '../shared/math.js';
import { specimen } from '../edition/specimens.js';
import { invalidateInk, invalidateTheme } from './invalidation.js';
import { mod } from '../engine/space.ts';
import { toast } from './feedback.js';
import { scheduleSave } from './records.js';
import { etchTrail } from '../edition/ridge.js';
import { trail } from './trail-state.js';
import { topScene, deep } from './depth-state.js';
import { resetPlates, requestPlate } from '../edition/scenery.js';
import { resetSigns } from '../edition/signs.js';
import { $, drift, pointerState, loop } from './session.js';
import { setPaint, rgba, T } from '../art/paint.js';
import { THEME_ORDER, THEMES } from '../edition/palettes.js';
// A lit limb and an elliptical terminator, one phase for each paper.
/** @param {number} index */
function moonPhase(index) {
  const angle = ((index + 0.5) * Math.PI * 2) / THEME_ORDER.length;
  const side = angle < Math.PI ? 1 : 0;
  const x = Math.cos(angle);
  const radius = Math.abs(x * 15).toFixed(3);
  return 'M36 10A15 15 0 0 ' + side + ' 36 40A' + radius + ' 15 0 0 ' + (x > 0 ? 1 - side : side) + ' 36 10Z';
}

/** @param {string} id */
function applyTheme(id, save = true, announce = false) {
  const th = THEME_ORDER.includes(id) ? THEMES[id] : THEMES.indigo;
  setPaint(th);
  const root = document.documentElement;
  root.style.colorScheme = th.light ? 'light' : 'dark';
  const trace =
    'linear-gradient(' +
    rgba(th.bg255, 0.48) +
    ',' +
    rgba(th.bg255, 0.86) +
    ' 20%,' +
    rgba(th.bg255, 0.94) +
    ' 80%,' +
    rgba(th.bg255, 0.48) +
    ')';
  for (const [k, val] of [
    ['--bg', th.bg],
    ['--bg-soft', rgba(th.bg255, 0.98)],
    ['--bg-clear', rgba(th.bg255, 0)],
    ['--iv', th.ink],
    ['--brand', th.brand],
    ['--btn', th.btn],
    ['--btn-hi', th.btnHi],
    ['--dim', th.dim],
    ['--muted', th.muted],
    ['--hover-bg', th.hoverBg],
    ['--line', th.line],
    ['--line-strong', th.lineStrong],
    ['--card', th.card],
    ['--card-border', th.cardBorder],
    ['--toast-bg', th.toastBg],
    ['--backdrop', th.backdrop],
    ['--search-backdrop', th.searchBackdrop],
    ['--trace-bg', trace],
    ['--shadow', th.shadow],
    ['--accent', th.accent],
    ['--seal', th.seal],
  ])
    root.style.setProperty(k, val);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', th.bg);
  const btn = $('paper');
  if (btn) {
    required(btn.querySelector('span'), 'label').textContent = th.name;
    $('phase').setAttribute('d', moonPhase(THEME_ORDER.indexOf(th.id)));
    btn.title = '纸墨：' + th.name + ' · ' + th.sub + '　I';
    btn.setAttribute('aria-label', '纸墨设色：当前' + th.name + '，点击切换');
  }
  invalidateTheme();
  resetSigns();
  resetPlates();
  const scene = topScene();
  if (scene) {
    requestPlate(scene.a);
    if (deep.pair) requestPlate(deep.pair.a);
  }
  if (pointerState.mode === 'trail') {
    trail.frozen = false;
    loop.wake();
    const stops = document.getElementById('stops');
    if (stops?.isConnected) etchTrail(stops, trail.entries);
  }
  if (save) scheduleSave();
  if (announce) toast(th.name + '　·　' + th.sub);
}
function cycleTheme(step = 1) {
  const idx = THEME_ORDER.indexOf(T.id);
  applyTheme(THEME_ORDER[mod((idx < 0 ? 0 : idx) + step, THEME_ORDER.length)], true, true);
}
export { applyTheme, cycleTheme };

export function currentOptions() {
  const wrap = document.createElement('div');
  wrap.className = 'swatches';
  wrap.setAttribute('role', 'radiogroup');
  wrap.setAttribute('aria-label', '纸墨设色');
  for (const id of THEME_ORDER) {
    const th = THEMES[id],
      btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'swatch';
    btn.dataset.themeId = id;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(T.id === id));
    const dot = document.createElement('i');
    dot.setAttribute('aria-hidden', 'true');
    dot.innerHTML = specimen(th);
    btn.style.setProperty('--proof-ink', th.heading);
    btn.style.setProperty('--proof-sub', th.ink);
    btn.tabIndex = T.id === id ? 0 : -1;
    const text = document.createElement('span');
    text.innerHTML = '<b>' + th.name + '</b><small>' + th.sub + '</small>';
    btn.append(dot, text);
    btn.onclick = () => {
      if (id === T.id) return;
      applyTheme(id, true, false);
      for (const c of wrap.children) {
        if (!(c instanceof HTMLElement)) continue;
        const selected = c.dataset.themeId === id;
        c.setAttribute('aria-checked', String(selected));
        c.tabIndex = selected ? 0 : -1;
      }
    };
    wrap.append(btn);
  }
  // Keep ordinary scrolling for the rest of the preferences sheet.
  /** @param {number} index */
  const choose = (index) => {
    const btn = wrap.children[(index + wrap.children.length) % wrap.children.length];
    if (!(btn instanceof HTMLButtonElement)) return;
    btn.focus({ preventScroll: true });
    btn.click();
  };
  wrap.onkeydown = (e) => {
    const i = THEME_ORDER.indexOf(T.id);
    const n = getComputedStyle(wrap).gridTemplateColumns.split(' ').length;
    const to = {
      ArrowRight: i + 1,
      ArrowLeft: i - 1,
      ArrowUp: i - n,
      ArrowDown: i + n,
      Home: 0,
      End: THEME_ORDER.length - 1,
    }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    choose(to);
  };
  let lastWheel = -Infinity;
  wrap.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || e.altKey || (!e.shiftKey && abs(e.deltaY) >= abs(e.deltaX))) return;
      const delta = e.deltaX || e.deltaY;
      if (!delta) return;
      e.preventDefault();
      if (e.timeStamp - lastWheel < 126) return;
      lastWheel = e.timeStamp;
      choose(THEME_ORDER.indexOf(T.id) + Math.sign(delta));
    },
    { passive: false },
  );
  const div = document.createElement('div');
  div.className = 'preferences';
  div.innerHTML =
    '<label>贴边速度 <input type="range" id="travelSpeed" min=".35" max="1.8" step=".05"><output></output></label><label>流线浓度 <input type="range" id="silk" min="0" max="1.8" step=".1"><output></output></label>';
  $('box').insertBefore(wrap, $('box').children[1]);
  $('box').append(div);
  for (const [key, id] of /** @type {const} */ ([
    ['speed', 'travelSpeed'],
    ['intensity', 'silk'],
  ])) {
    const b = $(id);
    b.value = String(drift[key]);
    const output = required(b.nextElementSibling, id);
    const reflect = () => (output.textContent = Math.round(drift[key] * 100) + '%');
    b.oninput = () => {
      drift[key] = Number(b.value);
      if (key === 'intensity') invalidateInk();
      reflect();
      scheduleSave();
    };
    reflect();
  }
}
