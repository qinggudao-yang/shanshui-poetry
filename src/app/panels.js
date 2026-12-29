import { required } from '../shared/required.js';
import { invalidateInk } from './invalidation.js';
import { closeStudio } from '../press/studio.js';
import { typeOptions } from './setting.js';
import { updateBar } from './commands.js';
import { toast } from './feedback.js';
import { setHover } from './hover.js';
import { enterNode } from './depth.js';
import { applyCorners } from './corners.js';
import { currentOptions } from './palette.js';
import { arrows, cancelActiveInteractions } from './input-state.js';
import { pin, missingSlots } from './pins.js';
import { scheduleSave, storeState } from './records.js';
import { loop, $, front, journalState, pointerState, preferences, searchState } from './session.js';
import { unpeek } from './tools.js';
import { N, domains } from '../edition/library.js';
import { copy } from '../edition/copy.js';

/** @type {Animation|null} */
let folding;
/** @type {Action|undefined|null} */
let panelCleanup;
function closePanel() {
  if (!pointerState.mode) return;
  panelCleanup?.();
  panelCleanup = null;
  pointerState.mode = '';
  loop.wake();
  searchState.query = '';
  const sheet = $('panel'), box = $('box');
  const clear = () => {
    sheet.hidden = true;
    box.replaceChildren();
    folding = null;
  };
  // Release the keyboard immediately. A new search can reclaim the same sheet
  // before the previous one has finished fading.
  sheet.inert = true;
  if (sheet.classList.contains('slip') && !preferences.paused) {
    folding = box.animate([{ opacity: 0, transform: 'translateY(-7px)' }], {
      duration: 165, easing: 'cubic-bezier(.32,0,.36,1)',
    });
    folding.onfinish = clear;
  } else clear();
  front.inert = false;
  for (const bar of document.querySelectorAll('.chrome')) if (bar instanceof HTMLElement) bar.inert = false;
  front.focus({ preventScroll: true });
}
/** @param {string} type @param {string} title @param {string} html @param {{onClose?:Action}} [options] */
function panel(type, title, html, { onClose } = {}) {
  cancelActiveInteractions();
  closeStudio();
  $('toast').classList.remove('visible');
  unpeek(false);
  closePanel();
  folding?.cancel();
  folding = null;
  arrows.clear();
  panelCleanup = onClose;
  pointerState.mode = type;
  setHover(null);
  front.inert = true;
  for (const bar of document.querySelectorAll('.chrome')) if (bar instanceof HTMLElement) bar.inert = true;
  const slip = type === 'search' || type === 'saved';
  $('panel').className = slip ? 'slip ' + type : '';
  $('panel').inert = false;
  $('panel').toggleAttribute('data-still', preferences.paused);
  $('panel').hidden = false;
  const box = $('box');
  box.removeAttribute('aria-labelledby');
  box.innerHTML =
    '<div class="flex sub">' +
    title +
    '<button id="cancel" aria-label="关闭">×</button></div>' +
    html;
  if (slip) {
    box.prepend($('slipMargin').content.cloneNode(true));
    $('slipTitle').textContent = type === 'search' ? copy.searchTitle : '收藏';
    box.setAttribute('aria-labelledby', 'slipTitle');
  }
  $('cancel').onclick = closePanel;
  (slip ? box : $('cancel')).focus({ preventScroll: true });
}
/** @param {WorldNode} a */
export function visit(a) {
  closePanel();
  enterNode(a, false, true);
}
/** @param {WorldNode} a */
function row(a) {
  const b = document.createElement('button');
  b.className = 'row';
  const book = a.l === 0 ? a.p : a,
    poet = book.l === 2 ? book : book.p;
  const label = document.createElement('span'),
    era = document.createElement('i'),
    credit = document.createElement('i');
  const q = searchState.query;
  if (q && a.n.includes(q)) {
    const chunks = a.n.split(q);
    label.append(chunks[0]);
    for (const part of chunks.slice(1)) {
      const em = document.createElement('em');
      em.textContent = q;
      label.append(em, part);
    }
  } else label.textContent = a.n;
  if (a.l === 0) {
    const title = document.createElement('small');
    title.textContent = book.n;
    label.appendChild(title);
  }
  era.textContent = poet.era || '';
  credit.textContent = a.l === 2 ? a.k.length + ' 篇' : poet.n;
  b.append(label, era, credit);
  b.onclick = () => visit(a);
  return b;
}
function openSearch() {
  panel(
    'search',
    '<input type="text" autocomplete="off" placeholder="' +
      copy.searchPlaceholder +
      '" id="query" aria-label="' +
      copy.searchLabel +
      '" aria-controls="matches">' +
      '<output id="count" for="query"></output>',
    '<div id="matches" role="group" aria-label="检索结果"></div>',
  );
  const input = $('query');
  input.focus();
  const list = $('matches'),
    count = $('count');
  function more() {
    const start = list.childElementCount,
      stop = Math.min(start + 64, searchState.matches.length);
    if (stop === start) return;
    const part = document.createDocumentFragment();
    for (let i = start; i < stop; i++) {
      const item = row(searchState.matches[i]);
      item.id = 'match-' + i;
      part.append(item);
    }
    list.append(part);
  }
  /** @param {number} next */
  function choose(next) {
    list.children[searchState.choice]?.classList.remove('sel');
    searchState.choice = next;
    const item = list.children[next];
    item?.classList.add('sel');
    if (item) input.setAttribute('aria-activedescendant', item.id);
    else input.removeAttribute('aria-activedescendant');
  }
  list.onscroll = () => {
    if (list.scrollTop + list.clientHeight >= list.scrollHeight - 132) more();
  };
  list.onpointermove = (e) => {
    const b = e.target instanceof Element && e.target.closest('button.row');
    if (!b || (!e.movementX && !e.movementY)) return;
    const next = Array.prototype.indexOf.call(list.children, b);
    if (next < 0 || next === searchState.choice) return;
    choose(next);
  };
  function results() {
    searchState.query = input.value.trim();
    searchState.choice = 0;
    let all = searchState.query
      ? N.filter((a) => a.n.includes(searchState.query) || (a.l === 1 && a.prose?.some((p) => p.includes(searchState.query)))).sort(
          (a, b) =>
            Number(b.n === searchState.query) - Number(a.n === searchState.query) || b.l - a.l || a.n.length - b.n.length,
        )
      : domains;
    searchState.matches = all;
    list.replaceChildren();
    list.scrollTop = 0;
    more();
    choose(0);
    count.textContent = all.length ? all.length + (searchState.query ? ' 条' : ' 家') : '';
    if (!all.length) {
      const none = document.createElement('p');
      none.textContent = copy.searchEmpty;
      list.append(none);
    }
  }
  input.oninput = results;
  input.onkeydown = (e) => {
    if (e.isComposing || !searchState.matches.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const rows = list.children;
      const next =
        (searchState.choice + (e.key === 'ArrowDown' ? 1 : -1) + searchState.matches.length) %
        searchState.matches.length;
      while (next >= rows.length) more();
      choose(next);
      rows[next].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      visit(searchState.matches[searchState.choice]);
    }
  };
  results();
}
function openSaved() {
  panel('saved', '<span id="savedSummary"></span>', '<div id="records"></div>');
  const box = $('records');
  function refresh() {
    box.replaceChildren();
    $('savedSummary').textContent = '已藏 ' + journalState.marked.size + ' 条　连线 ' + journalState.myLines.length + ' 组';
    if (!journalState.marked.size && !journalState.myLines.length) box.innerHTML = '<p>暂无收藏</p>';
    /** @param {string} text @param {Action} fn */
    function del(text, fn, bookmark = false) {
      let b = document.createElement('button');
      if (bookmark) {
        b.innerHTML = '<svg aria-hidden="true" viewBox="0 0 18 22"><path d="M4 2.5H14V19L9 15L4 19Z"/></svg>';
      } else b.textContent = '×';
      b.title = text;
      b.setAttribute('aria-label', text);
      b.onclick = () => {
        invalidateInk();
        fn();
        storeState();
        refresh();
        updateBar();
      };
      return b;
    }
    for (let i of [...journalState.marked].reverse()) {
      let d = document.createElement('div');
      d.className = 'flex';
      d.append(
        row(N[i]),
        del('取消收藏 ' + N[i].n, () => journalState.marked.delete(i), true),
      );
      box.append(d);
    }
    if (journalState.myLines.length) {
      let hd = document.createElement('p');
      hd.textContent = '我的连线　' + journalState.myLines.length;
      box.append(hd);
    }
    for (let e of [...journalState.myLines].reverse()) {
      let [i, j] = e,
        d = document.createElement('div');
      d.className = 'flex';
      let b = document.createElement('button');
      b.className = 'row';
      const pair = document.createElement('span'),
        caption = document.createElement('i');
      pair.textContent = N[i].n + '　↔　' + N[j].n;
      caption.textContent = '对照';
      b.classList.add('paired');
      b.append(pair, caption);
      b.onclick = () => {
        const missing = missingSlots([N[i], N[j]]);
        if (missing) return toast('请先关闭 ' + missing + ' 张对照卡');
        closePanel();
        pin(N[i]);
        pin(N[j]);
      };
      d.append(
        b,
        del('移除连线', () => (journalState.myLines = journalState.myLines.filter((item) => item !== e))),
      );
      box.append(d);
    }
    if (!journalState.persistence) {
      let msg = document.createElement('p');
      msg.textContent = '部分记录未能读取或保存';
      box.append(msg);
    }
  }
  refresh();
}
function cornerOptions() {
  const group = document.createElement('div');
  group.id = 'cornerPrefs';
  group.innerHTML =
    '<div class="font-choice" role="group" aria-label="四角">四角' +
    '<button data-layout="auto">掠过显示</button><button data-layout="text">仅文字</button>' +
    '<button data-layout="fixed">常驻</button></div>' +
    '<div class="preferences">' +
    '<label>图案大小<input type="range" id="cornerScale" min=".6" max="1" step=".05"><output></output></label>' +
    '<label>触发范围<input type="range" id="cornerZone" min="16" max="48" step="4"><output></output></label></div>';
  /** @type {NodeListOf<HTMLButtonElement>} */
  const buttons = group.querySelectorAll('[data-layout]');
  const size = required(group.querySelector('input#cornerScale'), 'corner size');
  const zone = required(group.querySelector('input#cornerZone'), 'corner zone');
  if (!(size instanceof HTMLInputElement) || !(zone instanceof HTMLInputElement)) return;
  const sizeLabel = required(size.parentElement, 'size label');
  const zoneLabel = required(zone.parentElement, 'zone label');
  const sizeValue = required(size.nextElementSibling, 'size value');
  const zoneValue = required(zone.nextElementSibling, 'zone value');
  function reflect() {
    for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.layout === preferences.cornerMode));
    sizeLabel.hidden = preferences.cornerMode === 'text';
    zoneLabel.hidden = preferences.cornerMode === 'fixed';
    sizeValue.textContent = Math.round(preferences.cornerScale * 100) + '%';
    zoneValue.textContent = preferences.cornerZone + 'px';
  }
  function update() {
    reflect();
    applyCorners();
    scheduleSave();
  }
  for (const button of buttons) button.onclick = () => {
    if (button.dataset.layout) preferences.cornerMode = button.dataset.layout;
    update();
  };
  for (const [input, key] of /** @type {const} */ ([[size, 'cornerScale'], [zone, 'cornerZone']])) {
    input.value = String(preferences[key]);
    input.oninput = () => {
      preferences[key] = Number(input.value);
      update();
    };
  }
  reflect();
  $('box').append(group);
}

