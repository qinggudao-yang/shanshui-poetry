function closePanel() {
  if (!mode) return;
  if(mode==="trail") endTrail();
  mode = '';
  query = '';
  $('panel').hidden = true;
  $('box').replaceChildren();
  for (let bar of document.querySelectorAll('.chrome')) bar.inert = false;
  front.focus({ preventScroll: true });
}
function panel(type, title, html) {
  $('toast').classList.remove('visible');
  unpeek(false);
  closePanel();
  mode = type;
  setHover(null);
  for (let bar of document.querySelectorAll('.chrome')) bar.inert = true;
  $('panel').className = type === 'search' ? 'searching' : '';
  $('panel').hidden = false;
  $('box').innerHTML =
    '<div class="flex sub">' +
    title +
    '<button id="cancel" aria-label="关闭" style="font-size:22px">×</button></div>' +
    html;
  $('cancel').onclick = closePanel;
  $('cancel').focus();
}
function visit(a) {
  closePanel();
  enterNode(a);
}
function row(a) {
  const b = document.createElement('button');
  b.className = 'row';
  for (let [tag, txt] of [
    ['span', a.n],
    [
      'i',
      a.l === 2
        ? (a.era ? a.era + ' · ' : '') + a.k.length + ' 篇'
        : ((a.l === 1 ? a.p?.era : a.p?.p?.era) ? (a.l === 1 ? a.p.era : a.p.p.era) + ' · ' : '') + lineage(a),
    ],
  ]) {
    const el = document.createElement(tag);
    el.textContent = txt;
    b.appendChild(el);
  }
  b.onclick = () => visit(a);
  return b;
}
function openSearch() {
  panel(
    'search',
    '<input type="text" autocomplete="off" placeholder="作者、篇名、诗句" id="query" aria-label="查找历代名家、篇名或诗句">',
    '<div id="matches"></div><p id="count"></p>',
  );
  const input = $('query');
  input.focus();
  function results() {
    query = input.value.trim();
    choice = 0;
    let all = query
      ? N.filter((a) => a.n.includes(query)).sort(
          (a, b) => (b.n === query) - (a.n === query) || b.l - a.l || a.n.length - b.n.length,
        )
      : domains;
    matches = all.slice(0, query ? 90 : all.length);
    let list = $('matches');
    list.replaceChildren();
    for (let a of matches) list.appendChild(row(a));
    if (matches.length) list.firstElementChild.classList.add('sel');
    const count = $('count');
    count.hidden = matches.length>0 && matches.length===all.length;
    count.textContent = !matches.length ? '无结果' : count.hidden ? '' : matches.length + ' / ' + all.length;
    list.scrollTop = 0;
  }
  input.oninput = results;
  input.onkeydown = (e) => {
    if (e.isComposing || !matches.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      let list = $('matches').children;
      list[choice].classList.remove('sel');
      choice = (choice + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length;
      list[choice].classList.add('sel');
      list[choice].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      visit(matches[choice]);
    }
  };
  results();
}
function openSaved() {
  panel('saved', '<h2>收藏与连线</h2>', '<div id="records"></div>');
  const box = $('records');
  function refresh() {
    box.replaceChildren();
    if (!marked.size && !myLines.length)
      box.innerHTML = '<p>暂无收藏</p>';
    function del(text, fn) {
      let b = document.createElement('button');
      b.textContent = '×';
      b.title = text;
      b.setAttribute('aria-label', text);
      b.onclick = () => {
        fn();
        refresh();
        scheduleSave();
        updateBar();
      };
      return b;
    }
    for (let i of [...marked].reverse()) {
      let d = document.createElement('div');
      d.className = 'flex';
      d.append(
        row(N[i]),
        del('取消收藏 ' + N[i].n, () => marked.delete(i)),
      );
      box.append(d);
    }
    if (myLines.length) {
      let hd = document.createElement('p');
      hd.textContent = '我的连线　' + myLines.length;
      box.append(hd);
    }
    for (let e of [...myLines].reverse()) {
      let [i, j] = e,
        d = document.createElement('div');
      d.className = 'flex';
      let b = document.createElement('button');
      b.className = 'row';
      b.textContent = N[i].n + '　⟷　' + N[j].n + '　　　　对照';
      b.onclick = () => {
        closePanel();

        pin(N[i]);
        pin(N[j]);
      };
      d.append(
        b,
        del('移除连线', () => (myLines = myLines.filter((item) => item !== e))),
      );
      box.append(d);
    }
    if (!persistence) {
      let msg = document.createElement('p');
      msg.textContent = '记录仅本次有效';
      box.append(msg);
    }
  }
  refresh();
}
function help() {
  panel(
    'help',
    '<h2>偏好</h2>',
    '<div class="flex"><button class="tool" id="motion"></button></div>'
  );
  const keys = document.createElement('details');
  keys.className = 'bindings';
  keys.innerHTML = '<summary>快捷键</summary><div></div>';
  for (const [label,key] of [
    ['查找','/'],['随卷','E'],['远景','G'],['回游','Y'],['前后足迹','J / K'],['收藏夹','B'],
    ['静读','Enter'],['并读','C'],['翻篇','← / →'],['翻叠','[ / ]'],['收藏','A'],['背诵','X'],
    ['扫视','空格'],['回想','R'],['画笔','P'],['撤回','Ctrl Z'],['贴边','T'],['索引','M'],
    ['纸色','I'],['声音','S'],['全屏','F'],['隐藏界面','H'],['全景','Home'],['返回','Esc']
  ]) {
    const item = document.createElement('span'), keycap = document.createElement('kbd');
    keycap.textContent=key;
    item.append(label,keycap);
    keys.lastChild.append(item);
  }
  currentOptions();
  $('box').append(keys);
  const b = $('motion');
  function update() {
    b.textContent = paused ? '恢复动态' : '减少动态';
    b.setAttribute('aria-pressed', paused);
  }
  update();
  b.onclick = () => {
    paused = !paused;
    update();
    scheduleSave();
  };
}

const touches = new Map();
let peek = null;
function updatePeek() {
  if (!peek) return;
  const p = peek,
    x = mx < 0 ? W / 2 : clamp(mx, 0, W),
    y = my < 0 ? vY : clamp(my, 0, H);
  if (p.far) {
    const z = max(3.1, p.cam.z * 2.3);
    dest = {
      z,
      x: p.cam.x + ((x - W * 0.5) * (1 / p.cam.z - 1 / z)) / sx,
      y: p.cam.y + ((y - vY) * (1 / p.cam.z - 1 / z)) / sy,
    };
    constrain(dest);
  } else {
    dest = { x: p.cam.x, y: p.cam.y, z: 1 };
    p.to =
      mx >= 0 && hypot(p.x - x, p.y - y) > 14
        ? { x: p.cam.x + (x - W * 0.5) / sx, y: p.cam.y + (y - vY) / sy, z: p.cam.z }
        : p.cam;
    constrain(p.to);
  }
}
function unpeek(go = true) {
  if (!peek) return;
  dest = { ...(go && peek.to ? peek.to : peek.cam) };
  peek = null;
  moveUntil = now + 162;
  updateBar();
  scheduleSave();
}
function scopeRect() {
  if (!peek || peek.far) return;
  const q = peek.to,
    x = mapX(q.x, q.y),
    y = mapY(q.y, q.x),
    w = (MW * sx * cam.z) / q.z,
    h = (MH * sy * cam.z) / q.z;
  stroke(0.98, 1);
  ctx.strokeRect(x - w / 2, y - h / 2, w, h);
  ctx.fillStyle = '#fff1';
  ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ring(x, y, 6);
}
let inkMode = false,
  handwriting = [],
  drawing = null,
  showingMap = null,
  returnCamera = null;
const arrows = new Set();
const viewWorld = (x, y) => [cam.x + (x - W * 0.5) / sx / cam.z, cam.y + (y - vY) / sy / cam.z];

function movingKeys() {
  if (!arrows.size || mode || drag || drawing) return;
  const rate = Math.min(0.05, delta) * 0.77;
  dest.x += (((+arrows.has('arrowright') - +arrows.has('arrowleft')) * MW) / dest.z) * rate;
  dest.y += (((+arrows.has('arrowdown') - +arrows.has('arrowup')) * MH) / dest.z) * rate;
  setHover(null);
  returnCamera = null;
  moveUntil = now + 140;
  scheduleSave();
}
function toggleWorld() {
  if (drawing) return;

  unpeek(false);
  if (farDepth()) return;
  setHover(null);
  if (dest.z > minimumZoom + 0.01) {
    returnCamera = { ...dest };
    dest = { x: dest.x, y: dest.y, z: minimumZoom };
  } else {
    dest = { x: dest.x, y: dest.y, z: returnCamera?.z || 1 };
    returnCamera = null;
  }
  constrain(dest);
  moveUntil = now + 195;
  scheduleSave();
}
function togglePen() {
  clearDepth();
  if (drawing) finishInk();
  inkMode = !inkMode;

  connect = null;
  setHover(null);
  front.style.cursor = inkMode ? 'crosshair' : 'grab';
  updateBar();
}
function penDown(e) {
  if (!inkMode || e.button !== 0 || e.altKey || hitAt(e.clientX, e.clientY)) return false;
  e.preventDefault();
  front.focus({ preventScroll: true });
  front.setPointerCapture(e.pointerId);
  setHover(null);
  dest = { ...cam };
  coordinates(e);
  drawing = { id: e.pointerId, z: cam.z, points: [viewWorld(mx, my)] };
  return true;
}
function penMove(e) {
  if (!drawing || e.pointerId !== drawing.id) return;
  for (let p of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
    const pt = viewWorld(p.clientX, p.clientY),
      last = drawing.points.at(-1);
    if (hypot((pt[0] - last[0]) * sx, (pt[1] - last[1]) * sy) * cam.z >= 1.6) drawing.points.push(pt);
  }
}
function finishInk() {
  if (!drawing) return;
  handwriting.push({ z: drawing.z, points: drawing.points });
  drawing = null;
  updateBar();
  scheduleSave();
}
function undoInk() {
  if (drawing) {
    drawing = null;
    return;
  }
  if (handwriting.length) {
    handwriting.pop();
    scheduleSave();
    updateBar();
  }
}
function penLayer() {
  if (!handwriting.length && !drawing) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let strokePath of drawing ? handwriting.concat(drawing) : handwriting) {
    const a = strokePath.points,
      p = a[0],
      x = mapX(p[0], p[1]),
      y = mapY(p[1], p[0]),
      s = cam.z / strokePath.z;

    const u = sx * cam.z,
      v = sy * cam.z;
    const width = clamp(2.1 * sqrt(s), 1.3, 6);
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const x0 = x + (3 * i - 2 * j) * MW * u,
          y0 = y + (2 * i + 3 * j) * MH * v;
        const padX = W * s + 15,
          padY = H * s + 15;
        if (x0 < -padX || x0 > W + padX || y0 < -padY || y0 > H + padY) continue;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        for (let i = 1; i < a.length; i++) ctx.lineTo(x0 + (a[i][0] - p[0]) * u, y0 + (a[i][1] - p[1]) * v);
        if (a.length === 1) ctx.lineTo(x0 + 1, y0 + 1);
        ctx.strokeStyle = '#000b';
        ctx.lineWidth = width + 2;
        ctx.stroke();
        ctx.strokeStyle = '#fafaf9ed';
        ctx.lineWidth = width;
        ctx.stroke();
      }
  }
  ctx.restore();
}
function navTarget(r, x, y) {
  dest.x = (r.i + clamp((x - r.left) / r.w, 0, 1) * 3) * MW;
  dest.y = (r.j + clamp((y - r.top) / r.h, 0, 1) * 3) * MH;
  setHover(null);
  moveUntil = now + 220;
  scheduleSave();
}
function mapActive() {
  return showingMap ?? (!mounted() && cam.z >= 1.55 && W >= 920);
}
function navigatorLayer() {
  if (peek || document.body.classList.contains('hideHUD') || !mapActive() || H < 470) return;
  const w = clamp(W * 0.155, 184, 265),
    h = w * 0.565,
    left = W - w - 25,
    top = H - h - 68;
  const grip = drag?.mode === 'nav' ? drag.p : null;
  const i = grip?.i ?? Math.floor(cam.x / MW) - 1,
    j = grip?.j ?? Math.floor(cam.y / MH) - 1;
  const px = left + (w * (cam.x / MW - i)) / 3,
    py = top + (h * (cam.y / MH - j)) / 3;
  ctx.save();
  ctx.fillStyle = '#0a0a0bf5';
  ctx.fillRect(left, top, w, h);
  stroke(0.55, 1);
  ctx.strokeRect(left, top, w, h);
  ctx.beginPath();
  ctx.rect(left, top, w, h);
  ctx.clip();
  let width = (w * W) / (3 * MW * sx * cam.z),
    height = (h * H) / (3 * MH * sy * cam.z);
  ctx.fillStyle = '#ffffff17';
  ctx.fillRect(px - width / 2, py - height / 2, width, height);
  stroke(0.91, 1);
  ctx.strokeRect(px - width / 2, py - height / 2, width, height);
  for (let row = 0; row < 3; row++)
    for (let col = 0; col < 3; col++) {
      const x = left + ((col + 0.5) * w) / 3,
        y = top + ((row + 0.5) * h) / 3;
      let id = owners[classOf(i + col, j + row)].i;
      txt(chartNames[id], x, y, clamp(w * 0.062, 12, 15), 0.93, SONG, 500);
    }
  const r = { w, h, left, top, i, j };
  ctx.restore();
  hotspot(left + w / 2, top + h / 2, w, h, 'nav', null, r, () => navTarget(r, mx, my));
}

