import { required } from '../shared/required.js';
import { invalidateInk } from './invalidation.js';
import { letter } from '../winter/letter.js';
import { fontLibrary, pressRoles } from '../edition/font.js';
import { T } from '../art/paint.js';
import { catalog, N } from '../edition/library.js';
import { stage, portrait, viewState, motion, pointerState, preferences, journalState, drift } from './session.js';
import { deep, syncDepthStore } from './depth-state.js';
import { toast } from './feedback.js';
import { THEME_ORDER } from '../edition/palettes.js';
import { copy } from '../edition/copy.js';
import { clamp } from '../shared/math.js';

// Controllers own the UI effects of restoring a validated field. The store
// owns the on-disk format and must sample the live desk on every save.
/** @type {StoreHandlers["applyTheme"]} */
let applyTheme;
/** @type {StoreHandlers["restorePage"]} */
let restorePage;
/** @type {StoreHandlers["pin"]} */
let pin;
/** @type {StoreHandlers["studioSnapshot"]} */
let studioSnapshot;
/** @type {StoreHandlers["permanentFont"]} */
let permanentFont;
/** @type {StoreHandlers["restoreStudio"]} */
let restoreStudio;
/** @param {StoreHandlers} handlers */
export function bindStoreHandlers(handlers) {
  ({ applyTheme, restorePage, pin, studioSnapshot, permanentFont, restoreStudio } = handlers);
}

