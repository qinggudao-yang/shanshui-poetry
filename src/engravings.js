const miniatures = new Map();
let miniFrame = -1,
  refills = 0;
function mapEtching(h) {
  const { x, y, s, alpha, a } = h;
  if (alpha < 0.003 || x + s < 0 || x - s > W || y + s < 0 || y - s > H) return;
  if(s*DPR>213||hover===a) {
    metric(a.art, x, y, s, alpha, clock);
    return;
  }
  if (miniFrame !== now) {
    miniFrame = now;
    refills = 0;
  }
  let cache = miniatures.get(a.art);
  if (!cache) {
    const stamp = document.createElement('canvas');
    stamp.width = 218;
    stamp.height = 146;
    cache = { stamp, context: stamp.getContext('2d'), time: -1 };
    miniatures.set(a.art, cache);
  }
  if (cache.time < 0 || (refills < 2 && clock - cache.time > 0.053)) {
    const screen = ctx;
    try {
      ctx = cache.context;
      ctx.clearRect(0, 0, 218, 146);
      ctx.save();
      ctx.translate(109, 73);
      ctx.scale(1.2, 1.2);
      ctx.lineCap = 'round';
      ctx.fillStyle = SS;
      stroke();
      stamps[a.art](clock);
      ctx.restore();
    } finally {
      ctx = screen;
    }
    cache.time = clock;
    refills++;
  }
  const width = (s * 218) / 192,
    height = (s * 146) / 192;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(cache.stamp, x - width / 2, y - height / 2, width, height);
  ctx.restore();
}

