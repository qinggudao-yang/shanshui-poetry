import { preferences, $, pointerState, front, motion } from '../app/session.js';
import { setAtlas, nearbyLevel } from './atlas.js';
import { pairings, pressRoles, fontLibrary } from '../edition/font.js';
import { copy } from '../edition/copy.js';
import { activateFontFamily, prepareFaces, freshInk, inkTypeset, ensureFace } from './faces.js';
import { topScene, mounted, deep } from '../app/depth-state.js';
import { setHover } from '../app/hover.js';
import { activeSheet } from './composition.js';
import { lineAt, planReading, visibleCells } from '../edition/verse-layout.js';
import { bindZoomRule } from './zoom-rule.js';
import { clamp } from '../shared/math.js';
import { mod } from '../engine/space.ts';
import { studio, studioState, validDesk, permanentFont, studioSnapshot } from './studio-state.js';
import { measureDesk, syncStudio, genreSample, zoomRules, examplePoem } from './studio-view.js';

/** @type {StudioHandlers} */
let actions;

/** @type {[string,number,...string[]][]} */
const variants = [
  ['全卷', 15, ...pairings[0].slice(1, 4)],
  ['篇目', 3, 'kxi', 'huotype', 'noto'],
  ['名句', 5, 'brush', 'noto', 'qiji'],
  ['诗海', 13, 'chankai', 'noto', 'huotype'],
];

const resetRanges = () => Array.from({ length: 4 }, () => [42, 1200]);

// A new typeface or size makes a new reading plan. Use the reader's normal
// resume path so proofing doesn't snap a long poem back to a line centre.
function keepReadingPosition() {
  const { pageVertical, verseScale, verseFont } = preferences;
  for (const scene of [topScene(), deep.pair]) {
    if (!scene?.layout || scene.a.l !== 1 || pageVertical !== scene.layout.vertical) continue;
    const mini = scene.layout.mini, narrow = scene.wasNarrow;
    const plan = narrow || mini
      ? planReading(scene.a, !!narrow, pageVertical, verseScale, verseFont, fontLibrary[verseFont].scale, mini)
      : activeSheet(scene.a);
    if (plan === scene.layout) continue;
    const offset = clamp(scene.offset, 0, plan.limit);
    const ref = scene.reference ?? lineAt(scene.layout, scene.offset);
    scene.reference = ref;
    const kept = visibleCells(plan, offset).some((c) => c.i === ref && (c.opacity ?? 1) >= 0.72);
    scene.resume = kept ? { key: plan.key, offset } : null;
  }
}

/** @param {number} value */
function deskScale(value) {
  if (clamp(value, 75, 135) === preferences.verseScale) return;
  actions.setScale(value);
  keepReadingPosition();
}

function updateLetters() {
  keepReadingPosition();
  const token = ++studio.recheck;
  prepareFaces(preferences).then(() => {
    if (studio.recheck !== token) return;
    freshInk();
  });
  inkTypeset();
}

function commitDesk() {
  if (studio.mode === 4) studio.custom = studioState();
  actions.changed();
}

/** @param {Desk} s */
function assignDesk(s, mapOnly = false) {
  if (!validDesk(s)) return;
  cancelLetter();
  const prev = preferences.mapVertical;
  preferences.mapVertical = s.mapVertical;
  if (!mapOnly) {
    preferences.pageVertical = s.pageVertical;
    preferences.verseScale = s.verseScale;
    preferences.settingLines = s.settingLines;
    preferences.atmosphere = s.atmosphere;
  }
  s.fonts.forEach((font, i) => {
    if (!mapOnly || i < 3) preferences[pressRoles[i][0]] = font;
  });
  studio.mode = s.mode;
  if (prev !== preferences.mapVertical) actions.initIndex(true);
  setAtlas(
    s.mask,
    s.ranges.map((r) => r.slice()),
  );
  updateLetters();
  commitDesk();
}

