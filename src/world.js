const wordsBeyond = /*wordsBeyond*/;
let W,
  H,
  DPR,
  sx,
  sy,
  sc,
  vY,
  ground = 1,
  cam = { x: MW / 2, y: MH / 2, z: homeScale() },
  dest = { ...cam },
  live = [],
  hits = [],
  artHit = [],
  now = 0,
  last = 0,
  delta = 0.016,
  clock = 0,
  birth = 0;
let hover = null,
  hold = 0,
  hi = new Set(),
  marked = new Set(),
  myLines = [],
  floats = [],
  audioCtx = null,
  net = false,
  hideNames = false,
  connect = null,
  drag = null,
  gesture = null,
  fx = 0,
  fy = 0,
  force = 0,
  flash = null,
  query = '',
  matches = [],
  choice = 0,
  mode = '',
  soundOn = false,
  paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
let mx = -500,
  my = -500,
  moveUntil = 0,
  flashID,
  sinceSave = 0;
const pointBuffer = { px: 0, py: 0 };
const mapX = (x, y) => projectPosition(x, y, pointBuffer).px;
const mapY = (y, x) => projectPosition(x, y, pointBuffer).py;
let minimumZoom = 0.49;

const isSmall = () => W < 740;
const linkID = (a, b) => (a.id < b.id ? [a.id, b.id] : [b.id, a.id]);
const byName = (s) => lookup.get(s);
const STORE = 'shanshui.poetry.v1.' + location.pathname + '.' + catalogID + (portrait ? '.tall' : '');
let persistence = true;
function constrain(v) {
  v.z = clamp(v.z, minimumZoom, 12);
}
function size() {
  trail.frozen=false;
  still8=0;cacheStamp=lastInk="";
  deep.stamp = '';
  W = innerWidth;
  H = innerHeight;
  DPR = min(devicePixelRatio || 1, 2, Math.max(1, Math.sqrt(5490000 / (W * H))));
  sx = W / MW;
  sy = max(1, H - (isSmall() ? 86 : 103)) / MH;
  sc = min(sx, sy);
  vY = H * 0.5 + 3;
  if (sy > sx * 1.7) sy = sx * 1.7;
  if (sx > sy * 1.32) sx = sy * 1.32;
  sx = max(sx, W / (2.56 * MW));
  sy = max(sy, H / (2.56 * MH));
  minimumZoom = max(0.415, W / (MW * sx * 2.72), H / (MH * sy * 2.72));
  constrain(cam);
  constrain(dest);
  for (let cv of [front, scene]) {
    cv.width = Math.ceil(W * DPR);
    cv.height = Math.ceil(H * DPR);
  }
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  for (let p of floats) boundPin(p);
  moveUntil = performance.now() + 500;
}
function easeTo(d = 12) {
  return 1 - exp(-delta * d);
}
const blend = (a, b, s = 12) => (paused ? b : mix(a, b, easeTo(s)));
function zoomAt(x, y, f) {
  const z = clamp(dest.z * f, minimumZoom, 12);
  dest.x += ((x - W * 0.5) / sx) * (1 / dest.z - 1 / z);
  dest.y += ((y - vY) / sy) * (1 / dest.z - 1 / z);
  dest.z = z;
  constrain(dest);
  moveUntil = now + 105;
  scheduleSave();
}
function storeState() {
  try {
    localStorage.setItem(
      STORE,
      JSON.stringify({
        passage: syncDepthStore(),
        paper: document.body.classList.contains('paper'),
        marks: [...marked],
        notes: handwriting,
        lines: myLines,
        cam: peek ? peek.cam : dest,
        pins: floats.map((p) => [p.a.id, p.x / W, p.y / H]),
        paused,
        edge: drift.enabled,
        edgeSpeed: drift.speed,
        silk: drift.intensity,
      }),
    );
  } catch (e) {
    persistence = false;
  }
}
function scheduleSave() {
  clearTimeout(sinceSave);
  sinceSave = setTimeout(storeState, 350);
}
function loadState() {
  try {
    let s = JSON.parse(localStorage.getItem(STORE));
    if (!s) return;
    if (typeof s.edge === 'boolean') drift.enabled = s.edge;
    if (Number.isFinite(s.edgeSpeed)) drift.speed = clamp(s.edgeSpeed, 0.35, 1.8);
    if (Number.isFinite(s.silk)) drift.intensity = clamp(s.silk, 0, 1.8);
    handwriting = Array.isArray(s.notes) ? s.notes : [];
    marked = new Set((s.marks || []).filter((n) => N[n]));
    myLines = (s.lines || []).filter(([i, j]) => N[i] && N[j] && i !== j);
    if (s.cam && [s.cam.x, s.cam.y, s.cam.z].every(Number.isFinite)) {
      dest = s.cam;
      constrain(dest);
      cam = { ...dest };
    }
    paperMode(!!s.paper, false);
    reopenDepth(s.passage);
    if (typeof s.paused === 'boolean') paused = s.paused;

    for (let [i, u, v] of s.pins || []) if (N[i] && isFinite(u) && isFinite(v)) pin(N[i], u * W, v * H, true);
  } catch (e) {
    persistence = false;
  }
}
function sound(f, d = 0.26, amp = 0.035, t = 0) {
  if (!soundOn || !audioCtx) return;
  const ac = audioCtx,
    o = ac.createOscillator(),
    g = ac.createGain(),
    start = ac.currentTime + t;
  o.type = 'sine';
  o.frequency.value = f;
  g.gain.setValueAtTime(0.00001, start);
  g.gain.exponentialRampToValueAtTime(amp, start + 0.02);
  g.gain.exponentialRampToValueAtTime(0.00001, start + d);
  o.connect(g);
  g.connect(ac.destination);
  o.start(start);
  o.stop(start + d + 0.03);
}
function chime(a, wide = false) {
  let f = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 784, 880, 523.25, 392][a.d % 12];
  sound(f, 0.38, 0.025);
  if (wide) {
    sound(f * 1.5, 0.54, 0.021, 0.055);
    sound(f * 2, 0.73, 0.011, 0.11);
  }
}
function toast(t) {
  $('toast').textContent = t;
  $('toast').classList.add('visible');
  clearTimeout(flashID);
  flashID = setTimeout(() => $('toast').classList.remove('visible'), 2100);
}
function updateBar() {
  const cnt = marked.size + myLines.length;
  $('saved').lastElementChild.textContent = cnt || '';

  $('recall').classList.toggle('on', hideNames);
  $('recall').setAttribute('aria-pressed', hideNames);
  $('clear').hidden = !floats.length;
  paintStatus();

  $('sound').innerHTML =
    '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 4V5L7 9z"/><path d="' +
    (soundOn ? 'M16 8q4 4 0 8m3-11q7 7 0 14' : 'm16 10 5 5m0-5-5 5') +
    '"/></svg>';
  depthBar();
  $('sound').title = soundOn ? '关闭声音　S' : '开启声音　S';
}
function mark(a) {
  if (marked.has(a.id)) {
    marked.delete(a.id);
    toast('已取消收藏');
  } else {
    marked.add(a.id);
    toast('已收藏');
    chime(a);
  }
  updateBar();
  scheduleSave();
}
function personal(a) {
  return myLines.filter((e) => e.includes(a.id)).map(([i, j]) => N[i === a.id ? j : i]);
}
function linkTo(a) {
  if (!connect) return;
  if (a !== connect) {
    const edge = linkID(a, connect);
    if (!myLines.some((e) => e[0] === edge[0] && e[1] === edge[1])) {
      myLines.push(edge);
      toast('已连线');
      chime(a, true);
      scheduleSave();
    } else toast('这条连线已经存在');
  }
  connect = null;
  updateBar();
}
function startLink(a) {
  if (connect) {
    linkTo(a);
    return;
  }
  connect = a;

  toast('连线中');
  updateBar();
}
function pop(x, y) {
  flash = paused ? null : { x, y, t: now };
}
function home() {
  if(!mounted())rememberVista();
  clearDepth();
  showingMap = null;
  inkMode = false;
  hideNames = false;
  arrows.clear();

  unpeek(false);
  closePanel();

  dest = { ...closestPoint(MW / 2, MH / 2), z: homeScale() };
  moveUntil = now + 195;
  connect = null;
  setHover(null);
  scheduleSave();
  updateBar();
}
function toggleMem() {
  clearDepth();

  hideNames = !hideNames;
  setHover(null);
  updateBar();
}
function setHover(a) {
  if (a === hover) return;
  hover = a;
  hold = now;
  hi.clear();
  if (a) {
    hi = new Set([...near(a), ...personal(a)]);
    const peer = !hideNames && coupletPeer(a);
    if (peer){const {begin,end}=a.p.units[a.unit];for(let i=begin;i<=end;i++)hi.add(a.p.k[i]);}
    if(!a.l&&!hideNames){
      hi.add(a.p.p);
      for(const n of a.p.k)hi.add(n)
    }
    if (a.l > 0) for (let b of a.k) if (b.l) for (let n of b.k) hi.add(n);
  }
}
// 地图坐标始终固定。镜头、指针附近的局部放大、淡出分别计算。
// Uniform world bins use the same lattice as the camera. A bucket is
// revisited only after the viewport crosses its expanded bounds.
const index8={nx:portrait?10:19,ny:portrait?19:10,tiles:[],stamp:0,view:[],bounds:null};
function bucket8(i,j){
 const {nx,ny,tiles}=index8;
 const id=(classOf(Math.floor(i/nx),Math.floor(j/ny))*ny+mod(j,ny))*nx+mod(i,nx);
 return tiles[id]??(tiles[id]={nodes:[],seen:-1});
}
function initIndex(){
 const {nx,ny}=index8;
 for(const a of N){
  bucket8(Math.floor(a.x*nx/MW),Math.floor(a.y*ny/MH)).nodes.push(a);
  a.fs=a.size;a.sh=a.size*1.13;a.detail=0;a.alpha=0;a.rot=0;a.active8=-1;
 }
}
let visibleStep=0;
function items8(){
 const {nx,ny,bounds,view}=index8;
 const dx=nx/MW,dy=ny/MH;
 const rx=W*.5/(cam.z*sx)+225,ry=H*.5/(cam.z*sy)+115;
 const l=Math.floor((cam.x-rx)*dx),r=Math.floor((cam.x+rx)*dx);
 const t=Math.floor((cam.y-ry)*dy),b=Math.floor((cam.y+ry)*dy);
 if(bounds&&l>=bounds.l&&r<=bounds.r&&t>=bounds.t&&b<=bounds.b&&r-l>=bounds.r-bounds.l-4&&b-t>=bounds.b-bounds.t-4)return view;
 const stamp=++index8.stamp;view.length=0;index8.bounds={l:l-1,r:r+1,t:t-1,b:b+1};
 for(let j=t-1;j<=b+1;j++)for(let i=l-1;i<=r+1;i++){
  const q=bucket8(i,j);
  if(q.seen===stamp)continue;
  q.seen=stamp;
  for(const a of q.nodes)view.push(a)
 }
 return view
}
function refreshEnd(a){
 if(a&&a.active8!==visibleStep){projectPosition(a.x,a.y,a);a.fs=a.size*sc*cam.z;a.sw=a.fs*a.n.length;a.sh=a.fs*1.13;a.hot=0}
}
let still8=0,cacheStamp='',lastInk='';
function advance8(){
 const idle=!closePending&&now-birth>710&&(!force||force>.998||force<.001)&&now>moveUntil+390&&cam.x===dest.x&&cam.y===dest.y&&cam.z===dest.z&&!gesture&&!drag&&!mode&&!drawing&&!connect&&!inkMode&&!hideNames&&!peek&&!drift.active&&!mounted()&&!deep.save&&deep.resting<.0001&&!myLines.length&&!floats.length&&(!hover||now-hold>540);
 if(!idle){still8=0;cacheStamp='';return false}
 const sig=[cam.x,cam.y,cam.z,mx,my,hover?.id,marked.size,W,H,DPR,drift.intensity,paused].join('/');
 if(sig!==cacheStamp){cacheStamp=sig;still8=0;lastInk='';return false}
 still8++;return still8>1;
}