const SS = '#ecebe6';
function line(x, y, u, v) {
  ctx.moveTo(x, y);
  ctx.lineTo(u, v);
}
function disc(x, y, r, fill = true) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  if (fill) ctx.fill();
  else ctx.stroke();
}
function ova(x, y, rx, ry, angle = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, TAU);
  ctx.stroke();
}
function trace(n, fn) {
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const p = fn(i / n);
    ctx.lineTo(p[0], p[1]);
  }
  ctx.stroke();
}
// Chrome rasterizes each transformed font size separately. On the way in
// and out, reuse a bounded number of resolutions chosen at the destination.
// Settled text keeps native hinting and exact layout.
let transitFont = 0;
function movingType(s, x, y, size, alpha, font, weight, align, colour) {
  const goal = transitFont * size;
  const px =
    goal < 27
      ? 32
      : goal < 43
        ? 48
        : goal < 65
          ? 72
          : goal < 100
            ? 112
            : goal < 144
              ? 160
              : goal < 215
                ? 232
                : goal < 360
                  ? 384
                  : 560;
  const str = String(s);
  if (!str || str.length * px > 6000) return false;
  const glyph = getGlyph(
    'zoom|' + px + '|' + font + '|' + weight + '|' + colour + '|' + str,
    str,
    px,
    font,
    weight,
    colour,
  );
  const advance = (glyph.advance * size) / px;
  ctx.save();
  ctx.translate(x + (align === 'left' ? advance * 0.5 : align === 'right' ? -advance * 0.5 : 0), y);
  printGlyph(glyph, size, 0, ctx.globalAlpha * clamp(alpha, 0, 1));
  ctx.restore();
  return true;
}
function txt(s, x, y, size, alpha = 1, font = SONG, weight = 500, align = 'center', colour = SS) {
  if (transitFont && movingType(s, x, y, size, alpha, font, weight, align, colour)) return;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha, 0, 1);
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.font = weight + ' ' + size + 'px ' + font;
  ctx.fillText(s, x, y);
  ctx.restore();
}
function stroke(a = 1, w = 0.8) {
  ctx.strokeStyle = 'rgba(236,236,235,' + a + ')';
  ctx.lineWidth = w;
}
function metric(idx, x, y, size, opacity, t) {
  if (opacity < 0.003 || x + size < 0 || x - size > W || y + size < 0 || y - size > H) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 160, size / 160);
  ctx.globalAlpha = opacity;
  ctx.lineCap = 'round';
  ctx.fillStyle = SS;
  stroke();
  stamps[idx](t);
  ctx.restore();
}
const stamps = {};
function landscape(seed, t) {
  const rd = rng(seed * 2935 + 152),
    side = seed % 2 ? 1 : -1;
  ctx.save();
  ctx.scale(side, 1);
  const sun = 26 + rd() * 19;
  stroke(0.72, 0.72);
  disc(sun, -13, 14, false);
  for (let i = 0; i < 6; i++) {
    stroke(0.1 + i * 0.032, 0.5);
    ova(sun, -13, 17 + 2 * i, 17 + 2 * i);
  }
  for (let j = 0; j < 3; j++) {
    const ph = rd() * TAU;
    const h = (x) =>
      10 +
      6 * j -
      (24 - 4 * j) * Math.pow(abs(sin(x * 0.029 + ph)), 3) -
      5 * cos(x * 0.13 + ph) -
      2.1 * cos(x * 0.31) -
      rd() * 2.4;
    stroke(0.42 + j * 0.22, 0.85);
    trace(120, (u) => {
      let x = u * 148 - 74;
      return [x, h(x)];
    });
    ctx.beginPath();
    for (let x = -73; x < 73; x += 2.2) {
      let y = h(x);
      line(x, y, x - 3 - rd() * 4, y + rd() * 10);
    }
    stroke(0.32 + j * 0.04, 0.53);
    ctx.stroke();
  }
  for (let i = 0; i < 8; i++) {
    stroke(0.56 - i * 0.05, 0.6);
    trace(66, (u) => [u * (140 - i * 9) - (70 - i * 4.5), 19 + i * 1.98 + sin(u * 23 + t + i) * 0.7]);
  }
  if (seed % 3 === 0) {
    const x = sin(t * 0.18) * 13 - 23;
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.moveTo(x, 22);
    ctx.lineTo(x + 1, -13);
    ctx.quadraticCurveTo(x + 2, 1, x + 20, 17);
    ctx.closePath();
    ctx.fill();
    stroke(0.93, 1);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 10, 20);
    ctx.quadraticCurveTo(x, 31, x + 26, 19);
    stroke(1, 1.8);
    ctx.stroke();
  } else {
    for (let i = 0; i < 3; i++) {
      let x = -55 + i * 13,
        y = -21 + sin(t * 0.6 + i) * 3 + rd() * 5;
      stroke(0.88, 1.1);
      ctx.beginPath();
      ctx.moveTo(x - 5, y - 2);
      ctx.quadraticCurveTo(x, y, x, y + 2);
      ctx.quadraticCurveTo(x + 3, y - 2, x + 6, y - 1);
      ctx.stroke();
    }
  }
  ctx.restore();
}
function branchInk(seed, t) {
  const rd = rng(315 + seed);
  function branch(x, y, angle, l, k) {
    const a = angle + (rd() - 0.5) * 0.58 + 0.029 * sin(t * 0.61 + k);
    const u = x + cos(a) * l,
      v = y + sin(a) * l;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo((x + u) / 2 - 4, (y + v) / 2 + 3, u, v);
    stroke(0.96, Math.max(0.53, k * 0.53));
    ctx.stroke();
    if (k > 1) {
      branch(u, v, a - 0.12, l * 0.78, k - 1);
      branch(u, v, a + 0.74 * (rd() < 0.5 ? 1 : -1), l * 0.65, k - 1);
    }
    if (k <= 2)
      for (let i = 0; i < 5; i++) {
        const aa = (TAU * i) / 5;
        stroke(0.84, 0.6);
        ova(u + cos(aa) * 2.8, v + sin(aa) * 2.8, 1.9, 1.32, aa);
      }
  }
  ctx.save();
  ctx.scale(1, 0.53);
  branch(-62, 36, -0.43, 43, 5);
  branch(-33, 22, -0.08, 37, 4);
  ctx.restore();
}
function paperInk(seed, t) {
  const rd = rng(seed * 771);
  ctx.save();
  ctx.rotate(-0.085);
  for (let j = 0; j < 3; j++) {
    ctx.beginPath();
    const x = -51 + j * 37;
    ctx.rect(x, -25 + 2 * j, 38, 49);
    stroke(0.81, 0.9);
    ctx.stroke();
    for (let k = 0; k < 6; k++)
      for (let l = 0; l < 9; l++) {
        const xx = x + 4 + k * 5,
          yy = -21 + j * 2 + l * 4.4;
        if (l > rd() * 8 + 5) continue;
        ctx.fillStyle = 'rgba(239,239,239,' + (0.29 + rd() * 0.53) + ')';
        ctx.fillRect(xx, yy, 2.7, 2.6);
      }
  }
  for (let i of [-1, 1]) {
    let x = i * 57 + 6;
    stroke(0.9, 1);
    ctx.strokeRect(x - 3, -30, 6, 64);
    ova(x, -30, 3, 1.4);
    ova(x, 34, 3, 1.4);
  }
  ctx.restore();
}
for (let j = 0; j < 12; j++)
  stamps['verse' + j] = (t) => {
    if (j % 4 === 1) branchInk(j, t);
    else if (j % 4 === 2) paperInk(j, t);
    else landscape(j, t);
  };