// Reading positions and strokes belong to a layout. Favorites and links
// follow the work, independent of device orientation and build whitespace.
const prefix = copy.storagePrefix + location.pathname;
const legacy = copy.legacyPrefix + location.pathname;
const orientation = portrait ? '.portrait' : '.landscape';
const viewKey = prefix + orientation;
/** @param {string} key */
const slot = (key) => required(catalog.slot(key), 'work index');
/** @param {number} index */
const ref = (index) => required(catalog.at(index), 'work reference').id;
/** @template I,O @param {SavedPage<I>} row @param {(key:I)=>O} convert @returns {SavedPage<O>} */
function page([id, ...position], convert) {
  return [convert(id), ...position];
}
/** @template I,O @param {Passage<I>} value @param {(key:I)=>O} convert @returns {Passage<O>} */
const passage = (value, convert) => ({
  ...value,
  pages: value.pages.map((v) => page(v, convert)),
  pair: value.pair && page(value.pair, convert),
});
// The two legacy-compatible keys are envelopes. Each property has its own
// load status and last committed local value, independent of the other tabs.
/** @type {SaveGroup} */
const shared = { key: prefix, fallback: legacy, fields: new Map(), loaded: false, failed: false, data: {} };
/** @type {SaveGroup} */
const view = { key: viewKey, fallback: legacy + orientation, fields: new Map(), loaded: false, failed: false, data: {} };
/** @param {unknown} v @returns {v is Record<string,unknown>} */
const object = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
/** @param {unknown} k */
function known(k) {
  const i = typeof k === 'string' ? catalog.slot(k) : undefined;
  return i == null ? undefined : N[i];
}
/** @param {SaveGroup} group */
function readEnvelope(group) {
  const raw = localStorage.getItem(group.key) ?? localStorage.getItem(group.fallback);
  if (raw === null) return {};
  const value = JSON.parse(raw);
  if (!object(value)) throw new Error('存档格式错误');
  return value;
}
function sharedSnapshot() {
  return {
    marks: Array.from(journalState.marked, ref),
    lines: journalState.myLines.map((pair) => pair.map(ref)),
    theme: T.id,
    cornerMode: preferences.cornerMode,
    cornerScale: preferences.cornerScale,
    cornerZone: preferences.cornerZone,
    mapVertical: preferences.mapVertical,
    pageVertical: preferences.pageVertical,
    typography: studioSnapshot(),
    settingLines: preferences.settingLines,
    atmosphere: preferences.atmosphere,
    verseScale: preferences.verseScale,
    ...Object.fromEntries(pressRoles.map(([key]) => [key, permanentFont(key)])),
    paused: preferences.manualPause,
    edge: drift.enabled,
    edgeSpeed: drift.speed,
    silk: drift.intensity,
  };
}
function viewSnapshot() {
  const saved = syncDepthStore();
  return {
    cam: pointerState.peek?.cam ?? motion.dest,
    notes: journalState.handwriting,
    passage: saved && passage(saved, ref),
    pins: journalState.floats.map((p) => [ref(p.a.id), p.x / viewState.W, p.y / viewState.H]),
  };
}
/** @param {SaveGroup} group */
function loadGroup(group) {
  group.fields.clear();
  group.failed = false;
  try {
    group.data = readEnvelope(group);
    group.loaded = true;
  } catch {
    group.data = {};
    group.loaded = false;
  }
}
/** @param {SaveGroup} group @param {string} key @param {(value:unknown)=>unknown} apply */
function restore(group, key, apply) {
  const state = { loaded: group.loaded, dirty: false };
  group.fields.set(key, state);
  if (!Object.hasOwn(group.data, key)) return;
  try {
    state.loaded = apply(group.data[key]) !== false;
  } catch {
    state.loaded = false;
  }
}
/** @param {SaveGroup} group @param {Record<string,unknown>} values */
function baseline(group, values) {
  for (const [key, value] of Object.entries(values))
    required(group.fields.get(key), key).saved = JSON.stringify(value);
  group.data = {};
}
/** @param {unknown} row @returns {row is SavedPage<string>} */
function validPage(row) {
  if (!Array.isArray(row)) return false;
  const node = known(row[0]);
  if (!node?.l) return false;
  return row.slice(1, 5).every((n) => n == null || Number.isSafeInteger(n)) &&
    (row[1] == null || row[1] === -1 || !!node.k[row[1]]) &&
    (row[5] == null || (object(row[5]) && typeof row[5].line === 'number' && Number.isInteger(row[5].line) &&
      !!node.k[row[5].line] && (row[5].key == null || typeof row[5].key === 'string') &&
      (row[5].offset == null || Number.isFinite(row[5].offset))));
}
/** @param {unknown} value @returns {value is CameraState} */
const validCamera = (value) => stage.restoredCamera(value) !== null;
/** @param {unknown} q */
function restorePassage(q) {
  if (q === null) return true;
  if (!object(q) || !Array.isArray(q.pages) || !q.pages.length || q.pages.length > 2 ||
      !q.pages.every(validPage) || (q.clean != null && typeof q.clean !== 'boolean')) return false;
  const { origin, anchor } = q;
  const current = known(q.pages[q.pages.length - 1][0]);
  if (!validCamera(origin) || !validCamera(anchor) || !current) return false;
  if (q.pages.length === 2 && known(q.pages[0][0]) !== current.p) return false;
  const pair = validPage(q.pair) && known(q.pair[0])?.l === 1 &&
    current.l === 1 && known(q.pair[0]) !== current ? q.pair : null;
  const saved = { pages: q.pages, pair, origin, anchor, clean: q.clean === true };
  if (!letter.waiting && !restorePage(passage(saved, slot))) return false;
  return q.pair == null || pair !== null;
}
/** @param {SaveGroup} group @param {string} key @param {(row:unknown)=>boolean} accept */
function restoreList(group, key, accept) {
  restore(group, key, (rows) => {
    if (!Array.isArray(rows)) return false;
    let complete = true;
    for (const row of rows) if (!accept(row)) complete = false;
    return complete;
  });
}
/** @param {unknown} value @returns {value is number} */
const finite = (value) => Number.isFinite(value);
/** @param {readonly string[]} options */
function choice(options) {
  /** @param {unknown} v @returns {v is string} */
  return (v) => typeof v === 'string' && options.includes(v);
}
/** @template T @param {string} key @param {(value:unknown)=>value is T} valid @param {(value:T)=>void} assign */
function restorePreference(key, valid, assign) {
  restore(shared, key, (value) => {
    if (!valid(value)) return false;
    assign(value);
  });
}
export function loadState() {
  clearTimeout(timer);
  timer = undefined;
  loadGroup(shared);
  loadGroup(view);
  let theme = shared.data.paper === true ? 'xuan' : 'indigo';
  restorePreference('theme', choice(THEME_ORDER), (v) => theme = v);
  applyTheme(theme, false);
  for (const [key, values] of /** @type {const} */ ([['cornerMode', ['auto', 'text', 'fixed']], ['settingLines', ['auto', 'clause', 'text']]]))
    restorePreference(key, choice(values), (v) => preferences[key] = v);
  for (const key of /** @type {const} */ (['atmosphere', 'pageVertical', 'mapVertical', 'paused', 'edge']))
    restorePreference(key, (v) => typeof v === 'boolean', (v) => {
      if (key === 'edge') drift.enabled = v;
      else preferences[key] = v;
    });
  for (const [key] of pressRoles)
    restorePreference(key, choice(Object.keys(fontLibrary)), (v) => preferences[key] = v);
  restorePreference('cornerScale', finite, (v) => preferences.cornerScale = clamp(v, 0.6, 1));
  restorePreference('cornerZone', finite, (v) => preferences.cornerZone = clamp(v, 16, 48));
  restorePreference('verseScale', finite, (v) => preferences.verseScale = clamp(Math.round(v / 5) * 5, 75, 135));
  restorePreference('edgeSpeed', finite, (v) => drift.speed = clamp(v, 0.35, 1.8));
  restorePreference('silk', finite, (v) => drift.intensity = clamp(v, 0, 1.8));
  restore(shared, 'typography', restoreStudio);
  invalidateInk();
  journalState.marked.clear();
  journalState.myLines = [];
  journalState.handwriting = [];
  journalState.floats = [];
  restoreList(shared, 'marks', (key) => {
    const node = known(key);
    if (!node) return false;
    journalState.marked.add(node.id);
    return true;
  });
  /** @type {Set<string>} */
  const seen = new Set();
  restoreList(shared, 'lines', (row) => {
    if (!Array.isArray(row) || row.length !== 2 || !row.every(known)) return false;
    const [a, b] = row.map(slot).sort((a, b) => a - b);
    if (a === b) return false;
    if (!seen.has(a + ':' + b)) journalState.myLines.push([a, b]);
    seen.add(a + ':' + b);
    return true;
  });
  restoreList(view, 'notes', (item) => {
    if (!object(item) || !finite(item.z) || item.z <= 0 || !Array.isArray(item.points) ||
        !item.points.length || !item.points.every((p) => Array.isArray(p) &&
          Number.isFinite(p[0]) && Number.isFinite(p[1]) &&
          Math.abs(p[0]) <= stage.config.plane.width * 4096 &&
          Math.abs(p[1]) <= stage.config.plane.height * 4096)) return false;
    journalState.handwriting.push({ z: item.z, points: item.points.map(([x, y]) => [x, y]) });
    return true;
  });
  restore(view, 'cam', (value) => {
    const cam = stage.restoredCamera(value);
    if (!cam) return false;
    if (!letter.waiting) {
      motion.dest = cam;
      motion.cam = { ...cam };
    }
  });
  restore(view, 'passage', restorePassage);
  if (!letter.waiting && deep.anchor && !view.fields.get('cam')?.loaded) {
    motion.cam = { ...deep.anchor };
    motion.dest = { ...deep.anchor };
  }
  restoreList(view, 'pins', (row) => {
    if (!Array.isArray(row) || !finite(row[1]) || !finite(row[2])) return false;
    const node = known(row[0]);
    return !!node && !!pin(node, row[1] * viewState.W, row[2] * viewState.H, true);
  });
  baseline(shared, sharedSnapshot());
  baseline(view, viewSnapshot());
  journalState.persistence = [shared, view].every((g) => [...g.fields.values()].every((f) => f.loaded));
}