function help() {
  panel('help', '<h2>偏好</h2>', '<div class="flex"><button class="tool" id="motion"></button></div>');
  const keys = document.createElement('details');
  keys.className = 'bindings';
  keys.innerHTML = '<summary>快捷键</summary><div></div>';
  for (const [label, key] of [
    ['排印', 'U'],
    ['赴约', 'F8'],
    ['切换横竖排', 'V'],
    ['查找', '/'],
    ['随卷', 'E'],
    ['远景', 'G'],
    ['回游', 'Y'],
    ['前后足迹', 'J / K'],
    ['收藏夹', 'B'],
    ['静读', 'Enter'],
    ['并读', 'C'],
    ['卷内静读 / 长诗续读', '滚轮'],
    ['卷外退回 / 进出诗页', '滚轮'],
    ['地图开卷', 'Shift + 滚轮↑'],
    ['诗页调字号', 'Shift + 滚轮'],
    ['翻篇', '← / →'],
    ['前后读', '[ / ]'],
    ['收藏', 'A'],
    ['背诵', 'X'],
    ['扫视', '空格'],
    ['回想', 'R'],
    ['画笔', 'P'],
    ['撤回', 'Ctrl Z'],
    ['贴边', 'T'],
    ['索引', 'M'],
    ['纸墨', 'I'],
    ['声音', 'S'],
    ['全屏', 'F'],
    ['隐藏界面', 'H'],
    ['全景', 'Home'],
    ['返回', 'Esc'],
  ]) {
    const item = document.createElement('span'),
      keycap = document.createElement('kbd');
    keycap.textContent = key;
    item.append(label, keycap);
    required(keys.lastElementChild, 'shortcut list').append(item);
  }
  typeOptions();
  cornerOptions();
  currentOptions();
  $('box').append(keys);
  const b = $('motion');
  function update() {
    b.textContent = preferences.paused ? '恢复动态' : '减少动态';
    b.setAttribute('aria-pressed', String(preferences.paused));
  }
  update();
  b.onclick = () => {
    preferences.paused = !preferences.paused;
    update();
    scheduleSave();
  };
}

export { closePanel, help, openSaved, openSearch, panel };
