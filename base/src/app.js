// 漫游、纸墨、动效与存档。页面只做三件事：铺纸、看山河、读落点。

const WORLD = { width: STAGE.width, height: STAGE.height };
const SAVE_KEY = 'shanshui-base.v2';
const scene = document.getElementById('scene');
const front = document.getElementById('front');
const ctx = front.getContext('2d');
const view = { W: 1, H: 1, DPR: 1 };
const homeCam = { x: WORLD.width / 2, y: WORLD.height / 2, z: 1 };
const camera = { ...homeCam };
const target = { ...homeCam };
let theme = THEMES[0];
let ink = null;
let hoverIndex = -1;
let ready = false;
let time = 0;
let last = 0;
let saveTimer = 0;
let toastTimer = 0;
let open = 0;
let energy = 0;
let flight = null;
let glazeOn = true;
let overview = false;
let peekZ = 0;
let silk = 1;
let travel = 1;
const drift = new Drift();

const fit = () => Math.min(view.W / WORLD.width, view.H / WORLD.height);
const scale = () => fit() * camera.z;
const clampNum = (v, a, b) => (v < a ? a : v > b ? b : v);
const inkRgba = (a) => `rgba(${theme.inkRgb.map((v) => Math.round(v * 255)).join(',')},${a})`;

function clampTo(c) {
  const s = fit() * c.z;
  const halfW = view.W / (2 * s);
  const halfH = view.H / (2 * s);
  c.x = halfW * 2 >= WORLD.width ? WORLD.width / 2 : clampNum(c.x, halfW, WORLD.width - halfW);
  c.y = halfH * 2 >= WORLD.height ? WORLD.height / 2 : clampNum(c.y, halfH, WORLD.height - halfH);
}

function toast(text, duration = 2200) {
  const el = document.getElementById('toast');
  el.textContent = text;
  el.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('visible'), duration);
}

function applyTheme(id, remember = true, announce = false) {
  theme = themeById(id);
  const style = document.documentElement.style;
  for (const [key, value] of Object.entries(theme.css)) style.setProperty('--' + key, value);
  style.colorScheme = theme.light ? 'light' : 'dark';
  document.querySelector('meta[name="theme-color"]').setAttribute('content', theme.paper);
  for (const button of document.querySelectorAll('.seasons button')) {
    button.setAttribute('aria-pressed', String(button.dataset.season === theme.season));
  }
  const name = document.getElementById('paperName');
  if (name) name.textContent = theme.name;
  const phase = document.getElementById('phase');
  if (phase) phase.setAttribute('d', moonPhase(THEMES.indexOf(theme)));
  const paperButton = document.getElementById('paper');
  if (paperButton) {
    paperButton.title = `纸墨：${theme.name} · ${theme.sub}　I`;
    paperButton.setAttribute('aria-label', `纸墨设色：当前${theme.name}，点击选择`);
  }
  for (const button of document.querySelectorAll('#papers .swatch')) {
    button.setAttribute('aria-checked', String(button.dataset.theme === theme.id));
  }
  const glaze = document.getElementById('glaze');
  if (glaze) {
    glaze.textContent = '烟岚：' + (glazeOn ? '开' : '关');
    glaze.setAttribute('aria-pressed', String(glazeOn));
  }
  drift.setTheme(theme, !ink);
  if (remember) scheduleSave();
  if (announce) toast(`${theme.name}　·　${theme.sub}`);
}

function applySeason(id) {
  const themeId = SEASON_THEME[id];
  if (themeId) applyTheme(themeId, true, true);
}

function cycleTheme(step = 1) {
  const index = THEMES.indexOf(theme);
  applyTheme(THEMES[(index + step + THEMES.length) % THEMES.length].id, true, true);
}

