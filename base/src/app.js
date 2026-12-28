// 漫游、输入、季候与存档。页面只做三件事：铺纸、看山河、读落点。

const WORLD = { width: STAGE.width, height: STAGE.height };
const SAVE_KEY = 'shanshui-base.v1';
const scene = document.getElementById('scene');
const front = document.getElementById('front');
const ctx = front.getContext('2d');
const view = { W: 1, H: 1, DPR: 1 };
const homeCam = { x: WORLD.width / 2, y: WORLD.height / 2, z: 1 };
const camera = { ...homeCam };
const target = { ...homeCam };
let season = SEASONS[0];
let ink = null;
let hoverIndex = -1;
let ready = false;
let time = 0;
let last = 0;
let saveTimer = 0;
let toastTimer = 0;
const drift = new Drift();

const fit = () => Math.min(view.W / WORLD.width, view.H / WORLD.height);
const scale = () => fit() * camera.z;
const clampNum = (v, a, b) => (v < a ? a : v > b ? b : v);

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

function applySeason(id, remember = true) {
  season = seasonById(id);
  const style = document.documentElement.style;
  for (const [key, value] of Object.entries(season.css)) style.setProperty('--' + key, value);
  document.querySelector('meta[name="theme-color"]').setAttribute('content', season.css.paper);
  for (const button of document.querySelectorAll('.seasons button')) {
    button.setAttribute('aria-pressed', String(button.dataset.season === season.id));
  }
  drift.setSeason(season.id);
  if (remember) scheduleSave();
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
  Object.assign(target, homeCam);
  clampTo(target);
  closePanel();
  scheduleSave();
}

function saveState() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      v: 1,
      x: +camera.x.toFixed(1),
      y: +camera.y.toFixed(1),
      z: +camera.z.toFixed(3),
      season: season.id,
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
    saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
  } catch {
    return;
  }
  if (!saved || saved.v !== 1) return;
  if (![saved.x, saved.y, saved.z].every((v) => typeof v === 'number' && Number.isFinite(v))) return;
  if (!(saved.x >= 0 && saved.x <= WORLD.width && saved.y >= 0 && saved.y <= WORLD.height)) return;
  if (SEASONS.some((s) => s.id === saved.season)) applySeason(saved.season, false);
  camera.x = target.x = saved.x;
  camera.y = target.y = saved.y;
  camera.z = target.z = clampNum(saved.z, 0.55, 9);
  clampTo(camera);
  clampTo(target);
  setTimeout(() => toast('已续上次的漫游'), 1100);
}

function animate(dt) {
  const k = 1 - Math.exp(-dt * 13);
  camera.x += (target.x - camera.x) * k;
  camera.y += (target.y - camera.y) * k;
  camera.z += (target.z - camera.z) * k;
  if (Math.abs(target.z - camera.z) < 0.0005) camera.z = target.z;
}

function drawFallback() {
  const { W, H } = view;
  ctx.fillStyle = season.css.paper;
  ctx.fillRect(0, 0, W, H);
  const stone = season.stone;
  ctx.save();
  for (let i = 0; i < 4; i++) {
    const x = ((i * 0.31 + 0.17) % 1) * W;
    const y = ((i * 0.44 + 0.23) % 1) * H;
    const r = Math.max(W, H) * (0.28 + i * 0.07);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${stone.map((v) => Math.round(v * 255)).join(',')},.10)`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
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
      theme: season,
    });
  } else {
    drawFallback();
  }
  ctx.clearRect(0, 0, view.W, view.H);
  drawMarkers(ctx, {
    camera, scale: s, view, theme: season,
    activeId: panel.openIndex, hoverId: hoverIndex,
  });
  drift.draw(ctx, season);
}

function frame(now) {
  const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
  last = now;
  time += dt;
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
  front.addEventListener('pointerdown', (event) => {
    front.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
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
    if (!pointers.has(event.pointerId)) {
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
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : 1);
    zoomBy(Math.exp(-delta * 0.00135), event.clientX, event.clientY);
  }, { passive: false });

  front.addEventListener('pointerleave', () => {
    if (hoverIndex !== -1) {
      hoverIndex = -1;
      front.classList.remove('pointing');
    }
  });

  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const s = fit() * target.z;
    const step = 120 / s;
    let handled = true;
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
        closePanel();
        break;
      case '1':
      case '2':
      case '3':
      case '4':
        applySeason(SEASONS[Number(event.key) - 1].id);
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
      event.preventDefault();
      clampTo(target);
      scheduleSave();
    }
  });
}

function bindUI() {
  for (const button of document.querySelectorAll('.seasons button')) {
    button.addEventListener('click', () => applySeason(button.dataset.season));
  }
  document.getElementById('in').addEventListener('click', () => zoomBy(1.4));
  document.getElementById('out').addEventListener('click', () => zoomBy(1 / 1.4));
  document.getElementById('home').addEventListener('click', resetView);
  document.getElementById('help').addEventListener('click', openHelp);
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
  applySeason('spring', false);
  resize();
  const rivers = riverAtlas(WORLD.width, WORLD.height);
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
    ink.resize();
  } else {
    setTimeout(() => toast('此浏览器未启用 WebGL2，已退回静态纸面', 3600), 1400);
  }
  restoreState();
  bindInput();
  bindUI();
  requestAnimationFrame(frame);
}

boot();