function paintStatus() {
  $('pen').classList.toggle('on', inkMode);
  $('pen').setAttribute('aria-pressed', inkMode);
  $('undo').hidden = !inkMode && !handwriting.length;
  $('undo').disabled = !handwriting.length;
  $('map').classList.toggle('on', mapActive());

}
$('probe').onclick = () => turnRandom();
$('paper').onclick = () => paperMode(!document.body.classList.contains('paper'));
$('map').onclick = () => {
  showingMap = !mapActive();
  paintStatus();
};
$('panorama').onclick = toggleWorld;
$('pen').onclick = togglePen;
$('undo').onclick = undoInk;

function coordinates(e) {
  mx = e.clientX;
  my = e.clientY;
}
function pinch() {
  let [p, q] = touches.values();
  return { x: (p.x + q.x) * 0.5, y: (p.y + q.y) * 0.5, d: max(3, hypot(p.x - q.x, p.y - q.y)) };
}
function endDrag() {
  drag = null;
  front.style.cursor = 'grab';
}
front.onpointerdown = (e) => {
  if (mode) return;
  if (penDown(e)) return;
  if (peek) {
    peek = null;
    updateBar();
    scheduleSave();
  }
  e.preventDefault();
  coordinates(e);
  front.focus({ preventScroll: true });
  front.setPointerCapture(e.pointerId);
  touches.set(e.pointerId, { x: mx, y: my });
  if (touches.size > 1) {
    endDrag();
    setHover(null);

    gesture = pinch();
    return;
  }
  const hit = hitAt(mx, my),
    a = hit ? hit.a : pick(mx, my);
  if (e.button === 2) {
    if (a) {
      pin(a);
    }
    return;
  }
  const kind =
    e.button === 1 || e.altKey
      ? 'pan'
      : hit?.kind === 'nav'
        ? 'nav'
        : hit?.kind === 'button'
          ? 'button'
          : hit?.kind === 'pin'
            ? 'pin'
            : a
              ? e.shiftKey
                ? 'pluck'
                : 'explore'
              : 'pan';

  const p = hit?.p;
  drag = {
    a,
    hit,
    mode: kind,
    p,
    x: mx,
    y: my,
    moved: false,
    id: e.pointerId,
    sx: dest.x,
    sy: dest.y,
    ox: p?.x,
    oy: p?.y,
  };
  if (p && kind === 'pin') floats = [...floats.filter((i) => i !== p), p];
  front.style.cursor = 'grabbing';
};
front.onpointermove = (e) => {
  coordinates(e);
  addWake(e);
  if (drift.active && drift.inside) {
    front.style.cursor = 'default';
    return;
  }
  if (drawing) {
    penMove(e);
    return;
  }
  if (inkMode && !drag && !hitAt(mx, my)) {
    setHover(null);
    front.style.cursor = 'crosshair';
    return;
  }
  if (peek) {
    updatePeek();
    return;
  }
  if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: mx, y: my });
  if (gesture && touches.size >= 2) {
    let g = pinch();
    if (!spatialZoom(g.x, g.y, g.d / gesture.d)) {
      zoomAt(g.x, g.y, g.d / gesture.d);
      dest.x -= (g.x - gesture.x) / sx / dest.z;
      dest.y -= (g.y - gesture.y) / sy / dest.z;
    }
    constrain(dest);
    gesture = g;
    return;
  }
  if (drag && drag.id === e.pointerId) {
    const { x, y, mode: k } = drag,
      dx = mx - x,
      dy = my - y;
    if (!drag.moved && hypot(dx, dy) > (e.pointerType === 'touch' ? 10 : 5)) {
      drag.moved = true;
      setHover(null);
      if (k === 'pluck') {
        connect = null;
        updateBar();
      }
    }
    if (drag.moved) {
      if (k === 'nav') navTarget(drag.p, mx, my);
      if (k === 'pan' || k === 'explore') {
        dest.x = drag.sx - dx / sx / dest.z;
        dest.y = drag.sy - dy / sy / dest.z;
        constrain(dest);
        moveUntil = now + 55;
      }
      if (k === 'pin') {
        drag.p.x = drag.ox + dx;
        drag.p.y = drag.oy + dy;
        boundPin(drag.p);
      }
    }
    return;
  }
  if (touches.size || mode) return;
  const hit = hitAt(mx, my),
    a = hit ? null : pick(mx, my);
  setHover(a);
  front.style.cursor = hit || a ? 'pointer' : connect ? 'crosshair' : 'grab';
};
front.onpointerup = (e) => {
  coordinates(e);
  if (drawing) {
    if (e.pointerId === drawing.id) {
      penMove(e);
      finishInk();
    }
    return;
  }
  touches.delete(e.pointerId);
  if (touches.size < 2) gesture = null;
  if (!drag || drag.id !== e.pointerId) return;
  const { moved, a, hit, mode: k } = drag;
  endDrag();
  if (moved) {
    if (k === 'pluck') {
      const p = pin(a, mx, my);
      if (p) p.t = -9999;
    }
    scheduleSave();
  } else if (connect && a) {
    linkTo(a);
  } else if (hit) hit.cb();
  else if (k === 'pluck' || k === 'explore') {
    enterNode(a);
  } else if (k === 'pan') {
    if (connect) {
      connect = null;
      updateBar();
    }
    pop(mx, my);
  }
  if (e.pointerType === 'touch') {
    mx = -500;
    my = -500;
    setHover(null);
  }
};
front.onpointercancel = (e) => {
  drawing = null;
  touches.delete(e.pointerId);
  gesture = null;
  endDrag();
  setHover(null);
};
front.onpointerleave = () => {
  if (!drag && !gesture) {
    silkField.wakes.length = 0;
    mx = -500;
    my = -500;
    setHover(null);
  }
};
front.oncontextmenu = (e) => e.preventDefault();
front.ondblclick = (e) => {
  if (mounted()) return;
  if (!hitAt(e.clientX, e.clientY) && !pick(e.clientX, e.clientY)) home();
};
// Work in log zoom so opposite scrolls undo each other. Large wheel packets
// have a soft ceiling, while sub-pixel trackpad input remains continuous.
function wheelFactor(e, distance) {
  const delta = e.deltaMode === 1 ? distance * 36
              : e.deltaMode === 2 ? Math.sign(distance) * 144
              : distance;
  const gain = e.ctrlKey ? .008 : .00115;
  return exp(-.20 * Math.tanh(delta * gain / .20));
}
let wheelUntil = 0, wheelSign = 0, wheelConsumed = false;
function wheelZoom(e) {
  const dy = e.deltaY || (e.shiftKey ? e.deltaX : 0);
  if (!dy || !Number.isFinite(dy)) return;
  const t = performance.now(), dir = Math.sign(dy);
  // A single swipe cannot drill through several levels, or undo a
  // just-restored map position with its trailing inertia.
  if (t > wheelUntil || dir !== wheelSign) wheelConsumed = false;
  wheelUntil = t + 168;
  wheelSign = dir;
  if (wheelConsumed && !e.altKey) return;
  const factor = wheelFactor(e, dy);
  if (!mounted() && !e.altKey && e.shiftKey && !e.ctrlKey && dy < 0 &&
      !hideNames && !inkMode && !connect && !hitAt(mx, my)) {
    const target = pick(mx, my);
    if (target) {
      enterNode(target, true);
      wheelConsumed = true;
      return;
    }
  }
  const page=topScene(), pair=deep.pair, reading=deep.clean, mask=page?.mask;
  if (!spatialZoom(mx, my, factor, e.altKey)) {
    zoomAt(mx, my, factor);
  } else if (page!==topScene() || pair!==deep.pair || reading!==deep.clean || mask!==page?.mask) {
    wheelConsumed = true;
  }
}
front.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    if (mode || drag || peek || drawing) return;
    coordinates(e);
    setHover(null);
    wheelZoom(e);
  },
  { passive: false },
);