function buildSwatches() {
  const box = document.getElementById('papers');
  if (!box || box.children.length) return;
  for (const item of THEMES) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'swatch';
    button.dataset.theme = item.id;
    button.setAttribute('role', 'radio');
    button.setAttribute('aria-checked', String(item.id === theme.id));
    button.style.setProperty('--dot', item.paper);
    button.style.setProperty('--dot-ink', item.ink);
    button.innerHTML = `<i aria-hidden="true"></i><b>${item.name}</b><small>${item.sub}</small>`;
    button.addEventListener('click', () => {
      applyTheme(item.id, true, false);
      togglePapers(false);
    });
    box.append(button);
  }
  const foot = document.createElement('div');
  foot.className = 'paper-foot';
  foot.innerHTML = [
    '<label>贴边<input id="travel" type="range" min=".35" max="1.8" step=".05" value="1"></label>',
    '<label>流线<input id="silk" type="range" min="0" max="1.8" step=".05" value="1"></label>',
    '<button id="glaze" aria-pressed="true" title="烟岚开合">烟岚：开</button>',
  ].join('');
  box.append(foot);
  foot.querySelector('#glaze').addEventListener('click', () => {
    glazeOn = !glazeOn;
    applyTheme(theme.id, true, false);
  });
  foot.querySelector('#travel').addEventListener('input', (event) => {
    travel = Number(event.target.value);
    scheduleSave();
  });
  foot.querySelector('#silk').addEventListener('input', (event) => {
    silk = Number(event.target.value);
    scheduleSave();
  });
  syncPrefs();
}

function syncPrefs() {
  const travelInput = document.getElementById('travel');
  const silkInput = document.getElementById('silk');
  if (travelInput) travelInput.value = String(travel);
  if (silkInput) silkInput.value = String(silk);
}

function togglePapers(openIt) {
  const box = document.getElementById('papers');
  const button = document.getElementById('paper');
  if (!box || !button) return;
  const next = openIt === undefined ? box.hidden : openIt;
  box.hidden = !next;
  button.setAttribute('aria-expanded', String(next));
}

function resize() {
  const W = Math.max(280, window.innerWidth);
  const H = Math.max(280, window.innerHeight);
  const DPR = Math.min(2, window.devicePixelRatio || 1);
  view.W = W;
  view.H = H;
  view.DPR = DPR;
  for (const canvas of [scene, front]) {
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
  }
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (ink) ink.resize(W, H, DPR);
  drift.resize(W, H);
  clampTo(camera);
  clampTo(target);
}

function zoomBy(factor, px = view.W / 2, py = view.H / 2) {
  const z = clampNum(target.z * factor, 0.55, 9);
  if (z === target.z) return;
  const s0 = fit() * target.z;
  const s1 = fit() * z;
  const wx = target.x + (px - view.W / 2) / s0;
  const wy = target.y + (py - view.H / 2) / s0;
  target.x = wx - (px - view.W / 2) / s1;
  target.y = wy - (py - view.H / 2) / s1;
  target.z = z;
  clampTo(target);
  scheduleSave();
}

function resetView() {
  flight = null;
  Object.assign(target, homeCam);
  clampTo(target);
  closePanel();
  scheduleSave();
}

function saveState() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      v: 2,
      x: +camera.x.toFixed(1),
      y: +camera.y.toFixed(1),
      z: +camera.z.toFixed(3),
      theme: theme.id,
      glaze: glazeOn ? 1 : 0,
      silk,
      travel,
    }));
  } catch {
    /* 本地存档不可用时照样离线漫游 */
  }
}

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveState, 420);
}

function restoreState() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(SAVE_KEY) || localStorage.getItem('shanshui-base.v1') || 'null');
  } catch {
    return false;
  }
  if (!saved) return false;
  const id = saved.theme || SEASON_THEME[saved.season] || 'indigo';
  glazeOn = saved.glaze !== 0;
  if (typeof saved.silk === 'number') silk = clampNum(saved.silk, 0, 1.8);
  if (typeof saved.travel === 'number') travel = clampNum(saved.travel, 0.35, 1.8);
  applyTheme(id, false);
  syncPrefs();
  if (![saved.x, saved.y, saved.z].every((v) => typeof v === 'number' && Number.isFinite(v))) return true;
  if (!(saved.x >= 0 && saved.x <= WORLD.width && saved.y >= 0 && saved.y <= WORLD.height)) return true;
  camera.x = target.x = saved.x;
  camera.y = target.y = saved.y;
  camera.z = target.z = clampNum(saved.z, 0.55, 9);
  clampTo(camera);
  clampTo(target);
  setTimeout(() => toast('已续上次的漫游'), 1100);
  return true;
}