/** @param {number} i */
function pickView(i) {
  if (studio.mode === 4) studio.custom = studioState();
  if (i === 4) {
    if (studio.custom) assignDesk(studio.custom, true);
    else {
      studio.mode = 4;
      commitDesk();
    }
    return;
  }
  const [, mask, ...ids] = variants[i];
  const snap = studioState();
  snap.mask = mask;
  snap.ranges = resetRanges();
  snap.mode = i;
  snap.fonts.splice(0, 3, ...ids);
  assignDesk(snap, true);
}

/** @param {number} i @param {number} side @param {number} [x] */
function adjustLayers(i, side, x) {
  const { mask, ranges } = studioState();
  if (side < 0 && mask === 1 << i) {
    actions.toast('至少保留一层文字');
    return;
  }
  if (side >= 0 && x !== undefined) ranges[i][side] = x;
  setAtlas(side < 0 ? mask ^ (1 << i) : mask, ranges);
  studio.mode = 4;
  commitDesk();
}

let trialVersion = 0;

function cancelLetter() {
  clearTimeout(studio.delay);
  trialVersion++;
  const p = studio.peek;
  if (!p) return;
  studio.peek = null;
  preferences[p.k] = p.original;
  updateLetters();
  freshInk();
}

/** @param {string} id */
function tryLetter(id) {
  clearTimeout(studio.delay);
  const k = pressRoles[studio.role][0],
    trial = ++trialVersion;
  studio.delay = setTimeout(async () => {
    await ensureFace(id);
    if (trial !== trialVersion || $('studio').hidden) return;
    const original = permanentFont(k);
    if (preferences[k] === id) return;
    studio.peek = { original, k };
    preferences[k] = id;
    updateLetters();
    freshInk();
  }, 90);
}

/** @param {string} id */
function useLetter(id) {
  clearTimeout(studio.delay);
  trialVersion++;
  studio.peek = null;
  const [k] = pressRoles[studio.role];
  preferences[k] = id;
  updateLetters();
  commitDesk();
}

/** @param {string} id @param {string[]} names @param {(i:number)=>void} action */
function deskButtons(id, names, action, cycling = true) {
  const row = $(id);
  for (const [i, name] of names.entries()) {
    const b = document.createElement('button');
    b.textContent = name;
    b.onclick = () => action(i);
    row.append(b);
  }
  if (cycling) actions.wheelChoice(row);
}

function openStudio() {
  actions.closePanel();
  actions.stopDrift();
  setHover(null);
  $('studio').hidden = false;
  measureDesk();
  studio.tab = topScene()?.a.l === 1 ? 'page' : 'map';
  studio.role = studio.tab === 'page' ? 5 : 0;
  syncStudio();
  $('deskScroll').scrollTop = 0;
  $('studio').focus({ preventScroll: true });
}

function closeStudio() {
  if (!$('studio') || $('studio').hidden) return;
  cancelLetter();
  studio.hover = false;
  $('studio').hidden = true;
  studio.inset = 0;
  if (!pointerState.mode) front.focus({ preventScroll: true });
}

/** @param {unknown} saved */
export function restoreStudio(saved) {
  if (!saved || typeof saved !== 'object') return false;
  if ('current' in saved && validDesk(saved.current)) {
    const s = saved.current;
    studio.mode = s.mode;
    if ('mine' in saved && validDesk(saved.mine)) studio.mine = saved.mine;
    if ('custom' in saved && validDesk(saved.custom)) studio.custom = saved.custom;
    setAtlas(s.mask, s.ranges, true);
    return true;
  }
  return false;
}

