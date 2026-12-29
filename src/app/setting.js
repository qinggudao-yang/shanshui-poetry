import { invalidateInk } from './invalidation.js';
import { resetWheelOwner } from './input-state.js';
import { syncStudio, openStudio } from '../press/studio.js';
import { deep, topScene } from './depth-state.js';
import { $, display, preferences, loop, front } from './session.js';
import { initIndex } from './map.js';
import { scheduleSave } from './records.js';
import { setHover } from './hover.js';
import { requestPlate } from '../edition/scenery.js';
import { copy } from '../edition/copy.js';

export function changed() {
  syncStudio();
  invalidateInk();
  loop.wake();
  scheduleSave();
}
/** @param {ToggleKey} key */
export function toggleSetting(key) {
  const f = topScene();
  if (key === 'pageVertical' && $('studio').hidden && f && f.over >= 0) f.reference = f.over;
  preferences[key] = !preferences[key];
  if (key === 'pageVertical') {
    resetWheelOwner();
    if (f) requestPlate(f.a);
    if (deep.pair) requestPlate(deep.pair.a);
  }
  if (key === 'mapVertical') {
    setHover(null);
    initIndex(true);
  }
  if (!preferences.paused) {
    for (const el of key === 'mapVertical' ? [display.scene, front] : [front]) {
      el.animate([{ opacity: 0.36 }, { opacity: 1 }], { duration: 300, easing: 'ease-out' });
    }
  }
  changed();
}
let lastScale = -Infinity;
/** @param {number} value */
export function setScale(value) {
  const f = topScene(),
    now = performance.now();
  if ($('studio').hidden && f && f.over >= 0 && now - lastScale > 480) f.reference = f.over;
  lastScale = now;
  resetWheelOwner();
  preferences.verseScale = Math.max(75, Math.min(135, Math.round(value / 5) * 5));
  if (f) requestPlate(f.a);
  changed();
}
/** @param {HTMLElement} row @param {(step:number)=>void} [change] */
export function wheelChoice(row, change) {
  let debt = 0,
    last = 0,
    fired = -Infinity;
  row.addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey || event.metaKey || !event.deltaY) return;
      event.preventDefault();
      event.stopPropagation();
      const t = performance.now(),
        d = event.deltaY * (event.deltaMode ? 36 : 1);
      if (t - last > 150 || debt * d < 0) debt = 0;
      last = t;
      debt += d;
      if (Math.abs(debt) < 24 || t - fired < 88) return;
      const sign = Math.sign(debt);
      debt = 0;
      fired = t;
      if (change) {
        change(sign);
        return;
      }
      const buttons = [...row.querySelectorAll('button')],
        i = buttons.findIndex((el) => el.getAttribute('aria-pressed') === 'true');
      buttons[
        i < 0 ? (sign > 0 ? 0 : buttons.length - 1) : (i + buttons.length + sign) % buttons.length
      ].click();
    },
    { passive: false },
  );
}
export function typeOptions() {
  const b = document.createElement('button');
  b.className = 'tool';
  b.id = 'toStudio';
  b.textContent = copy.studioEntry;
  b.onclick = openStudio;
  $('motion').before(b);
}