/** 首访沿河飞入：从主河道缓缓进入山河中央，任何操作都可打断。 */
function startFlight(rivers) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const river = rivers[0].p;
  if (!river || river.length < 8) return;
  const path = [];
  const steps = 72;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const src = river[Math.round((0.10 + u * 0.42) * (river.length - 1))];
    const k = u < 0.72 ? 0 : (u - 0.72) / 0.28;
    const e = k * k * (3 - 2 * k);
    path.push({
      x: src.x * (1 - e) + homeCam.x * e,
      y: src.y * (1 - e) + homeCam.y * e,
      z: (0.86 + 0.4 * u) * (1 - e) + homeCam.z * e,
    });
  }
  flight = { path, start: performance.now(), dur: 4200 };
  const first = path[0];
  camera.x = target.x = first.x;
  camera.y = target.y = first.y;
  camera.z = target.z = first.z;
  clampTo(camera);
  clampTo(target);
}

function cancelFlight() {
  if (!flight) return;
  flight = null;
  Object.assign(target, camera);
  clampTo(target);
}

function animate(dt) {
  const px = camera.x;
  const py = camera.y;
  if (flight) {
    const u = clampNum((performance.now() - flight.start) / flight.dur, 0, 1);
    const f = u * u * (3 - 2 * u);
    const at = f * (flight.path.length - 1);
    const i = Math.min(flight.path.length - 2, Math.floor(at));
    const q = flight.path[i];
    const n = flight.path[i + 1];
    const k = at - i;
    camera.x = target.x = q.x + (n.x - q.x) * k;
    camera.y = target.y = q.y + (n.y - q.y) * k;
    camera.z = target.z = q.z + (n.z - q.z) * k;
    if (u >= 1) flight = null;
  } else {
    const k = 1 - Math.exp(-dt * 13);
    camera.x += (target.x - camera.x) * k;
    camera.y += (target.y - camera.y) * k;
    camera.z += (target.z - camera.z) * k;
    if (Math.abs(target.z - camera.z) < 0.0005) camera.z = target.z;
  }
  open += ((panel.openIndex >= 0 ? 1 : 0) - open) * (1 - Math.exp(-dt * 9));
  const speed = Math.hypot(camera.x - px, camera.y - py) / Math.max(dt, 1 / 240);
  energy += (Math.min(1, speed / 1600) - energy) * (1 - Math.exp(-dt * 5));
}