/** @param {StudioHandlers} handlers */
export function bindStudio(handlers) {
  actions = handlers;
  const host = $('studio');
  new ResizeObserver(measureDesk).observe(host);
  new ResizeObserver(() => {
    if (!host.hidden && studio.tab === 'page') genreSample();
  }).observe($('leafSample'));
  $('returnToInk').onclick = () => {
    if (pointerState.hideNames) actions.toggleMem();
    const level = nearbyLevel();
    if (level != null) return actions.centerZoom(level / (100 * motion.dest.z));
    const { mask, ranges } = studioState();
    const first = ranges.findIndex((_, i) => mask & (1 << i));
    ranges[first] = [42, 1200];
    setAtlas(mask, ranges, true);
    studio.mode = 4;
    commitDesk();
    actions.toast('已放宽首个启用字阶的缩放范围');
  };
  host.onpointerenter = () => {
    studio.hover = true;
    actions.stopDrift();
  };
  host.onpointerleave = () => {
    studio.hover = false;
    cancelLetter();
  };
  // Choice rows handle their own wheel packets. The rest of the sheet
  // scrolls locally, including when the pointer is on a header or margin.
  host.addEventListener('wheel', (e) => {
    e.stopPropagation();
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) return;
    const scroller = $('deskScroll');
    const unit = e.deltaMode === 2 ? scroller.clientHeight : e.deltaMode === 1 ? 20 : 1;
    scroller.scrollTop += e.deltaY * unit;
  }, { passive: false });
  $('inkDesk').onclick = () => ($('studio').hidden ? openStudio() : closeStudio());
  $('foldDesk').onclick = closeStudio;
  [...$('deskTabs').querySelectorAll('button')].forEach(
    (b, i) =>
      (b.onclick = () => {
        cancelLetter();
        studio.tab = b.dataset.pane ?? 'map';
        syncStudio();
        $('deskScroll').scrollTop = 0;
      }),
  );
  actions.wheelChoice($('deskTabs'));
  deskButtons('views', [...variants.map((a) => a[0]), '自选'], pickView);
  for (const [i, label] of copy.studioLayers.entries()) {
    const row = document.createElement('div'),
      b = document.createElement('button');
    b.textContent = label;
    b.onclick = () => adjustLayers(i, -1);
    row.append(b);
    zoomRules.push(bindZoomRule(row, label, (side, value) => adjustLayers(i, side, value), actions.wheelChoice));
    $('layers').append(row);
  }
  for (const [id, key] of /** @type {[string,ToggleKey][]} */ ([
    ['mapDir', 'mapVertical'],
    ['pageDir', 'pageVertical'],
  ])) {
    deskButtons(id, ['横排', '竖排'], (i) => {
      if (!!i !== preferences[key]) actions.toggleSetting(key);
      commitDesk();
    });
  }
  deskButtons('atmos', ['纯色', '烟岚'], (i) => {
    preferences.atmosphere = !!i;
    commitDesk();
  });
  deskButtons(
    'pairings',
    pairings.map((a) => a[0]),
    (i) => {
      cancelLetter();
      pressRoles.forEach(([k], j) => (preferences[k] = pairings[i][j + 1]));
      updateLetters();
      commitDesk();
    },
  );
  let keys = [
    'qiji',
    'kxi',
    'huotype',
    'chankai',
    'fang',
    'kai',
    'brush',
    'script',
    'mao',
    'zhen',
    'hand',
    'wei',
    'noto',
    'heavy',
    'song',
  ].filter((k) => fontLibrary[k]);
  /** @param {number} i @param {number} d */
  function stepFace(i, d) {
    cancelLetter();
    studio.role = i;
    useLetter(keys[mod(keys.indexOf(preferences[pressRoles[i][0]]) + d, keys.length)]);
  }
  for (const [i, [, label]] of pressRoles.entries()) {
    const b = document.createElement('button'),
      tag = document.createElement('span'),
      value = document.createElement('b');
    tag.textContent = (i < 3 ? '卷面' : '诗页') + ' · ' + label;
    value.style.fontSize = '16px';
    b.append(tag, value);
    b.onclick = () => {
      cancelLetter();
      studio.role = i;
      syncStudio();
    };
    actions.wheelChoice(b, (d) => stepFace(i, d));
    $('deskRoles').append(b);
  }
  // Installing the family on every button makes CSS request even clipped samples.
  /** @type {Set<HTMLButtonElement>} */
  const visible = new Set();
  let loading = false;
  /** @param {HTMLButtonElement} button */
  async function preview(button) {
    const key = button.dataset.key, sample = button.firstElementChild;
    if (!key || !(sample instanceof HTMLElement)) return;
    const family = fontLibrary[key].family;
    if (family.includes('ShanshuiVerse')) await activateFontFamily('ShanshuiVerse');
    if (await ensureFace(key)) sample.style.fontFamily = family;
  }
  async function nextPreview() {
    if (loading || !visible.size || host.hidden || studio.tab !== 'type') return;
    const button = visible.values().next().value;
    if (!button) return;
    visible.delete(button);
    loading = true;
    try {
      await preview(button);
    } finally {
      loading = false;
      requestAnimationFrame(nextPreview);
    }
  }
  const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
    for (const entry of entries) {
      const button = entry.target;
      if (!(button instanceof HTMLButtonElement)) continue;
      const sample = button.firstElementChild;
      if (entry.isIntersecting && sample instanceof HTMLElement && !sample.style.fontFamily) visible.add(button);
      else visible.delete(button);
    }
    nextPreview();
  }, { root: $('deskScroll') });
  for (const key of keys) {
    const { label, scale } = fontLibrary[key],
      b = document.createElement('button'),
      tag = document.createElement('span'),
      value = document.createElement('b');
    value.textContent = '云深';
    tag.textContent = label;
    value.style.fontSize = scale * 22 + 'px';
    b.dataset.key = key;
    value.setAttribute('aria-hidden', 'true');
    b.append(value, tag);
    b.onclick = () => useLetter(key);
    const inspect = () => {
      visible.delete(b);
      preview(b);
      tryLetter(key);
    };
    b.onpointerenter = inspect;
    b.onfocus = () => {
      if (b.matches(':focus-visible')) inspect();
    };
    b.onblur = () => {
      if (!b.matches(':hover')) cancelLetter();
    };
    $('letterChoice').append(b);
    observer?.observe(b);
  }
  $('letterChoice').onpointerleave = cancelLetter;
  actions.wheelChoice($('letterChoice'), (d) => stepFace(studio.role, d));
  deskButtons('lineStyle', ['自动', '每句一列', '连续排版'], (i) => {
    preferences.settingLines = ['auto', 'clause', 'text'][i];
    keepReadingPosition();
    commitDesk();
  });
  $('verseScale').oninput = () => deskScale(+$('verseScale').value);
  const [minus, plus, reset] = $('scaleLine').querySelectorAll('button');
  minus.onclick = () => deskScale(preferences.verseScale - 5);
  plus.onclick = () => deskScale(preferences.verseScale + 5);
  reset.onclick = () => deskScale(100);
  actions.wheelChoice($('scaleLine'), (d) => deskScale(preferences.verseScale - d * 5));
  $('lookAtMap').onclick = () => {
    if (mounted()) actions.leavePage();
    syncStudio();
  };
  $('sampleNow').onclick = $('showExample').onclick = () => {
    cancelLetter();
    if (topScene()?.a.l === 1) actions.leavePage();
    else actions.visit(examplePoem());
    syncStudio();
  };
  $('resetDesk').onclick = () =>
    assignDesk({
      mask: 15,
      ranges: resetRanges(),
      mode: 0,
      mapVertical: false,
      pageVertical: true,
      atmosphere: true,
      settingLines: 'auto',
      verseScale: 100,
      fonts: pairings[0].slice(1),
    });
  $('saveMine').onclick = () => {
    cancelLetter();
    studio.mine = studioState();
    if (actions.storeState()) actions.toast('搭配已保存');
    syncStudio();
  };
  $('applyMine').onclick = () => { if (studio.mine) assignDesk(studio.mine); };
}

export { studio, permanentFont, studioSnapshot, openStudio, closeStudio, syncStudio };
