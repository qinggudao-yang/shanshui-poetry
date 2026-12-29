import { required } from '../shared/required.js';
import { deep, topScene } from './depth-state.js';
import { isNarrowViewport } from '../shared/geometry.js';
import { reverseReading } from '../press/motion.js';
import { shelfStart } from '../edition/catalogue.js';
import { journalState, $, MH, MW, pointerState, viewState } from './session.js';
import { closestPointTo } from './projection.js';
import { owners } from '../engine/space.ts';
import { domains } from '../edition/library.js';
import { hypot } from '../shared/math.js';

/** @type {string[]} */
const chartNames = [];

function indexMap() {
  for (const { i, x, y } of owners) {
    let score = Infinity;
    for (const a of domains) {
      const pos = closestPointTo(a.x, a.y, (x + 0.5) * MW, (y + 0.5) * MH);
      const d = hypot(pos.x / MW - x - 0.5, pos.y / MH - y - 0.5) - a.size * 0.0013;
      if (d < score) {
        chartNames[i] = a.n;
        score = d;
      }
    }
  }
}

/** @param {ReadingScene} f */
function firstOnShelf(f) {
  const narrow = isNarrowViewport(viewState.W, viewState.H);
  return f.a.k[shelfStart(f.shelf, narrow)] || f.a.k[0];
}

/** @param {Action} leavePage @param {EnterNode} enterNode */
function renderDepthBar(leavePage, enterNode) {
  const f = topScene(),
    active = !!f && !pointerState.peek && !pointerState.inkMode && !pointerState.connect;
  const path = $('path5');
  const recall = $('recall'),
    page = active && f.a.l === 1;
  recall.textContent = page ? (f.mask ? '揭晓' : '背诵') : '回想';
  recall.title = recall.textContent;
  recall.classList.toggle('on', page ? !!f.mask : pointerState.hideNames);
  recall.setAttribute('aria-pressed', String(page ? !!f.mask : pointerState.hideNames));
  const pinWork = $('pinWork');
  pinWork.hidden = !active;
  if (active) {
    const saved = journalState.marked.has(f.a.id);
    pinWork.setAttribute('aria-pressed', String(saved));
    pinWork.textContent = saved ? '已藏' : '收藏';
    pinWork.title = (saved ? '取消收藏' : f.a.l === 1 ? '收藏此篇' : '收藏此集') + '　A';
    pinWork.setAttribute('aria-label', pinWork.title);
  }
  path.hidden = !active;
  $('pair5').hidden = !active;
  $('read5').hidden = !active;
  const far = $('panorama');
  required(far.querySelector('span'), 'label').textContent = deep.save ? '回原处' : '远景';
  far.title = deep.save ? '回原处' : '远景';
  far.setAttribute('aria-label', far.title);
  const brand = $('brand');
  brand.toggleAttribute('data-return', active);
  required(brand.querySelector('i'), 'label').textContent = active ? '归' : '卷';
  required(brand.querySelector('span'), 'label').textContent = active ? '返回' : '全景';
  brand.setAttribute('aria-label', active ? '返回' : '回到全景');
  $('read5').setAttribute('aria-pressed', String(!!deep.clean));
  if (!active) {
    deep.stamp = '';
    return;
  }
  const a = f.a,
    topic = a.l === 2;
  const sig = a.id;
  if (deep.stamp !== sig) {
    deep.stamp = sig;
    path.replaceChildren();
    /** @param {string} label @param {Action} action */
    function add(label, action) {
      const b = document.createElement('button');
      b.textContent = label;
      b.onclick = action;
      path.appendChild(b);
    }
    add('全卷', () => {
      if (!reverseReading()) leavePage();
    });
    if (!topic) add('诗集', () => enterNode(a.p));
  }
  $('pair5').textContent = deep.pair ? '合卷' : '并读';
  $('pair5').setAttribute('aria-pressed', String(!!deep.pair));
  $('read5').textContent = topic ? '卷首' : deep.clean ? '还卷' : '静读';
}

export { renderDepthBar, firstOnShelf, chartNames, indexMap };