function drawFallback() {
  const { W, H } = view;
  ctx.fillStyle = theme.css.paper;
  ctx.fillRect(0, 0, W, H);
  const stone = theme.stoneRgb.map((v) => Math.round(v * 255));
  ctx.save();
  for (let i = 0; i < 4; i++) {
    const x = ((i * 0.31 + 0.17) % 1) * W;
    const y = ((i * 0.44 + 0.23) % 1) * H;
    const r = Math.max(W, H) * (0.28 + i * 0.07);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${stone.join(',')},.10)`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.restore();
}

// —— 指针拨水、点击涟漪与贴边呼吸 ——
const pointer = { x: 0, y: 0, inside: false };
const edge = { on: true, active: false, pressure: 0, dx: 0, dy: 0 };
const wake = [];
const ripples = [];

function pushWake(x, y) {
  const now = performance.now();
  const p = wake[wake.length - 1];
  if (p && Math.hypot(x - p.x, y - p.y) < 2.4) return;
  if (p && now - p.t > 97) wake.length = 0;
  wake.push({ x, y, t: now });
  if (wake.length > 85) wake.shift();
}

function drawWake(ctx) {
  const now = performance.now();
  while (wake.length && now - wake[0].t > 432) wake.shift();
  if (wake.length < 3 || panel.openIndex >= 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = inkRgba(1);
  for (const side of [-1.2, 0, 1.2]) {
    for (let i = 1; i < wake.length; i++) {
      const p = wake[i];
      const q = wake[i - 1];
      const age = clampNum((now - p.t) / 432, 0, 1);
      const dx = p.x - q.x;
      const dy = p.y - q.y;
      const len = Math.hypot(dx, dy) || 1;
      const off = side * (4 + 20 * age);
      ctx.globalAlpha = (1 - age) ** 2 * (side ? 0.10 : 0.2);
      ctx.lineWidth = side ? 0.9 : 1.4;
      ctx.beginPath();
      ctx.moveTo(q.x - (dy / len) * off, q.y + (dx / len) * off);
      ctx.lineTo(p.x - (dy / len) * off, p.y + (dx / len) * off);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function addRipple(x, y) {
  ripples.push({ x, y, t: performance.now() });
  if (ripples.length > 6) ripples.shift();
}

function drawRipples(ctx) {
  const now = performance.now();
  for (let i = ripples.length - 1; i >= 0; i--) {
    const age = (now - ripples[i].t) / 812;
    if (age > 1) {
      ripples.splice(i, 1);
      continue;
    }
    for (let j = 0; j < 4; j++) {
      const u = age - 0.077 * j;
      if (u < 0) continue;
      const radius = 14 + 218 * u * (1.46 - 0.46 * u);
      ctx.save();
      ctx.strokeStyle = inkRgba(1);
      ctx.globalAlpha = (0.36 - 0.06 * j) * (1 - u) ** 3;
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.ellipse(ripples[i].x, ripples[i].y, radius, radius * 0.91, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}

function edgeTick(dt) {
  edge.active = false;
  edge.pressure = 0;
  if (!edge.on || !pointer.inside || drag || pinch || panel.openIndex >= 0 || flight) return;
  const margin = 34;
  const dx = pointer.x < margin ? -1 : pointer.x > view.W - margin ? 1 : 0;
  const dy = pointer.y < margin ? -1 : pointer.y > view.H - margin ? 1 : 0;
  if (!dx && !dy) return;
  const mx = dx ? (dx < 0 ? pointer.x : view.W - pointer.x) : Infinity;
  const my = dy ? (dy < 0 ? pointer.y : view.H - pointer.y) : Infinity;
  const pressure = clampNum(1 - Math.min(mx, my) / margin, 0, 1);
  const len = Math.hypot(dx, dy) || 1;
  const s = fit() * target.z;
  const speed = ((30 + 210 * pressure) / s) * travel;
  target.x += (dx / len) * speed * dt;
  target.y += (dy / len) * speed * dt;
  clampTo(target);
  edge.active = true;
  edge.pressure = pressure;
  edge.dx = dx;
  edge.dy = dy;
}

function drawEdgeMark(ctx) {
  if (!edge.active || edge.pressure <= 0) return;
  const { W, H } = view;
  const breath = Math.sin(time * 3.5 + edge.dx - edge.dy) * 1.2;
  const width = 18 + edge.pressure * 28 + breath;
  ctx.save();
  const horizontal = edge.dy !== 0;
  const fromTop = edge.dy < 0;
  const fromLeft = edge.dx < 0;
  const g = horizontal
    ? ctx.createLinearGradient(0, fromTop ? 0 : H, 0, fromTop ? width : H - width)
    : ctx.createLinearGradient(fromLeft ? 0 : W, 0, fromLeft ? width : W - width, 0);
  g.addColorStop(0, inkRgba(0.18 * edge.pressure));
  g.addColorStop(1, inkRgba(0));
  ctx.fillStyle = g;
  if (horizontal) ctx.fillRect(0, fromTop ? 0 : H - width, W, width);
  else ctx.fillRect(fromLeft ? 0 : W - width, 0, width, H);
  ctx.strokeStyle = inkRgba(0.28 * edge.pressure);
  ctx.lineWidth = 1;
  ctx.beginPath();
  const span = horizontal ? W : H;
  for (let i = 0; i <= span; i += 18) {
    const wave = Math.sin(i * 0.031 + time * 1.4) * (2.5 + 2 * edge.pressure);
    if (horizontal) {
      const y = fromTop ? 8 + wave : H - 8 - wave;
      if (i) ctx.lineTo(i, y);
      else ctx.moveTo(i, y);
    } else {
      const x = fromLeft ? 8 + wave : W - 8 - wave;
      if (i) ctx.lineTo(x, i);
      else ctx.moveTo(x, i);
    }
  }
  ctx.stroke();
  ctx.restore();
}

function draw() {
  const s = scale();
  const worldW = view.W / s;
  const worldH = view.H / s;
  if (ink) {
    ink.draw({
      camera,
      scale: s,
      field: [
        (camera.x - worldW / 2) / WORLD.width,
        (camera.y - worldH / 2) / WORLD.height,
        worldW / WORLD.width,
        worldH / WORLD.height,
      ],
      time,
      zoom: camera.z,
      theme,
      open,
      energy,
      glaze: glazeOn ? 1 : 0,
      flow: silk * 0.05,
    });
  } else {
    drawFallback();
  }
  ctx.clearRect(0, 0, view.W, view.H);
  drawWater(ctx, { camera, view, scale: s, theme, time, energy, silk, open });
  drawWake(ctx);
  drawRipples(ctx);
  drawMarkers(ctx, {
    camera, scale: s, view, theme,
    activeId: panel.openIndex, hoverId: hoverIndex,
  });
  drift.draw(ctx, theme);
  drawEdgeMark(ctx);
}

function frame(now) {
  const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
  last = now;
  time += dt;
  edgeTick(dt);
  animate(dt);
  drift.update(dt, time);
  draw();
  if (!ready) {
    ready = true;
    const loading = document.getElementById('loading');
    loading.classList.add('done');
    setTimeout(() => (loading.hidden = true), 620);
    if (view.W < 560) toast('点击墨点阅读　拖动或双指漫游', 2800);
  }
  requestAnimationFrame(frame);
}

// —— 输入 ——
const pointers = new Map();
let drag = null;
let pinch = null;

function pointerCenter() {
  const list = [...pointers.values()];
  if (list.length < 2) return { x: 0, y: 0, dist: 1 };
  const [a, b] = list;
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    dist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
  };
}

function bindInput() {
  front.addEventListener('pointerenter', (event) => {
    pointer.inside = true;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
  });

  front.addEventListener('pointerdown', (event) => {
    cancelFlight();
    front.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    pointer.inside = true;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    front.classList.add('dragging');
    if (pointers.size === 1) {
      drag = { x: event.clientX, y: event.clientY, cx: target.x, cy: target.y, moved: 0, t: performance.now() };
      pinch = null;
    } else if (pointers.size === 2) {
      drag = null;
      const c = pointerCenter();
      pinch = { ...c, cam: { ...target } };
    }
  });

  front.addEventListener('pointermove', (event) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.inside = true;
    if (!pointers.has(event.pointerId)) {
      if (!panel.openIndex && !flight) pushWake(event.clientX, event.clientY);
      const index = hitTest(event.clientX, event.clientY);
      if (index !== hoverIndex) {
        hoverIndex = index;
        front.classList.toggle('pointing', index >= 0);
      }
      return;
    }
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pinch && pointers.size >= 2) {
      const c = pointerCenter();
      const z = clampNum(pinch.cam.z * (c.dist / pinch.dist), 0.55, 9);
      const s0 = fit() * pinch.cam.z;
      const wx = pinch.cam.x + (pinch.x - view.W / 2) / s0;
      const wy = pinch.cam.y + (pinch.y - view.H / 2) / s0;
      const s1 = fit() * z;
      target.z = camera.z = z;
      target.x = camera.x = wx - (c.x - view.W / 2) / s1;
      target.y = camera.y = wy - (c.y - view.H / 2) / s1;
      clampTo(camera);
      clampTo(target);
      return;
    }
    if (!drag) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
    const s = fit() * target.z;
    target.x = camera.x = drag.cx - dx / s;
    target.y = camera.y = drag.cy - dy / s;
    clampTo(camera);
    clampTo(target);
  });

  const release = (event) => {
    if (!pointers.has(event.pointerId)) return;
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinch = null;
    if (pointers.size) return;
    front.classList.remove('dragging');
    if (drag && drag.moved < 6 && performance.now() - drag.t < 650) {
      addRipple(event.clientX, event.clientY);
      const index = hitTest(event.clientX, event.clientY);
      if (index >= 0) openItem(index);
      else if (panel.openIndex >= 0) closePanel();
    }
    drag = null;
    scheduleSave();
  };
  front.addEventListener('pointerup', release);
  front.addEventListener('pointercancel', release);

  front.addEventListener('wheel', (event) => {
    event.preventDefault();
    cancelFlight();
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : 1);
    zoomBy(Math.exp(-delta * 0.00135), event.clientX, event.clientY);
  }, { passive: false });

  front.addEventListener('pointerleave', () => {
    pointer.inside = false;
    wake.length = 0;
    if (hoverIndex !== -1) {
      hoverIndex = -1;
      front.classList.remove('pointing');
    }
  });

  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target instanceof HTMLInputElement) return;
    const s = fit() * target.z;
    const step = 120 / s;
    let handled = true;
    const moving = ['ArrowLeft', 'a', 'A', 'ArrowRight', 'd', 'D', 'ArrowUp', 'w', 'W', 'ArrowDown', 's', 'S'];
    switch (event.key) {
      case 'ArrowLeft':
      case 'a':
      case 'A':
        target.x -= step;
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
        target.x += step;
        break;
      case 'ArrowUp':
      case 'w':
      case 'W':
        target.y -= step;
        break;
      case 'ArrowDown':
      case 's':
      case 'S':
        target.y += step;
        break;
      case '+':
      case '=':
        zoomBy(1.3);
        break;
      case '-':
      case '_':
        zoomBy(1 / 1.3);
        break;
      case '0':
      case 'Home':
        resetView();
        break;
      case 'Escape':
        if (!document.getElementById('papers').hidden) togglePapers(false);
        else closePanel();
        break;
      case 'i':
      case 'I':
        cycleTheme(1);
        break;
      case 'g':
      case 'G':
        overview = !overview;
        if (overview) {
          target.x = homeCam.x;
          target.y = homeCam.y;
          target.z = 0.62;
        } else target.z = 1;
        toast(overview ? '远景' : '回到眼前');
        break;
      case ' ':
        if (!peekZ) {
          peekZ = target.z;
          target.z = Math.max(0.55, target.z * 0.72);
        }
        break;
      case 't':
      case 'T':
        edge.on = !edge.on;
        toast(edge.on ? '贴边漫游：开' : '贴边漫游：关');
        break;
      case '1':
      case '2':
      case '3':
      case '4':
      case '5':
      case '6':
      case '7':
      case '8':
        applyTheme(THEMES[Number(event.key) - 1].id, true, true);
        break;
      case '?':
      case 'h':
      case 'H':
        openHelp();
        break;
      default:
        handled = false;
    }
    if (handled) {
      if (moving.includes(event.key)) cancelFlight();
      event.preventDefault();
      clampTo(target);
      scheduleSave();
    }
  });

  window.addEventListener('keyup', (event) => {
    if (event.key === ' ' && peekZ) {
      target.z = peekZ;
      peekZ = 0;
      clampTo(target);
    }
  });
}

function bindUI() {
  for (const button of document.querySelectorAll('.seasons button')) {
    button.addEventListener('click', () => applySeason(button.dataset.season));
  }
  document.getElementById('paper').addEventListener('click', (event) => {
    event.stopPropagation();
    togglePapers();
  });
  document.getElementById('papers').addEventListener('click', (event) => event.stopPropagation());
  document.addEventListener('click', () => togglePapers(false));
  document.getElementById('in').addEventListener('click', () => zoomBy(1.4));
  document.getElementById('out').addEventListener('click', () => zoomBy(1 / 1.4));
  document.getElementById('home').addEventListener('click', resetView);
  document.getElementById('help').addEventListener('click', openHelp);
  document.getElementById('edge').addEventListener('click', () => {
    edge.on = !edge.on;
    document.getElementById('edge').setAttribute('aria-pressed', String(edge.on));
    toast(edge.on ? '贴边漫游：开' : '贴边漫游：关');
  });
  document.getElementById('pclose').addEventListener('click', closePanel);
  panel.root.addEventListener('pointerdown', (event) => {
    if (event.target === panel.root) closePanel();
  });
  window.addEventListener('resize', resize);
  window.addEventListener('pagehide', saveState);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveState();
  });
}

function boot() {
  bindPanel();
  buildSwatches();
  resize();
  const rivers = riverAtlas(WORLD.width, WORLD.height);
  buildWater(rivers);
  const sheet = buildStageSheet(WORLD.width, WORLD.height, rivers, STAGE.spots);
  const grain = makeTooth();
  try {
    ink = createInk(scene);
  } catch (error) {
    console.warn('WebGL2 初始化失败', error);
    ink = null;
  }
  if (ink) {
    ink.upload(sheet, grain);
    ink.resize(view.W, view.H, view.DPR);
  } else {
    setTimeout(() => toast('此浏览器未启用 WebGL2，已退回静态纸面', 3600), 1400);
  }
  const resumed = restoreState();
  if (!resumed) {
    applyTheme('indigo', false);
    startFlight(rivers);
  }
  bindInput();
  bindUI();
  document.getElementById('edge').setAttribute('aria-pressed', String(edge.on));
  requestAnimationFrame(frame);
}

boot();