function centerZoom(n) {
  setHover(null);
  if (!spatialZoom(W * 0.5, vY, n)) zoomAt(W * 0.5, vY, n);
}
function toggleSound() {
  try {
    soundOn = !soundOn;
    if (soundOn) {
      if (!audioCtx) audioCtx = new AudioContext();
      audioCtx.resume();
      chime(domains[0], true);
    }
  } catch (e) {
    soundOn = false;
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
document.onfullscreenchange = () => {
  $('screen').title = document.fullscreenElement ? '退出全屏　F' : '全屏　F';
  $('screen').classList.toggle('on', !!document.fullscreenElement);
};
$('panel').onclick = (e) => {
  if (e.target === $('panel')) closePanel();
};
$('brand').onclick = $('home').onclick = $('reset').onclick = home;
$('pair5').onclick = togglePair;
$('read5').onclick = () => readSpace();
$('find').onclick = openSearch;
$('saved').onclick = openSaved;
$('screen').onclick = screenMode;
$('sound').onclick = toggleSound;
$('help').onclick = help;
$('less').onclick = () => centerZoom(1 / 1.5);
$('more').onclick = () => centerZoom(1.5);

$('recall').onclick = () => (topScene()?.a.l === 1 ? recite() : toggleMem());
$('clear').onclick = () => {
  floats = [];
  connect = null;
  updateBar();
  scheduleSave();
};
window.onkeydown = (e) => {
  if (e.isComposing) return;
  let key = e.key.toLowerCase();
  if (!e.ctrlKey && !e.altKey && !e.metaKey) {
    if (mode === 'trail' && trailKey(e,key)) return;
    if (!mode && !drag && !drawing && !gesture && !peek && !inkMode && !connect && !e.repeat) {
      if (key==='y' || key==='j' || key==='k') {
        e.preventDefault();
        if(key==='y') openTrail();
        else stepTrail(key==='j'?-1:1);
        return;
      }
    }
  }
  if (key === 'escape') {
    if (peek) {
      unpeek(false);
      return;
    }
    e.preventDefault();
    if (mode) closePanel();
    else if (inkMode) togglePen();
    else if (drag) endDrag();
    else if (connect) {
      connect = null;
      updateBar();
    } else if (retreat()) return;
    else if (document.body.classList.contains('hideHUD')) document.body.classList.remove('hideHUD');
    else if (hideNames) toggleMem();
    else home();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && key === 'k') {
    e.preventDefault();
    if (mode !== 'search') openSearch();
    return;
  }
  if (!mode && (e.ctrlKey || e.metaKey) && key === 'z') {
    e.preventDefault();
    undoInk();
    return;
  }
  if (mode || drawing || e.ctrlKey || e.metaKey || e.altKey) return;
  if (key === 't' && !e.repeat) {
    switchEdge();
    return;
  }
  if (!drag && !peek && !mode && !e.repeat && mounted()) {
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
      if (stepFold(key === '[' || key === 'pageup' ? -1 : 1)) e.preventDefault();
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
  if (!drag && !drawing && !peek && key.startsWith('arrow')) {
    e.preventDefault();
    arrows.add(key);
    return;
  }
  if (!e.repeat && !drag && !drawing && !peek) {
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
    !drag &&
    !gesture &&
    !(e.target.tagName === 'BUTTON' && e.target.matches(':focus-visible'))
  ) {
    e.preventDefault();
    if (!peek) {
      peek = { cam: { ...dest }, x: mx, y: my, far: dest.z < 1.5 };
      setHover(null);
      updatePeek();
      updateBar();
    }
    return;
  }
  if (peek) return;
  if (key === '+' || key === '=') {
    centerZoom(1.32);
    return;
  }
  if (key === '-' || key === '_') {
    centerZoom(1 / 1.32);
    return;
  }
  if (e.repeat) return;
  const acts = {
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
    $('paper').click();
    return;
  }
  if (key === 'a' && mounted()) {
    mark(topScene().a);
    return;
  }
  if (acts[key]) {
    e.preventDefault();
    acts[key]();
  }
};
window.onkeyup = (e) => {
  arrows.delete(e.key.toLowerCase());
  if (e.key === ' ') unpeek();
};
window.addEventListener('blur', () => {
  arrows.clear();
  if (drawing) finishInk();
  unpeek(false);
  touches.clear();
  gesture = null;
  endDrag();
  setHover(null);
});
window.addEventListener('resize', size);
window.addEventListener('pagehide', storeState);
window.addEventListener('pageshow', () => {
  moveUntil = performance.now() + 300;
});
scene.addEventListener('webglcontextlost', (e) => e.preventDefault());
scene.addEventListener('webglcontextrestored', () => {
  render = bootRenderer();
});