// More landmarks in the poetry regions. All strokes share the same drawing scale.
function fanEtch(t) {
  ctx.save();
  ctx.translate(0, 29);
  const sweep = 1.135 + 0.14 * sin(t * 0.48),
    n = 20,
    at = (a, r) => [r * sin(a), -r * cos(a)];
  for (let i = 0; i <= n; i++) {
    let a = mix(-sweep, sweep, i / n);
    rectLine(...at(a, 2), ...at(a, i % 2 ? 68 : 72), i % 2 ? 0.57 : 0.92, 1.2);
  }
  for (let r of [13, 30, 32, 61, 65, 71])
    pathN(73, (u) => at((2 * u - 1) * sweep, r), r === 71 ? 0.98 : 0.62, 1);
  for (let r = 0; r < 5; r++)
    pathN(73, (u) => at((2 * u - 1) * sweep, 40 + 3 * r + 5 * sin(15 * u + t * 0.57)), 0.7, 0.86);
  printDot(0, 0, 2.7);
  ctx.restore();
}
function willowEtch(t) {
  for (let j = 0; j < 5; j++) {
    const s = j % 2 ? 1 : -1;
    pathN(40, (u) => [-62 + 123 * u, -23 + j * 11 + 6 * sin(u * 6 + t * 0.68 + j * 0.78)], 0.25, 0.7);
    const x = -42 + j * 22,
      y = ((j % 3) - 1) * 18,
      a = 0.42 * sin(t * 2 + j * 0.78);
    ctx.save();
    ctx.translate(x + 6 * sin(t * 0.66 + j), y);
    ctx.rotate(s * (0.21 + a));
    ctx.scale(1, 0.6 + 0.4 * cos(t * 0.88 + j) ** 2);
    for (let k = -3; k <= 3; k++) pathN(28, (u) => [38 * u - 19, -9 * u + sin(u * PI) * k * 2.6], 0.88, 0.96);
    ctx.restore();
  }
}
function towerEtch(t) {
  stroke(0.62, 1);
  ova(-19, -8, 31, 31);
  for (let k = 0; k < 3; k++) {
    let w = 38 - k * 8,
      y = 18 - 19 * k;
    stroke(0.9, 1.17);
    ctx.strokeRect(-w * 0.52, y, w * 1.04, 14);
    for (let c = -2; c <= 2; c++) rectLine(c * w * 0.18, y, c * w * 0.18, y + 12, 0.88, 1.2);
    for (let i = 0; i < 4; i++)
      pathN(28, (u) => [(u * 2 - 1) * w, y - i * 1.8 - 5 * cos(2 * u * TAU)], 0.81, 1.1);
  }
  rectLine(0, -42, 0, -22, 1, 1.6);
  for (let i = 0; i < 6; i++)
    pathN(60, (u) => [u * 141 - 70, 28 + i * 2.3 + 3.3 * sin(u * 9 - t * 0.8 + i * 0.41)], 0.67, 1);
}
function sailEtch(t) {
  const x = -17 + 14 * sin(0.32 * t);
  for (let i = 0; i < 8; i++)
    pathN(82, (u) => [145 * u - 72, 16 + i * 2.54 + 3 * sin(10 * u - t + i * 0.47)], 0.65, 0.95);
  ctx.save();
  ctx.translate(x, 15 + 1.5 * sin(t * 0.9));
  ctx.rotate(0.032 * sin(t));
  rectLine(-35, 0, 35, 0, 1, 2);
  rectLine(-24, 6, 19, 6, 1, 1.5);
  rectLine(-24, 6, -35, 0, 1, 1.3);
  rectLine(19, 6, 35, 0, 1, 1.3);
  rectLine(0, -55, 0, 0, 1, 1.3);
  for (let i = 0; i < 13; i++) {
    rectLine(3, -47 + i * 3.4, 3 + i * 2.15 + 4 * sin(0.28 * i), -43 + i * 3, 0.92, 1.25);
    rectLine(-2, -30 + i * 2.29, -2 - i * 1.48, -28 + i * 2, 0.76, 1);
  }
  ctx.restore();
  for (let j = 0; j < 3; j++) {
    const x = 31 + 13 * j + 6 * sin(t * 0.41),
      y = -24 + j * 7;
    pathN(
      24,
      (u) => [x + 19 * u, y + sin(u * PI * 2 + t * 0.48) * 1.4 - abs(sin(TAU * u)) * 4.2 * cos(2 * t + j)],
      0.93,
      1.07,
    );
  }
}
function moonEtch(t) {
  for (let i = 0; i < 7; i++) {
    stroke(0.32 + 0.09 * i, 0.88);
    ova(0, 0, 36 - i, 36 - i);
  }
  for (let i = 0; i < 5; i++)
    pathN(105, (u) => [u * 143 - 71, 18 + i * 2 + 5 * sin(u * 11 + 0.44 * i - t * 0.4)], 0.79, 1.05);
  for (let j = 0; j < 4; j++) {
    let x = -50 + j * 28 + 17 * cos(t * 0.4 + j * 0.31),
      y = -21 + 23 * sin(0.34 * t + j * 0.7);
    for (let i of [-1, 1])
      pathN(17, (u) => [x + i * 14 * u, y - 5.6 * sin(PI * u) - u * 4 * cos(t * 2.33 + j * 0.7)], 1, 1.38);
  }
}
for (let [j, draw] of [
  [2, fanEtch],
  [4, moonEtch],
  [5, willowEtch],
  [7, towerEtch],
  [8, sailEtch],
  [10, fanEtch],
  [11, moonEtch],
])
  stamps['verse' + j] = draw;