// Replay local additions and removals against the latest disk copy. Count
// equal strokes separately so undoing one dot does not erase all of them.
/** @param {string} key @param {string|undefined} saved @param {unknown} current @param {unknown} disk */
function mergeList(key, saved, current, disk) {
  if (!saved || !Array.isArray(current) || !Array.isArray(disk)) return current;
  /** @param {unknown} v */
  const identity = (v) => JSON.stringify(key === 'lines' && Array.isArray(v) ? [...v].sort() : v);
  /** @type {Map<string,number>} */
  const delta = new Map();
  for (const item of JSON.parse(saved)) {
    const id = identity(item);
    delta.set(id, (delta.get(id) ?? 0) - 1);
  }
  for (const item of current) {
    const id = identity(item);
    delta.set(id, (delta.get(id) ?? 0) + 1);
  }
  const result = disk.filter((item) => {
    const id = identity(item);
    const count = delta.get(id) ?? 0;
    if (count >= 0) return true;
    delta.set(id, count + 1);
    return false;
  });
  const present = new Set(result.map(identity));
  for (const item of current) {
    const id = identity(item);
    const count = delta.get(id) ?? 0;
    if (count > 0 && (key === 'notes' || !present.has(id))) {
      result.push(item);
      delta.set(id, count - 1);
    }
  }
  return result;
}
/** @type {number|undefined} */
let timer;
export function scheduleSave() {
  clearTimeout(timer);
  timer = setTimeout(storeState, 350);
}
/** @param {SaveGroup} group @param {Record<string,unknown>} values */
function flush(group, values) {
  const changes = [];
  for (const [key, value] of Object.entries(values)) {
    const field = required(group.fields.get(key), key);
    const encoded = JSON.stringify(value);
    field.dirty = field.saved !== encoded;
    if (field.dirty) changes.push({ key, field, encoded, value });
  }
  if (!changes.length) return;
  const disk = readEnvelope(group);
  for (const { key, field, value } of changes) {
    disk[key] = ['marks', 'lines', 'notes'].includes(key)
      ? mergeList(key, field.saved, value, disk[key]) : value;
  }
  localStorage.setItem(group.key, JSON.stringify(disk));
  for (const { field, encoded } of changes)
    Object.assign(field, { saved: encoded, dirty: false, loaded: true });
}
export function flushPending() {
  if (timer || [shared, view].some((g) => g.failed)) storeState();
}
export function storeState() {
  clearTimeout(timer);
  timer = undefined;
  const failed = [];
  /** @type {Record<string,string>} */
  const labels = { marks: '收藏', lines: '连线', notes: '批注', cam: '地图位置', passage: '阅读位置', pins: '对照卡' };
  for (const [group, snapshot] of /** @type {const} */ ([[shared, sharedSnapshot], [view, viewSnapshot]])) {
    try {
      flush(group, snapshot());
      group.failed = false;
    } catch {
      group.failed = true;
      for (const [key, field] of group.fields)
        if (field.dirty) failed.push(labels[key] ?? '偏好');
      if (!failed.length) failed.push('记录');
    }
  }
  journalState.persistence = !failed.length && [shared, view].every((g) =>
    [...g.fields.values()].every((f) => f.loaded));
  if (failed.length) toast([...new Set(failed)].join('、') + '未能保存，仅本次浏览有效');
  return !failed.length;
}
