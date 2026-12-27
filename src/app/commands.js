import { chime, toast } from './feedback.js';
import { invalidateInk } from './invalidation.js';
import { storeState } from './records.js';
import { $, journalState, pointerState, preferences } from './session.js';

/** @param {WorldNode} a @param {WorldNode} b */
const linkID = (a, b) => (a.id < b.id ? [a.id, b.id] : [b.id, a.id]);
let paintStatus = () => {}, depthBar = () => {}, syncStudio = () => {};
/** @param {BarHandlers} handlers */
export function bindBar(handlers) {
  ({ paintStatus, depthBar, syncStudio } = handlers);
}

function updateBar() {
  const cnt = journalState.marked.size + journalState.myLines.length;
  const badge = $('saved').lastElementChild;
  if (badge) badge.textContent = String(cnt || '');

  $('recall').classList.toggle('on', pointerState.hideNames);
  $('recall').setAttribute('aria-pressed', String(pointerState.hideNames));
  $('clear').hidden = !journalState.floats.length;
  paintStatus();

  $('sound').setAttribute('aria-pressed', String(preferences.soundOn));
  $('sound').textContent = preferences.soundOn ? '静音' : '开声';
  depthBar();
  syncStudio();
  $('sound').title = preferences.soundOn ? '关闭声音　S' : '开启声音　S';
}
/** @param {WorldNode} a */
function mark(a, announce = true) {
  if (journalState.marked.has(a.id)) {
    journalState.marked.delete(a.id);
  } else {
    journalState.marked.add(a.id);
    chime(a);
  }
  invalidateInk();
  updateBar();
  if (storeState() && announce) toast(journalState.marked.has(a.id) ? '已收藏' : '已取消收藏');
}
/** @param {WorldNode} a */
function linkTo(a) {
  if (!pointerState.connect) return;
  if (a !== pointerState.connect) {
    const edge = linkID(a, pointerState.connect);
    if (!journalState.myLines.some((e) => e[0] === edge[0] && e[1] === edge[1])) {
      invalidateInk();
      journalState.myLines.push(edge);
      if (storeState()) toast('已连线');
      chime(a, true);
    } else toast('这条连线已经存在');
  }
  pointerState.connect = null;
  updateBar();
}
/** @param {WorldNode} a */
function startLink(a) {
  if (pointerState.connect) {
    linkTo(a);
    return;
  }
  pointerState.connect = a;

  toast('连线中');
  updateBar();
}

export { linkTo, mark, startLink, updateBar };