function place() {
  setupLens();
  let k = cam.z,
    base = sc * k,
    sz = 1;
  const pulse = paused ? 0 : sin(clock * 0.62) * 0.003;
  const start = paused ? 1 : ease((now - birth) / 550);
  const can = !(
    mx < 0 ||
    inkMode ||
    drawing ||
    peek ||
    drag ||
    gesture ||
    mode ||
    moveUntil > now ||
    my < 35 ||
    my > H - 38
  );
  let s = blend(force, can ? 1 : 0, 23);
  force = s < 0.001 ? 0 : s;
  if (mx >= 0) {
    fx = blend(fx, mx, 34);
    fy = blend(fy, my, 34);
  }
  const rad = clamp(W * 0.115, 96, 220),
    lens = 0.285 * force,
    inv = 1 / (rad * rad);
  live.length = 0;
  artHit.length = 0;
  ground = 0.35 + 0.65 * start;
  const far = skyWeight(),
    guideDim = 1 - deep.resting * 0.94;
  const delay = hover ? ease((now - hold + 10) / 98) : 0;
  visibleStep++;
  for(let a of items8()){
    a.active8=visibleStep;
    projectPosition(a.x,a.y,a);
    const x = a.px,
      y = a.py;
    const margin = base * (a.l === 2 ? 198 : a.l === 1 ? 135 : 86);
    if (x < -margin || x > W + margin || y < -margin || y > H + margin) {
      a.fs = base * a.size;
      a.sw = a.fs * a.n.length;
      a.sh = a.fs * 1.13;
      a.hot = 0;
      continue;
    }
    let dx = x - fx,
      dy = y - fy,
      r = 1 - min(1, (dx * dx + dy * dy) * inv);
    let bend = lens * r * r;
    let active = a === hover,
      nearby = hi.has(a),
      h = active ? 1 : nearby ? 0.62 : 0;
    const related=nearby&&hover?.l===0&&a.l===0&&a.unit!==hover.unit;
    a.hot=blend(a.hot,h*(related?ease((now-hold-48-min(110,abs(a.row-hover.row)*8))/170):delay),30);
    const join = (1 - start) * (1 - a.l * 0.16);
    a.px = x + dx * bend + (x - W * 0.5) * join * 0.16;
    a.py = y + dy * bend + (y - vY) * join * 0.18 + join * 27;
    const unit=base*a.size;
    a.fs = unit * (1 + bend * 0.62 + 0.13 * a.hot) * (1 - join * 0.16) * sz;
    a.vector = a.fs * DPR > a.box[4] * 1.05;
    // Beyond reading size, let titles grow more slowly, never shrink
    // while zooming in. Keep every label on its original centre.
    const onset=a.l===2 ? 98 : max(78,78/(a.n.length*.54));
    a.detail=a.l && a.fs>onset ? 1-onset/a.fs : 0;
    a.vector = a.vector || a.detail > 0;
    a.rot = a.ang * (1 - a.hot) * max(0.2, 1 - 0.18 * (k - 1));
    const drawn = a.fs * (1 - a.detail * (a.l === 2 ? .49 : .42));
    a.sh = drawn * 1.13;
    a.sw = drawn * a.n.length;
    let mark = marked.has(a.id);
    const val = min(1, a.op + min(0.22, (k - 1) * 0.13) + 0.22 * r * force + 0.65 * a.hot + (mark ? 0.25 : 0));
    a.alpha = clamp(
      val * (1 - join * 0.9) * (hover && !nearby && !active && !mark ? 1-(hover.l===0?.46:.34)*delay : 1),
      0,
      1,
    );
    if (far && !active && !mark && !nearby) {
      if (a.l === 0) a.alpha *= 1 - far*(a.wave-(a.keyline?.115:0));
      if (a.l === 1) a.alpha *= 1 - (0.44 - 0.43 * a.lit) * far;
    }
    if (!active && !nearby) a.alpha *= guideDim;

    if (deep.box) bendSpace(a);
    if (query && mode === 'search') a.alpha *= a.n.includes(query) ? 1 : 0.15;
    if (hideNames && a !== hover && a.l < 2) a.alpha = 0;
    if (a.px + a.sw * 0.64 < -5 || a.px - a.sw * 0.64 > W + 5 || a.py + a.sh < 0 || a.py - a.sh > H) continue;
    live.push(a);
  }
  for(const [i,j] of myLines){refreshEnd(N[i]);refreshEnd(N[j])}
  if(hover)for(const q of hi)refreshEnd(q);if(connect)refreshEnd(connect);for(const f of floats)refreshEnd(f.a);
  for (let d of domains) {
    if (!d.iw) continue;
    const x = mapX(d.ix, d.iy),
      y = mapY(d.iy, d.ix);
    let dx = x - fx,
      dy = y - fy,
      bend = lens * pow(1 - min(1, (dx * dx + dy * dy) * inv), 2);
    const iw = base * d.iw * (1 + bend * 0.53 + pulse);
    artHit.push({
      x: x + dx * bend,
      y: y + dy * bend,
      s: iw,
      alpha:
        (1 - (d.region ? 0.52 : 0.025) * far) *
        (0.9 + 0.09 * d.hot) *
        start *
        (hover && !hi.has(d) && hover !== d ? 1 - delay * 0.31 : 1),
      a: d,
    });
    const h = artHit.at(-1);
    if (deep.box) bendSpace(h, true);
    h.alpha *= guideDim;
  }
}
// 逆旋转到字框坐标系，再处理单独绘制的图形。
function pick(x, y) {
  if (deep.box?.open > 0.64 && boxDistance(x, y) < 0.93) return null;
  let best = null,
    d0 = 1e9;
  for (let a of live) {
    if (a.alpha < 0.22 && !hideNames) continue;
    let dx = x - a.px,
      dy = y - a.py;
    if (abs(dx) > a.sw * 0.58 + 3 || abs(dy) > a.sh * 0.67 + abs(a.rot * dx) + 3) continue;
    const ax = abs(dx * cos(a.rot) + dy * sin(a.rot)),
      ay = abs(-dx * sin(a.rot) + dy * cos(a.rot));
    if (ax > a.sw * 0.52 + 1.6 || ay > a.sh * 0.5 + 2) continue;
    let d = ay + ax * 0.04;
    if (d < d0) {
      best = a;
      d0 = d;
    }
  }
  if (!best)
    for (let h of artHit) if (h.alpha > 0.16 && hypot((x - h.x) * 0.64, y - h.y) < h.s * 0.31) best = h.a;
  return best;
}
function wire(x, y, u, v, alpha = 0.55, curve = 1, heavy = 1, pulse = true) {
  let dx = u - x,
    dy = v - y,
    dd = hypot(dx, dy);
  if (dd < 3 || alpha < 0.005) return;
  const kink = curve * min(89, dd * 0.157),
    cx = (x + u) / 2 - (dy * kink) / dd,
    cy = (y + v) / 2 + (dx * kink) / dd;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(cx, cy, u, v);
  stroke(alpha, 0.88 * heavy);
  ctx.stroke();
  if (pulse && !paused) {
    let f = (clock * 0.29) % 1;
    let ax = mix(mix(x, cx, f), mix(cx, u, f), f),
      ay = mix(mix(y, cy, f), mix(cy, v, f), f);
    ctx.fillStyle = 'rgba(255,255,255,' + alpha * 0.98 + ')';
    disc(ax, ay, heavy * 1.52);
  }
}
function ring(x, y, r, alpha = 0.7) {
  stroke(alpha, 0.85);
  disc(x, y, r, false);
  ctx.beginPath();
  for (let i = 0; i < 4; i++)
    line(
      x + cos((i * PI) / 2) * (r + 2),
      y + sin((i * PI) / 2) * (r + 2),
      x + cos((i * PI) / 2) * (r + 5),
      y + sin((i * PI) / 2) * (r + 5),
    );
  ctx.stroke();
}
// Near text uses a bounded, lazily populated raster cache. The map atlas stays intact.
// Each label is typeset at a handful of fixed resolutions, never at a camera-dependent font size.
// Cache policy informed by https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas
const glyphMemo = new Map();
let glyphBudget = 0;
function getGlyph(key, text, sz, font, weight, color) {
  let tile = glyphMemo.get(key);
  if (tile) {
    tile.use = now;
    return tile;
  }
  const w = Math.ceil(sz * (text.length + 0.25)),
    h = Math.ceil(sz * 1.36);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const gc = canvas.getContext('2d', { willReadFrequently: true });
  gc.fillStyle = color;
  gc.font = weight + ' ' + sz + 'px ' + font;
  gc.textAlign = 'center';
  gc.textBaseline = 'middle';
  gc.fillText(text, w * 0.5, h * 0.5);
  tile = { canvas, w, h, sz, advance: key.startsWith('zoom|') ? gc.measureText(text).width : 0, use: now };
  glyphMemo.set(key, tile);
  glyphBudget += w * h;
  if (glyphBudget > 14e6) {
    let byAge = [...glyphMemo].sort((l, r) => l[1].use - r[1].use);
    for (let [k, v] of byAge) {
      if (glyphBudget < 11e6 || v.use === now) break;
      glyphBudget -= v.w * v.h;
      glyphMemo.delete(k);
    }
  }
  return tile;
}
function printGlyph(tile, size, y, alpha) {
  const w = (tile.w * size) / tile.sz,
    h = (tile.h * size) / tile.sz;
  ctx.globalAlpha = alpha;
  ctx.drawImage(tile.canvas, -w * 0.5, y - h * 0.5, w, h);
}
function drawClose(a, sz, y, opacity) {
  if (opacity < 0.001) return;
  if (a.tile) printGlyph(a.tile, sz, y, opacity);
}
// Keep high-resolution tiles alive for as long as this exact view is
// replayed. Clear only the previous visible subset before placing a new view.
const closeNodes = [];
let closePending = false;
function prepareClose() {
  for(const a of closeNodes) a.tile=null;
  closeNodes.length=0;
  closePending=false;
  const t0 = performance.now(),
    q = [];
  for (let a of live) {
    if (!a.vector || a.alpha < 0.001) continue;
    closeNodes.push(a);
    const base = a.l === 2 ? 192 : a.l === 1 ? 96 : 68;
    let f = base;
    const sz = a.fs * (1 - a.detail * (a.l === 2 ? 0.49 : 0.42));
    while (f < sz * DPR * 0.92 && f < 640) f *= 2;
    const tile = glyphMemo.get(a.id + '@' + f);
    if (tile) {
      a.tile = tile;
      tile.use = now;
      continue;
    }
    // Stay in the atlas path until the high-resolution tile is ready.
    let prior = null;
    for (let prev = base; prev < f; prev *= 2) prior = glyphMemo.get(a.id + '@' + prev) || prior;
    a.tile = prior;
    a.vector = !!prior;
    if (prior) prior.use = now;
    q.push({ a, f, rank: a.l * 10 + sz / 70 - Math.hypot(a.px - W / 2, a.py - vY) / W });
  }
  if (!q.length) return;
  q.sort((a, b) => b.rank - a.rank);
  for (let { a, f } of q) {
    if (performance.now() - t0 > 1.35) {closePending=true;break;}
    a.tile = getGlyph(a.id + '@' + f, a.n, f, SONG, a.l === 2 ? 600 : a.l === 1 ? 500 : 400, '#fff');
    a.vector = true;
  }
}

