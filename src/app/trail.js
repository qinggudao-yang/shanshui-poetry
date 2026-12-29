import { isNarrowViewport } from '../shared/geometry.js';
import { updateBar } from './commands.js';
import { toast } from './feedback.js';
import { setHover } from './hover.js';
import { trail } from './trail-state.js';
import { syncDepthStore, isPoemScene } from './depth-state.js';
import { clearDepth, deep, makeScene, restorePage, topScene } from './depth.js';
import { stopDrift } from './edge.js';
import { closePanel, panel } from './panels.js';
import { scheduleSave } from './records.js';
import { $, hits, motion, pointerState, viewState } from './session.js';
import { arrows } from './input-state.js';
import { closestPointTo, constrain } from './viewState.js';
import { shelfStart } from '../edition/catalogue.js';
import { N, domains } from '../edition/library.js';
import { etchTrail } from '../edition/ridge.js';
import { requestPlate } from '../edition/scenery.js';
import { abs, clamp, hypot } from '../shared/math.js';

function takeVista() {
  const path = syncDepthStore(),
    pos = { ...motion.dest };
  const last = path?.pages.at(-1),
    a = last && N[last[0]];
  let title, caption, by;
  if (a) {
    const other = path?.pair && N[path.pair[0]];
    title = a.n;
    by = a.l === 2 ? a.era + ' · ' + a.k.length + ' 篇' : a.p.n;
    if (other) by = '并读 · ' + other.n;
    if (a.l === 2) {
      const start = shelfStart(
        last[4] ?? (last[3] ?? 0) * 10,
        isNarrowViewport(viewState.W, viewState.H),
      );
      caption = a.k
        .slice(start, start + 3)
        .map((p) => p.n)
        .join('　');
    } else {
      const f = topScene();
      caption = f?.mask ? '背诵中' : (a.k[f?.reference ?? 0]?.q ?? a.k[0].q);
    }
  } else {
    const local = domains
      .map((a) => {
        const p = closestPointTo(a.x, a.y, pos.x, pos.y);
        return { a, dist: hypot(p.x - pos.x, p.y - pos.y) };
      })
      .sort((a, b) => a.dist - b.dist);
    title = pos.z < 0.56 ? '远景' : '漫游';
    by = local[0].a.n + '一带';
    caption = local
      .slice(0, 4)
      .map((it) => it.a.n)
      .join('　·　');
  }
  /** @param {ReadingScene|null} f */
  const extra = (f) => f && { mask: f.mask };
  return {
    work: a?.id, pair: path?.pair?.[0], clean: path?.clean,
    title,
    by,
    caption,
    path,
    pos,
    active: extra(topScene() ?? null),
    left: extra(deep.pair),
    far: deep.save,
    returnAt: pointerState.returnCamera && { ...pointerState.returnCamera },
  };
}
function rememberVista() {
  const { entries, index } = trail;
  const v = takeVista(),
    old = entries[index];
  if (
    old &&
    old.work === v.work && old.pair === v.pair && old.clean === v.clean &&
    (v.path ||
      (abs(v.pos.z - old.pos.z) < 0.05 && hypot(v.pos.x - old.pos.x, v.pos.y - old.pos.y) * v.pos.z < 90))
  ) {
    entries[index] = v;
    return;
  }
  // A fork keeps previously read pages in the scroll.
  entries.push(v);
  if (entries.length > trail.capacity) entries.shift();
  trail.index = entries.length - 1;
}
/** @param {ReadingScene|null|undefined} f @param {VistaExtra} obj */
function pageExtras(f, obj) {
  if (f && obj) f.mask = obj.mask;
}
/** @param {number} index */
function restoreVista(index) {
  const v = trail.entries[index];
  if (!v) return;
  closePanel();
  stopDrift();
  setHover(null);
  clearDepth(false);
  arrows.clear();
  trail.index = index;
  motion.dest = { ...v.pos };
  constrain(motion.dest);
  // A long jump or a jump across the wrap must not fly over unrelated poems.
  motion.cam = { ...motion.dest };
  motion.moveUntil = motion.now + 130;
  deep.replacing = false;
  if (v.path) restorePage(v.path);
  deep.resting = deep.clean ? 1 : 0;
  deep.save = v.far;
  pointerState.returnCamera = v.returnAt && { ...v.returnAt };
  pageExtras(topScene(), v.active);
  pageExtras(deep.pair, v.left);
  const active = topScene();
  if (active) requestPlate(active.a);
  if (deep.pair) requestPlate(deep.pair.a);
  pointerState.hideNames = false;
  pointerState.showingMap = null;
  updateBar();
  scheduleSave();
}
/** @param {number} delta */
function stepTrail(delta) {
  rememberVista();
  const next = trail.index + delta;
  if (!trail.entries[next]) return toast(delta < 0 ? '已到最初一处' : '已到最近一处');
  restoreVista(next);
}
/** @param {Vista} v */
function pairable(v) {
  const last = v?.path?.pages.at(-1);
  const a = last && N[last[0]],
    f = topScene();
  return f?.a.l === 1 && a?.l === 1 && a !== f.a && !f.mask && !v.active?.mask;
}
function compareVista() {
  const v = trail.entries[trail.pick];
  const last = v?.path?.pages.at(-1);
  if (!last || !pairable(v)) return;
  const [id, row, , , , position] = last;
  const pair = makeScene(N[id], row);
  if (!isPoemScene(pair)) return;
  closePanel();
  stopDrift();
  setHover(null);
  arrows.clear();
  deep.pair = Object.assign(pair, { reference: position?.line ?? 0, resume: position });
  pageExtras(deep.pair, v.active);
  deep.clean = false;
  requestPlate(pair.a);
  hits.length = 0;
  updateBar();
  scheduleSave();
}
function endTrail() {
  $('panel').classList.remove('tracing');
  $('box').removeAttribute('aria-labelledby');
  trail.resize?.disconnect();
  trail.resize = null;
  trail.frozen = false;
  trail.pick = -1;
}
/** @param {number} i */
function selectVista(i, scroll = true) {
  if (!trail.entries[i]) return;
  trail.pick = i;
  const items = $('stops').querySelectorAll('button');
  const active = items[i];
  for (let j = 0; j < items.length; j++) {
    items[j].setAttribute('aria-pressed', String(j === i));
    items[j].tabIndex = j === i ? 0 : -1;
  }
  if (scroll) active.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'instant' });
  const v = trail.entries[i];
  $('trailLabel').textContent = v.by + '　·　' + v.title;
  $('trailQuote').textContent = v.caption;
  $('trailCompare').hidden = !pairable(v);
  $('trailEarlier').disabled = i === 0;
  $('trailLater').disabled = i === items.length - 1;
}
/** @param {KeyboardEvent} e @param {string} key */
function trailKey(e, key) {
  if (key === 'y') {
    e.preventDefault();
    closePanel();
    return true;
  }
  if (
    key === 'enter' &&
    !['trailCompare', 'trailClear', 'cancel', 'trailEarlier', 'trailLater'].includes(e.target instanceof Element ? e.target.id : '')
  ) {
    e.preventDefault();
    restoreVista(trail.pick);
    return true;
  }
  if (key === 'c') {
    e.preventDefault();
    compareVista();
    return true;
  }
  const d = key === 'j' || key === 'arrowleft' ? -1 : key === 'k' || key === 'arrowright' ? 1 : 0;
  if (!d) return false;
  e.preventDefault();
  selectVista(clamp(trail.pick + d, 0, trail.entries.length - 1));
  $('stops').querySelectorAll('button')[trail.pick]?.focus({ preventScroll: true });
  return true;
}
function openTrail() {
  if (pointerState.mode || pointerState.drag || pointerState.drawing || pointerState.peek) return;
  if (pointerState.inkMode || pointerState.connect) return toast('请先收笔或结束连线');
  rememberVista();
  stopDrift();
  arrows.clear();
  panel(
    'trail',
    '<h2 id="trailTitle">回游</h2><button id="trailClear">清空足迹</button>',
    '<div class="pass"><button id="trailEarlier" aria-label="上一处">‹</button><div id="trailPaper"><div id="mountains"><canvas aria-hidden="true" id="ridge"></canvas><div id="stops" role="group" aria-label="选择足迹"></div></div></div><button id="trailLater" aria-label="下一处">›</button></div>' +
      '<div id="trailSummary" aria-live="polite"><div id="trailLabel"></div><div id="trailQuote"></div></div>' +
      '<div class="trailFoot"><button id="trailGo">回到此处</button><button id="trailCompare">与当前并读</button></div>',
    { onClose: endTrail },
  );
  $('panel').classList.add('tracing');
  $('box').setAttribute('aria-labelledby', 'trailTitle');
  const rail = $('stops');
  trail.entries.forEach((v, i) => {
    const b = document.createElement('button'),
      name = document.createElement('span'),
      detail = document.createElement('small');
    b.type = 'button';
    b.title = v.title + '　' + v.by;
    b.setAttribute('aria-label', b.title);
    if (i === trail.index) b.setAttribute('aria-current', 'location');
    name.textContent = v.title;
    if (v.title.length > 9) name.classList.add('longName');
    detail.textContent =
      i === trail.index
        ? '此刻'
        : v.work != null && N[v.work].l === 2
          ? '诗集'
          : v.by.split(' · ')[0];
    b.append(name, detail);
    rail.appendChild(b);
    const boat = document.createElement('i');
    boat.setAttribute('aria-hidden', 'true');
    boat.innerHTML =
      '<svg viewBox="0 0 40 20"><path d="M2 13 Q16 16 38 12 L32 16 H9 Z M17 13 L18 2 24 11 17 11 M10 18 H27 m2 0h6" /></svg>';
    b.append(boat);
    b.onclick = () => {
      if (i === trail.pick) restoreVista(i);
      else selectVista(i);
    };
  });
  const paper = $('trailPaper');
  const stamp = () => {
    if (pointerState.mode === 'trail' && rail.isConnected) etchTrail(rail, trail.entries);
  };
  if (typeof ResizeObserver !== 'undefined') {
    trail.resize = new ResizeObserver(stamp);
    trail.resize.observe(rail);
  } else stamp();
  paper.onwheel = (e) => {
    if (abs(e.deltaY) > abs(e.deltaX) && paper.scrollWidth > paper.clientWidth) {
      e.preventDefault();
      paper.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 18 : 1);
    }
  };
  $('trailGo').onclick = () => restoreVista(trail.pick);
  $('trailCompare').onclick = compareVista;
  $('trailEarlier').onclick = () => selectVista(trail.pick - 1);
  $('trailLater').onclick = () => selectVista(trail.pick + 1);
  $('trailClear').onclick = () => {
    trail.entries.length = 0;
    trail.index = -1;
    closePanel();
    toast('足迹已清空');
  };
  const first = trail.index > 0 ? trail.index - 1 : Math.min(1, trail.entries.length - 1);
  if (trail.entries.length === 1) {
    $('trailClear').hidden = true;
  }
  selectVista(first);
  rail.querySelectorAll('button')[first]?.focus({ preventScroll: true });
}

export { openTrail, rememberVista, stepTrail, trail, trailKey };