// Edge scrolling uses screen distance. World coordinates are only applied once per frame.
const drift = {
  enabled: true,
  speed: 1,
  intensity: 1,
  ox: 0,
  oy: 0,
  vx: 0,
  vy: 0,
  x: 0,
  y: 0,
  start: 0,
  blocked: 0,
  active: false,
  inside: false,
  shift: false,
};
function stopDrift(rearm = true) {
  if (drift.active) {
    moveUntil = now + 35;
    scheduleSave();
  }
  drift.ox = drift.oy = drift.vx = drift.vy = 0;
  drift.start = 0;
  drift.active = false;
  if (rearm) drift.inside = false;
}
function edgeMove(e) {
  if (e.pointerType !== 'mouse' || e.buttons || e.target !== front || e.altKey || e.ctrlKey || e.metaKey) {
    stopDrift();
    return;
  }
  drift.inside = true;
  drift.x = e.clientX;
  drift.y = e.clientY;
  drift.shift = e.shiftKey;
}
function edgeTick() {
  const d = drift;
  if (now < d.blocked || d.shift) {
    stopDrift(false);
    return;
  }
  if (
    !d.inside ||
    !d.enabled ||
    deep.clean ||
    drag ||
    gesture ||
    touches.size ||
    mode ||
    peek ||
    drawing ||
    inkMode ||
    connect ||
    arrows.size ||
    document.hidden ||
    hitAt(d.x, d.y)
  ) {
    stopDrift();
    return;
  }
  const bx = clamp(W * 0.034, 24, 70),
    by = clamp(H * 0.042, 20, 60);
  const axis = (p, range, width) => {
    const margin = min(p, range - p);
    if (margin >= width) return 0;
    return (p < range / 2 ? -1 : 1) * (0.108 + 0.892 * ease(1 - max(0, margin - 1) / (width - 1)));
  };
  const x = axis(d.x, W, bx),
    y = axis(d.y, H, by);
  if (!x && !y) {
    if (d.active && d.inside) {
      stopDrift(false);
      setHover(pick(mx, my));
    } else stopDrift(false);
    return;
  }
  const invert = d.ox * x < 0 || d.oy * y < 0;
  if (!d.start || invert) d.start = now;
  d.ox = x;
  d.oy = y;
  // Only the shallow part of the edge band has a short guard against accidental entry.
  const pressure = max(abs(x), abs(y)),
    age = now - d.start;
  if (!d.active && pressure < 0.27 && age < 30) return;
  const fresh = !d.active || invert;
  if (!d.active) {
    d.active = true;
    setHover(null);
    front.style.cursor = 'default';
  }
  const ramp = paused ? 1 : 0.49 + 0.51 * ease(age / 112);
  const px = (clamp(sqrt(W * H) * 0.76, 270, 1860) * d.speed * ramp) / max(1, hypot(x, y));
  const smooth = paused || fresh ? 1 : 1 - exp(-delta * 51);
  d.vx = x ? mix(d.vx, x * px, smooth) : 0;
  d.vy = y ? mix(d.vy, y * px, smooth) : 0;
  // Move camera and target together. No momentum is left after the pointer retreats.
  const dx = (delta * d.vx) / sx / cam.z,
    dy = (delta * d.vy) / sy / cam.z;
  cam.x += dx;
  dest.x += dx;
  cam.y += dy;
  dest.y += dy;
  moveUntil = now + 65;
}
function edgeMark() {
  const d = drift;
  if (!d.active) return;
  const a = Math.atan2(d.oy, d.ox),
    x = clamp(d.x, 19, W - 19),
    y = clamp(d.y, 19, H - 19);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.lineCap = 'round';
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 39);
  g.addColorStop(0, '#040404de');
  g.addColorStop(1, '#04040400');
  ctx.fillStyle = g;
  disc(0, 0, 39);
  for (let i = 0; i < 3; i++) {
    let f = mod(clock * 0.7 + i / 3, 1),
      u = 9 - 23 * (1 - f);
    stroke(0.2 + 0.8 * sin(PI * f), 1.45);
    ctx.beginPath();
    ctx.moveTo(u - 6, -8);
    ctx.lineTo(u, 0);
    ctx.lineTo(u - 6, 8);
    ctx.stroke();
  }
  ctx.restore();
}
function edgeConfig() {
  const btn = $('autoPan');
  btn.setAttribute('aria-pressed', drift.enabled);
  btn.classList.toggle('on', drift.enabled);
  btn.title = drift.enabled ? '关闭贴边移动' : '开启贴边移动';
}
function switchEdge() {
  stopDrift();
  drift.enabled = !drift.enabled;
  edgeConfig();
  updateBar();
  scheduleSave();
}
function installCurrent() {
  window.addEventListener('pointermove', edgeMove, { capture: true, passive: true });
  front.addEventListener('pointerleave', () => stopDrift());
  window.addEventListener('blur', () => stopDrift());
  window.addEventListener('resize', () => stopDrift());
  document.addEventListener('visibilitychange', () => stopDrift());
  window.addEventListener('pointerdown', () => stopDrift(), true);
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Shift') {
        drift.shift = true;
        stopDrift(false);
      } else stopDrift();
    },
    true,
  );
  window.addEventListener(
    'wheel',
    () => {
      stopDrift();
      drift.blocked = performance.now() + 62;
    },
    { passive: true, capture: true },
  );
  window.addEventListener(
    'keyup',
    (e) => {
      if (e.key === 'Shift') drift.shift = false;
    },
    true,
  );
  $('autoPan').onclick = switchEdge;
  edgeConfig();
}
function currentOptions() {
  const div = document.createElement('div');
  div.className = 'preferences';
  div.innerHTML =
    '<label>贴边速度 <input type="range" id="travelSpeed" min=".35" max="1.8" step=".05"><output></output></label><label>流线浓度 <input type="range" id="silk" min="0" max="1.8" step=".1"><output></output></label>';
  $('box').append(div);
  for (let [key, id] of [
    ['speed', 'travelSpeed'],
    ['intensity', 'silk'],
  ]) {
    const b = $(id);
    b.value = drift[key];
    const reflect = () => (b.nextElementSibling.textContent = Math.round(drift[key] * 100) + '%');
    b.oninput = () => {
      drift[key] = Number(b.value);
      reflect();
      scheduleSave();
    };
    reflect();
  }
}
// Preserve the space reserved for the two main rivers in the central map.
// In the other regions the banks rise, turn and widen independently.
const silkField = { wakes: [] };
function addWake(e) {
  const a = silkField.wakes;
  if (
    paused ||
    e.pointerType !== 'mouse' ||
    !drift.intensity ||
    mode ||
    drawing ||
    inkMode ||
    peek ||
    drag ||
    drift.active ||
    moveUntil > now
  ) {
    a.length = 0;
    return;
  }
  const p = a[a.length - 1],
    x = e.clientX,
    y = e.clientY;
  if (p) {
    const d = hypot(x - p.x, y - p.y);
    if (d < 2.4) return;
    if (d > min(295, W * 0.27) || now - p.t > 97) a.length = 0;
  }
  if (a.length > 85) a.shift();
  a.push({ x, y, t: now });
}
function drawWake() {
  const a = silkField.wakes;
  if (mode || moveUntil > now || drag || inkMode || paused || peek || drift.active) {
    a.length = 0;
    return;
  }
  while (a.length && now - a[0].t > 432) a.shift();
  if (a.length < 2) return;
  const n = a.length;
  // One curved wake for the gesture, instead of a flash at each pointer event.
  for (let j = -1; j <= 1; j++) {
    const side = j === 1 ? 1 : j === -1 ? -1.48 : 0;
    for (let i = 0; i < n; i++) {
      const p = a[i],
        prev = a[max(i - 1, 0)],
        next = a[min(i + 1, n - 1)];
      const dx = next.x - prev.x,
        dy = next.y - prev.y;
      const len = hypot(dx, dy);
      const age = clamp((now - p.t) / 432, 0, 1);
      const wind = (side * (3 + 24 * age) + sin(age * 6.18 + clock * 1.6 + j) * 6 * age) / max(1, len);
      const opacity = (1 - age) ** 2 * (j ? 0.38 : 0.71) * min(1, 0.4 + len / 27) * min(1, 0.15 + i * 0.19);
      draft(
        (prev.x + 2 * p.x + next.x) * 0.25 - wind * dy,
        (prev.y + 2 * p.y + next.y) * 0.25 + wind * dx,
        j ? 0.85 : 1.17,
        opacity,
      );
    }
    commitStroke();
  }
}
function hoveredArt(h) {
  if (
    !hover ||
    hover.d !== h.a.d ||
    paused ||
    !drift.intensity ||
    h.s < 41 ||
    h.x < -h.s ||
    h.x > W + h.s ||
    h.y < -h.s ||
    h.y > H + h.s
  )
    return;
  const k = ease((now - hold - 46) / 229) * (1 - ease((h.s - 285) / 240));
  if (k <= 0) return;
  ctx.save();
  ctx.translate(h.x, h.y);
  ctx.scale(h.s / 160, h.s / 160);
  const alpha = k * 0.45 * h.alpha;
  for (let j = 0; j < 3; j++) {
    const angle = clock * (0.58 + j * 0.11) + (j * TAU) / 3;
    stroke(alpha, min(0.97, 181 / h.s));
    ctx.beginPath();
    ctx.ellipse(0, 0, 86 + j * 3, 44 + j * 3, -0.08, angle, angle + PI * 0.39);
    ctx.stroke();
    ctx.save();
    ctx.rotate(-0.08);
    printDot((86 + j * 3) * cos(angle + PI * 0.39), (44 + j * 3) * sin(angle + PI * 0.39), 1.5, alpha * 2);
    ctx.restore();
  }
  ctx.restore();
}

// Screen-space ink. World coordinates are projected before strokes gain width.
// The same paths feed a WebGL strip batch and a plain Canvas fallback.
