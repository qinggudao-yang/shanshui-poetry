import { required } from '../shared/required.js';
import { invalidateStyle, invalidateCoverage } from '../app/invalidation.js';
import { checks, display, loop, preferences, viewState, $ } from '../app/session.js';
import { fontLibrary, fieldRoles, pressRoles, SONG } from '../edition/font.js';
import { EDITION, FONT_WORKER } from 'edition';
import { engrave } from './engrave.js';
import { bakedFaces, engravingMetrics, tierStrips } from './strips.js';
// Glyph addresses are fixed for the lifetime of the world. Only the opacity in
// the requested role's strips changes, never the set of visible words.
const press = {
  ready: /** @type {Map<string,Promise<boolean>>} */ (new Map()),
  families: /** @type {Map<string,Promise<FontFace[]>>} */ (new Map()),
  loaded: /** @type {Set<string>} */ (new Set()),
  shape: /** @type {Map<number,Strip[]>} */ (new Map()),
  sent: /** @type {Set<string>} */ (new Set()),
  jobs: /** @type {Map<number,FontJob>} */ (new Map()),
  memo: /** @type {Map<string,{bytes:number,ink:Promise<Uint8Array[]>}>} */ (new Map()),
  originals: /** @type {Map<number,Uint8Array[]>} */ (new Map()),
  next: 0,
  generation: 0,
  bytes: 0,
  worker: /** @type {Worker|null} */ (null),
  simple: false,
  actual: /** @type {string[]} */ ([]),
  wanted: /** @type {string[]} */ ([]),
  revision: 0,
  pending: false,
};
/** @param {number} tier */
const originalFace = (tier) => (checks.prepress ? bakedFaces[tier] : 'song');
function freshInk() {
  invalidateStyle();
  loop.wake();
}
/** @param {number} tier */
function fieldInk(tier) {
  return press.actual[tier] || originalFace(tier);
}
/** @param {string} familyName */
export async function activateFontFamily(familyName) {
  const selector = 'style[data-family="' + familyName + '"]';
  const active = document.head.querySelector(selector);
  if (active) return active;
  // The inert samples follow the app script. Never detach a partially parsed
  // style when a saved preference selects a non-default face during startup.
  if (document.readyState === 'loading') {
    await new Promise((resolve) => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
  }
  const lazy = document.getElementById('lazy-fonts');
  const style = lazy instanceof HTMLTemplateElement ? lazy.content.querySelector(selector) : null;
  if (style) document.head.append(style);
  return style || document.head.querySelector(selector);
}
/** @param {string} id */
function inkFamilies(id) {
  return Array.from(
    new Set(
      fontLibrary[id].family
        .split(',')
        .map((x) => x.trim())
        // The Kai and Noto subsets cover the entire corpus. Verse is a
        // supplemental sample face, never required to render an atlas layer.
        .filter((x) => x !== 'ShanshuiVerse' && /^(Shanshui|JS|YS)/.test(x)),
    ),
  );
}
/** @param {string} name */
function loadFamily(name) {
  const cached = press.families.get(name);
  if (cached) return cached;
  const pending = activateFontFamily(name)
    .then((style) => {
      if (!style) throw new Error('Missing font: ' + name);
      return document.fonts.load('400 36px ' + name, '风细柳斜光');
    })
    .catch((error) => {
      press.families.delete(name);
      throw error;
    });
  press.families.set(name, pending);
  return pending;
}
/** @param {string} id */
function ensureFace(id) {
  const ready = press.ready.get(id);
  if (ready) return ready;
  const promise = Promise.all(inkFamilies(id).map(loadFamily))
    .then(() => {
      press.loaded.add(id);
      return true;
    })
    .catch(() => {
      press.ready.delete(id);
      return false;
    });
  press.ready.set(id, promise);
  return promise;
}
// The baked atlas can already display the type. Do not cache a system-font
// substitute if the reader zooms in before the lazy face has finished loading.
/** @param {number} tier */
export function detailReady(tier) {
  const id = fieldInk(tier);
  if (id === 'song' || press.loaded.has(id)) return true;
  if (!press.ready.has(id)) ensureFace(id).then((ok) => { if (ok) freshInk(); });
  return false;
}
/** @param {number} tier */
function glyphStrips(tier) {
  let rows = press.shape.get(tier);
  if (!rows) {
    rows = tierStrips(required(display.glyphTable, 'glyph table'), tier);
    press.shape.set(tier, rows);
  }
  return rows;
}
/** @param {Worker|null} worker */
function retireShop(worker) {
  if (!worker || worker !== press.worker) return;
  press.worker = null;
  press.simple = true;
  press.generation++;
  press.sent.clear();
  for (const job of press.jobs.values()) {
    clearTimeout(job.timer);
    job.reject(new Error('字体工作线程不可用'));
  }
  press.jobs.clear();
  worker.terminate();
}
function startShop() {
  if (press.worker) return press.worker;
  if (!window.OffscreenCanvas || !window.Worker || press.simple) return null;
  let src;
  try {
    src = URL.createObjectURL(new Blob([FONT_WORKER], { type: 'application/javascript' }));
    const w = (press.worker = new Worker(src));
    const generation = ++press.generation;
    w.onmessage = ({ data }) => {
      if (w !== press.worker || generation !== press.generation) return;
      const job = press.jobs.get(data?.key);
      if (!job || job.generation !== generation) return;
      if (!Array.isArray(data.result) || data.result.length !== job.rows.length ||
          !job.rows.every(({ w, h }, i) => data.result[i] instanceof Uint8Array &&
            data.result[i].length === w * h)) return retireShop(w);
      clearTimeout(job.timer);
      press.jobs.delete(data.key);
      job.resolve(data.result);
    };
    /** @param {Event} event */
    const failed = (event) => {
      event.preventDefault?.();
      retireShop(w);
    };
    w.onerror = failed;
    w.onmessageerror = failed;
    return w;
  } catch {
    retireShop(press.worker);
    press.simple = true;
    return null;
  } finally {
    if (src) URL.revokeObjectURL(src);
  }
}
/** @param {Strip[]} rows @param {string} id @returns {Promise<Uint8Array[]>} */
async function drawStrips(rows, id) {
  const families = inkFamilies(id),
    font = fontLibrary[id],
    { gain, shift } = engravingMetrics(id, EDITION.opticalHeight[id]);
  const worker = families.length && !press.simple ? startShop() : null;
  if (worker)
    try {
      const styles = await Promise.all(families.map(activateFontFamily));
      if (worker !== press.worker) throw new Error('字体工作线程已失效');
      /** @type {[string,ArrayBuffer][]} */
      const fonts = [];
      for (const style of styles) {
        if (!(style instanceof HTMLStyleElement) || !style.dataset.family) throw Error('Missing font style');
        const name = style.dataset.family;
        if (press.sent.has(name)) continue;
        const css = style.textContent;
        const encoded = css.split('base64,')[1].split(')', 1)[0];
        const raw = Uint8Array.fromBase64
          ? Uint8Array.fromBase64(encoded)
          : Uint8Array.from(atob(encoded), (v) => v.charCodeAt(0));
        fonts.push([name, raw.buffer]);
        press.sent.add(name);
      }
      /** @type {Promise<Uint8Array[]>} */
      const pending = new Promise((resolve, reject) => {
        const key = ++press.next;
        const timer = setTimeout(() => retireShop(worker), 4000);
        press.jobs.set(key, { resolve, reject, rows, timer, generation: press.generation });
        worker.postMessage(
          { key, rows, fonts, family: families.join(','), gain, shift },
          fonts.map((pair) => pair[1]),
        );
      });
      return await pending;
    } catch {
      retireShop(worker);
    }
  return engrave(rows, font.family, gain, shift, true);
}
/** @param {number} tier @param {Strip[]} rows */
function originalStrips(tier, rows) {
  const cached = press.originals.get(tier);
  if (cached) return cached;
  const a = required(display.atlas, 'glyph atlas');
  let parts = rows.map(({ x, y, w, h }) => {
    const data = new Uint8Array(w * h);
    if (a.mask)
      for (let i = 0; i < h; i++) {
        const offset = (y + i) * a.width + x;
        data.set(a.mask.subarray(offset, offset + w), i * w);
      }
    else {
      const p = required(a.getContext('2d'), '2D context').getImageData(x, y, w, h).data;
      for (let i = 0; i < data.length; i++) data[i] = p[4 * i + 3];
    }
    return data;
  });
  press.originals.set(tier, parts);
  return parts;
}
/** @param {number} tier @param {string} id */
async function requestType(tier, id) {
  const rows = glyphStrips(tier), base = originalFace(tier);
  if (id === base) return { tier, id, rows, pixels: originalStrips(tier, rows) };
  const key = tier + ':' + id;
  let cached = press.memo.get(key);
  if (cached) press.memo.delete(key);
  else {
    if (!(await ensureFace(id))) return { tier, id: base, rows, pixels: originalStrips(tier, rows) };
    cached = press.memo.get(key);
    if (!cached) {
      const bytes = rows.reduce((s, a) => s + a.w * a.h, 0);
      press.bytes += bytes;
      cached = { bytes, ink: drawStrips(rows, id) };
    }
  }
  press.memo.set(key, cached);
  while (press.bytes > 46 * 1024 * 1024 && press.memo.size > 1) {
    const [k, p] = required(press.memo.entries().next().value, 'memo entry');
    press.bytes -= p.bytes;
    press.memo.delete(k);
  }
  const pixels = await cached.ink;
  return { tier, id, rows, pixels };
}
async function inkTypeset(initial = false) {
  if (initial) {
    press.actual = fieldRoles.map((_, tier) => originalFace(tier));
    press.wanted = press.actual.slice();
  }
  const target = fieldRoles.map((k) => preferences[k] || 'song');
  if (target.every((id, i) => press.wanted[i] === id)) return;
  press.wanted = target;
  const rev = ++press.revision;
  let patched = false;
  press.pending = true;
  $('studio')?.setAttribute('aria-busy', 'true');
  try {
    const queue = [];
    for (const [tier, id] of target.entries()) {
      if (press.actual[tier] === id) continue;
      queue.push(requestType(tier, id));
    }
    if (queue.length) {
      const done = await Promise.all(queue);
      if (rev !== press.revision) return;
      // Only a real change needs a snapshot. Preview warming never mutates the atlas.
      for (const { tier, rows } of done) originalStrips(tier, rows);
      required(display.patch, 'atlas upload')(done);
      patched = true;
      done.forEach(({ tier, id }) => (press.actual[tier] = id));
    }
  } finally {
    if (rev === press.revision) {
      press.pending = false;
      $('studio')?.setAttribute('aria-busy', 'false');
      if (patched) invalidateCoverage();
      else if (!initial) invalidateStyle();
      if (!initial) loop.wake();
    }
  }
}
/** @param {Preferences} prefs */
export function prepareFaces(prefs) {
  return Promise.all(
    Array.from(new Set(['kai', 'noto', 'fang', ...pressRoles.flatMap(([key]) => {
      const id = prefs[key] || 'song';
      return id === 'kxi' ? [id, 'qiji'] : [id];
    })]), ensureFace),
  );
}
/** @param {Preferences} prefs @param {readonly FontFace[]} faces */
export function usesReadingFace(prefs, faces) {
  /** @param {string} name */
  const normalize = (name) => name.trim().replace(/^["']|["']$/g, '').toLowerCase();
  const families = new Set([prefs.headingFont, prefs.bylineFont, prefs.verseFont]
    .flatMap(id => fontLibrary[id].family.split(',').map(normalize)));
  return faces.some(face => families.has(normalize(face.family)));
}
/** @type {CanvasRenderingContext2D | undefined} */
let warmContext;
let warmPendingKey = '', warmDoneKey = '', warmToken = 0;
/** @type {Promise<void> | undefined} */
let warmPending;
/** @returns {Promise<IdleDeadline | undefined>} */
function idleSlice() {
  return new Promise((resolve) => {
    if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(resolve, { timeout: 250 });
    else setTimeout(() => resolve(undefined), 16);
  });
}

/** @param {Preferences} prefs */
export function warmReadingFaces(prefs) {
  const samples = pressRoles.flatMap(([role]) => {
    const tier = fieldRoles.indexOf(role);
    const id = (tier >= 0 && press.actual[tier]) || prefs[role] || 'song';
    const face = fontLibrary[id];
    const weight = tier >= 0 && id === 'song' ? [400, 500, 600][tier] : face.weight;
    const sizes = role === 'poetFont' ? [96, 192] : [tier >= 0 ? 96 : 48];
    return sizes.map(size => ({
      id, font: weight + ' ' + size + 'px ' + face.family, text: size === 192 ? '李' : '月', stroke: false,
    }));
  });
  samples.unshift({ id: 'song', font: '500 11.7px ' + SONG, text: '李', stroke: true });
  // Early entry and the delayed startup callback can request the same six faces.
  const ids = samples.map(({ id }) => id);
  const dpr = Math.min(2, Math.max(1.5, viewState.DPR));
  const key = ids.join('/') + '/' + dpr;
  if (warmPending && key === warmPendingKey) return warmPending;
  const token = ++warmToken;
  warmPendingKey = key;
  warmPending = (key === warmDoneKey ? Promise.resolve() : run()).finally(() => {
    if (token === warmToken) {
      warmPendingKey = '';
      warmPending = undefined;
    }
  });
  return warmPending;

  async function run() {
    const needed = new Set(ids);
    if (needed.has('kxi')) needed.add('qiji');
    if (needed.has('huotype')) needed.add('fang');
    const loaded = await Promise.all(Array.from(needed, ensureFace));
    if (token !== warmToken) return;
    let i = 0, complete = loaded.every(Boolean);
    while (i < samples.length) {
      const idle = await idleSlice();
      if (token !== warmToken) return;
      const start = performance.now();
      if (!warmContext) {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 256;
        warmContext = required(canvas.getContext('2d'), '2D context');
        warmContext.textAlign = 'center';
        warmContext.textBaseline = 'middle';
        warmContext.lineWidth = 2.2;
      }
      const end = Math.min(i + 2, samples.length);
      do {
        const sample = samples[i++];
        if (press.loaded.has(sample.id)) {
          const scale = sample.stroke ? dpr : 1;
          warmContext.setTransform(scale, 0, 0, scale, 128, 128);
          warmContext.font = sample.font;
          if (sample.stroke) warmContext.strokeText(sample.text, 0, 0);
          warmContext.fillText(sample.text, 0, 0);
        } else complete = false;
      } while (i < end && performance.now() - start < 3 && (!idle || idle.timeRemaining() > 1));
    }
    if (complete && token === warmToken) warmDoneKey = key;
  }
}
export { freshInk, fieldInk, ensureFace, inkTypeset };