function groundLayer() {
  let fade = 1;
  ctx.save();
  ctx.globalAlpha = fade;
  for (let a of live)
    if (a.vector) {
      let f = a.fs,
        t = a.detail,
        size = f * (1 - t * (a.l === 2 ? 0.49 : 0.42));
      ctx.save();
      ctx.translate(a.px, a.py);
      ctx.rotate(a.rot);
      drawClose(a, size, 0, a.alpha);
      ctx.restore();
    }
  for (let h of artHit) {
    mapEtching(h);
    hoveredArt(h);
  }

  for (let [i, j] of myLines) {
    let a = N[i],
      b = N[j];
    if (abs(a.px - b.px) < 1.5 * MW * sx * cam.z && abs(a.py - b.py) < 1.5 * MH * sy * cam.z)
      wire(a.px, a.py, b.px, b.py, 0.65, 1, 1.12);
    ring(a.px, a.py - a.fs * 0.77, 2);
    ring(b.px, b.py - b.fs * 0.77, 2);
  }

  if(marked.size||hideNames||query)for (let a of live) {
    if (marked.has(a.id)) {
      let x = a.px + a.sw * 0.54,
        y = a.py - a.fs * 0.46;
      ctx.fillStyle = '#fafafa';
      disc(x, y, 2.5);
      stroke(0.47, 0.75);
      disc(x, y, 4.6, false);
    }
    if (hideNames && a !== hover && a.l < 2) {
      let q = min(a.sw * 0.4, 37);
      stroke(a.l ? 0.8 : 0.46, a.l ? 1.7 : 1);
      ctx.beginPath();
      line(a.px - q, a.py, a.px + q, a.py);
      ctx.stroke();
      if (a.l) disc(a.px, a.py, 4, false);
    }
    if (query && mode === 'search' && a.n.includes(query)) {
      stroke(1, 1.2);
      ctx.beginPath();
      line(a.px - a.sw * 0.54, a.py + a.fs * 0.68, a.px + a.sw * 0.54, a.py + a.fs * 0.68);
      ctx.stroke();
    }
  }
  ctx.restore();
}
function drawHover() {
  let a = hover;
  if (
    !a ||
    drag ||
    mode ||
    gesture ||
    moveUntil > now ||
    peek ||
    inkMode ||
    (deep.box && boxDistance(mx, my) < 0.96)
  )
    return;
  const elapsed=now-hold;
  if(a.l===0&&!hideNames) {
    if(elapsed>80){
      const amount=paused?1:ease((elapsed-80)/135);
      const caption=a.p.p.n+'　·　'+a.p.n;
      const quote=a.q;
      const small=min(14.5,(W-42)/caption.length);
      const scale=min(22,max(18,W/122),(W-46)/max(1,quote.length),490/quote.length);
      const width=max(caption.length*small,quote.length*scale)+34;
      const x=clamp(a.px,width*.5+6,W-width*.5-6);
      const sign=a.py-a.sh*.55>151?-1:1;
      const y=clamp(a.py+sign*(a.sh*.54+55+(1-amount)*6),91,H-94);
      ctx.save();ctx.globalAlpha*=amount;
      darkSpot(x,y,width*.93,77,.996);
      darkSpot(x,y,width*.77,59,.96);
      txt(caption,x,y-15,small,.79,SONG,500);
      txt(quote,x,y+13,scale,1,SONG,500);
      ctx.restore();
    }
    echoLine(a,elapsed);return
  }
  const dt = now - hold,
    w = max(122, min(290, max(lineage(a).length * 11 + 24, a.n.length * 19 + 52))),
    h = 61;
  const x = clamp(a.px, w / 2 + 5, W - w / 2 - 5),
    y = a.py - a.sh * 0.52 > h + 52 ? a.py - a.sh * 0.52 - h - 13 : a.py + a.sh * 0.52 + 13;
  if (dt > 86 && a.fs < 22) {
    ctx.save();
    ctx.globalAlpha = ease((dt - 78) / 84);
    ctx.fillStyle = '#0b0b0cfa';
    ctx.fillRect(x - w / 2, y, w, h);
    stroke(0.4, 0.8);
    ctx.strokeRect(x - w / 2, y, w, h);
    txt(a.n, x, y + 20, 19, 1);
    txt(lineage(a), x, y + 45, 11, 0.72, UI);
    ctx.restore();
  }
  echoLine(a, dt);
}
function pinSize() {
  return { w: min(282, W - 34), h: 130 };
}
function boundPin(p) {
  const { w, h } = pinSize();
  p.x = clamp(p.x, w / 2 + 7, W - w / 2 - 7);
  p.y = clamp(p.y, h / 2 + 55, H - h / 2 - 49);
  return p;
}
function pin(a, x, y, boot = false) {
  let p = floats.find((r) => r.a === a);
  if (!p) {
    if (floats.length >= 6) {
      toast('对照已满');
      return;
    }
    if (x == null) {
      const wid = pinSize().w;
      for (let idx = 0; idx < 6; idx++) {
        x = idx % 2 ? W - wid * 0.56 - 16 : wid * 0.56 + 16;
        y = Math.max(123, H * 0.205) + Math.floor(idx / 2) * 146;
        if (W < 730) {
          x = W / 2;
          y = 128 + idx * 136;
        }
        if (!floats.some((r) => Math.abs(r.x - x) < wid && Math.abs(r.y - y) < 132)) break;
      }
    }
    p = { a, x, y, ox: a.px, oy: a.py, t: boot ? -9999 : now };
    floats.push(p);
  } else if (x != null) {
    p.x = x;
    p.y = y;
  } else if (!boot) {
    toast('已在对照中');
  }
  boundPin(p);
  if (!boot) {
    chime(a, true);
    scheduleSave();
    updateBar();
  }
  return p;
}
function dismiss(p) {
  floats = floats.filter((q) => q !== p);
  if (connect === p.a) connect = null;
  scheduleSave();
  updateBar();
}
function hotspot(x, y, w, h, kind, a, p, cb) {
  hits.push({ x, y, w, h, kind, a, p, cb });
}
function hitAt(x, y) {
  for (let i = hits.length - 1; i >= 0; i--) {
    let a = hits[i];
    if (abs(x - a.x) < a.w / 2 && abs(y - a.y) < a.h / 2) return a;
  }
  return null;
}
function paragraph(s, x, y, w, size, lh, col, limit = 3, align = 'left') {
  ctx.save();
  ctx.font = '400 ' + size + 'px ' + UI;
  let line = '',
    lines = [];
  for (let ch of s) {
    if (ctx.measureText(line + ch).width > w && !'，。？、：'.includes(ch)) {
      lines.push(line);
      line = ch;
    } else line += ch;
  }
  if (line) lines.push(line);
  for (let i = 0; i < min(lines.length, limit); i++) txt(lines[i], x, y + i * lh, size, col, UI, 400, align);
  ctx.restore();
  return lines.length;
}
function star(x, y, on) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    let u = (i * PI) / 5 - PI / 2,
      r = i % 2 ? 3.65 : 8.1;
    ctx.lineTo(x + cos(u) * r, y + sin(u) * r);
  }
  ctx.closePath();
  stroke(0.9, 1);
  if (on) {
    ctx.fillStyle = '#fff';
    ctx.fill();
  } else ctx.stroke();
}
function drawPin(p, loose = false) {
  let { w, h } = pinSize(),
    a = p.a,
    t = loose || paused ? 1 : ease((now - p.t) / 390);
  let x = mix(p.ox, p.x, t),
    y = mix(p.oy, p.y, t) - sin(t * PI) * 43;
  ctx.save();
  wire(a.px, a.py, x, y, 0.75, 1.23);
  ring(a.px, a.py, min(21, a.fs * 0.68 + 3), 0.7);
  ctx.translate(x, y);
  ctx.scale(0.48 + 0.52 * t, 0.48 + 0.52 * t);
  ctx.globalAlpha = 0.25 + 0.75 * t;
  ctx.fillStyle = '#101012f9';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 10;
  ctx.shadowColor = '#000c';
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  stroke(0.39, 0.8);
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  stroke(0.93, 1.6);
  ctx.beginPath();
  line(-w / 2, -h / 2, -w / 2 + 32, -h / 2);
  ctx.stroke();
  txt(lineage(a), -w / 2 + 17, -43, 11, 0.75, UI, 400, 'left');
  txt(a.n, -w / 2 + 16, -10, min(24, (w - 35) / a.n.length), 1, SONG, 600, 'left');
  paragraph(cue(a), -w / 2 + 17, 22, w - 36, 12.6, 19, 0.82, 2);
  const end = w / 2 - 18;
  stroke(0.86, 1.2);
  ctx.beginPath();
  line(end - 4, -47, end + 4, -39);
  line(end + 4, -47, end - 4, -39);
  ctx.stroke();
  star(end - 58, -43, marked.has(a.id));
  stroke(0.91, 0.98);
  disc(end - 33, -40, 2.7, false);
  disc(end - 24, -46, 2.7, false);
  ctx.beginPath();
  line(end - 30, -42, end - 27, -44);
  ctx.stroke();
  ctx.restore();
  if (!loose) {
    hotspot(x, y, w, h, 'pin', a, p, () => enterNode(a));
    hotspot(x + end, y - 43, 26, 28, 'button', a, p, () => dismiss(p));
    hotspot(x + end - 58, y - 43, 26, 28, 'button', a, p, () => mark(a));
    hotspot(x + end - 29, y - 43, 26, 28, 'button', a, p, () => startLink(a));
  }
}
function pinsLayer() {
  for (let [i, j] of myLines) {
    const p = floats.find((v) => v.a.id === i),
      q = floats.find((v) => v.a.id === j);
    if (p || q)
      wire(p ? p.x : N[i].px, p ? p.y : N[i].py, q ? q.x : N[j].px, q ? q.y : N[j].py, 0.95, 1.2, 1.25);
  }
  for (let p of floats) drawPin(p);
  if (connect) {
    let q = floats.find((v) => v.a === connect);
    wire(q ? q.x : connect.px, q ? q.y : connect.py, mx, my, 0.94, 0.54, 1.4);
  }
  if (drag && drag.mode === 'pluck' && drag.moved) drawPin({ a: drag.a, x: mx, y: my, ox: mx, oy: my }, true);
}

function darkSpot(x, y, w, h, str = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w, h);
  let g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, 'rgba(5,5,6,' + str + ')');
  g.addColorStop(0.52, 'rgba(5,5,6,' + str * 0.96 + ')');
  g.addColorStop(1, 'rgba(5,5,6,0)');
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}
function rectLine(x1, y1, x2, y2, opacity = 0.42, width = 0.8) {
  stroke(opacity, width);
  ctx.beginPath();
  line(x1, y1, x2, y2);
  ctx.stroke();
}
