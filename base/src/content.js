// 纸墨、落点与阅读页。所有文字都用系统字体，不加载任何字形图集。

const SONG = '"Songti SC","Noto Serif CJK SC","Noto Serif SC","STSong","SimSun",serif';

// 纸墨与季候的对应写在 themes.js：春=云笺、夏=天青、秋=敦煌、冬=飞雪。

/** 屏幕上的落点，随相机更新。 */
const marks = [];

function project(x, y, camera, scale, view) {
  return {
    x: view.W * 0.5 + (x - camera.x) * scale,
    y: view.H * 0.5 + (y - camera.y) * scale,
  };
}

function titleStep(size) {
  return size * 1.34;
}

function titleSize(title, compact) {
  if (compact) return title.length <= 8 ? 16 : 14;
  if (title.length <= 8) return 20;
  if (title.length <= 12) return 18;
  return 16;
}

/** 竖排标题：一个字一个字往下叠。 */
function drawMarkers(ctx, { camera, scale, view, theme, activeId, hoverId }) {
  marks.length = 0;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const ink = `rgba(${theme.css.ink.slice(1).match(/../g).map((h) => parseInt(h, 16)).join(',')},`;
  const compact = view.W < 620;
  for (const [index, item] of CONTENT.items.entries()) {
    const p = project(item.x, item.y, camera, scale, view);
    const size = titleSize(item.title, compact);
    const step = titleStep(size);
    const chars = Array.from(item.title);
    const height = chars.length * step;
    if (p.x < -80 || p.x > view.W + 80 || p.y < -height - 40 || p.y > view.H + 60) continue;
    const active = activeId === index;
    const hover = hoverId === index;
    marks.push({ index, x: p.x, y: p.y, top: p.y + 16, height, width: size + 8 });

    const hot = active ? 1 : hover ? 0.72 : 0;
    // 落点。
    ctx.beginPath();
    ctx.fillStyle = ink + (0.52 + 0.4 * hot) + ')';
    ctx.arc(p.x, p.y, active ? 3.9 : hover ? 3.2 : 2.4, 0, Math.PI * 2);
    ctx.fill();
    // 选中时的细圈。
    if (hot > 0) {
      ctx.beginPath();
      ctx.strokeStyle = ink + 0.55 * hot + ')';
      ctx.lineWidth = 1;
      ctx.arc(p.x, p.y, 9 + 4 * hot, 0, Math.PI * 2);
      ctx.stroke();
    }
    // 竖排标题。先在纸色上轻轻晕一圈，压在山体上也读得清。
    ctx.font = `500 ${size}px ${SONG}`;
    ctx.fillStyle = theme.css.paper;
    ctx.shadowColor = theme.css.paper;
    ctx.shadowBlur = 7;
    for (const [i, ch] of chars.entries()) {
      ctx.fillText(ch, p.x, p.y + 16 + step * (i + 0.5));
    }
    ctx.shadowBlur = 3;
    ctx.fillStyle = ink + (active ? 1 : hover ? 0.98 : 0.95) + ')';
    for (let i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], p.x, p.y + 16 + step * (i + 0.5));
    }
    ctx.shadowBlur = 0;
    // 静读时的一小段题线。
    if (hot > 0) {
      ctx.strokeStyle = ink + 0.3 * hot + ')';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y + 9);
      ctx.lineTo(p.x, p.y - 7);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** 点在一个落点或它的标题上。 */
function hitTest(px, py) {
  for (let i = marks.length - 1; i >= 0; i--) {
    const m = marks[i];
    if (Math.hypot(px - m.x, py - m.y) < 20) return m.index;
    if (Math.abs(px - m.x) < m.width * 0.7 && py > m.top - 4 && py < m.top + m.height) return m.index;
  }
  return -1;
}

/** 季候的细屑：花瓣、浮尘、落叶；飞雪的雪由 GPU 单独绘制。 */
class Drift {
  constructor() {
    this.items = [];
    this.kind = '';
    this.W = 1;
    this.H = 1;
  }
  resize(W, H) {
    this.W = W;
    this.H = H;
    this.reset();
  }
  reset() {
    const count = { petal: 24, mote: 16, leaf: 20, snow: 46 }[this.kind] || 0;
    this.items = Array.from({ length: count }, () => this.spawn(true));
  }
  spawn(anywhere) {
    return {
      x: Math.random() * this.W,
      y: anywhere ? Math.random() * this.H : -20,
      r: 0.8 + Math.random() * 1.9,
      vx: -4 + Math.random() * 12,
      vy: 7 + Math.random() * 13,
      phase: Math.random() * Math.PI * 2,
      spin: Math.random() * Math.PI,
    };
  }
  /** 纸墨决定落屑；没有 WebGL 时飞雪退回画布落雪。 */
  setTheme(theme, fallbackSnow = false) {
    this.kind = theme.particle || (fallbackSnow && theme.snow ? 'snow' : '');
    this.reset();
  }
  update(dt, time) {
    for (let i = 0; i < this.items.length; i++) {
      const p = this.items[i];
      const sway = Math.sin(time * 0.7 + p.phase);
      p.x += (p.vx + sway * 7) * dt;
      p.y += p.vy * dt;
      p.spin += dt * 0.8;
      if (p.y > this.H + 30 || p.x < -40 || p.x > this.W + 40) this.items[i] = this.spawn(false);
    }
  }
  draw(ctx, theme) {
    const accent = theme.css.accent;
    ctx.save();
    for (const p of this.items) {
      if (this.kind === 'snow') {
        ctx.fillStyle = 'rgba(255,255,255,.82)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 1.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(35,53,71,.10)';
        ctx.lineWidth = 0.7;
        ctx.stroke();
      } else if (this.kind === 'petal') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.spin);
        ctx.fillStyle = accent + '2e';
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r * 2.2, p.r * 0.9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (this.kind === 'leaf') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.spin * 0.7);
        ctx.strokeStyle = accent + '57';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-p.r * 1.8, 0);
        ctx.quadraticCurveTo(0, -p.r, p.r * 1.8, 0);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.fillStyle = 'rgba(40,60,72,.16)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

// —— 阅读页 ——
const panel = {
  root: null, title: null, body: null, place: null, close: null, openIndex: -1,
};
function bindPanel() {
  panel.root = document.getElementById('panel');
  panel.title = document.getElementById('ptitle');
  panel.body = document.getElementById('pbody');
  panel.place = document.getElementById('pplace');
  panel.close = document.getElementById('pclose');
}
function openPanel(title, body, place) {
  panel.title.textContent = title;
  panel.body.textContent = body;
  panel.place.textContent = place || '';
  panel.root.hidden = false;
  panel.root.classList.add('shown');
  panel.close.focus({ preventScroll: true });
}
function closePanel() {
  if (panel.root.hidden) return;
  panel.root.hidden = true;
  panel.root.classList.remove('shown');
  panel.openIndex = -1;
}
function openItem(index) {
  const item = CONTENT.items[index];
  if (!item) return;
  panel.openIndex = index;
  openPanel(item.title, item.body, `位置　x ${item.x}　y ${item.y}`);
}
function openHelp() {
  panel.openIndex = -1;
  openPanel('说明', [
    '内容放在 base/content.json。',
    '',
    '每条内容有四个字段：',
    'title　标题，竖排显示在山河上',
    'body　正文，点击墨点后展开',
    'x、y　落点坐标，舞台为 0–2640 × 0–1360',
    '',
    '改完运行 python3 base/build.py，',
    '重新生成 base/dist/index.html，即可离线打开或分发。',
    '',
    '拖动或方向键漫游，滚轮或双指缩放，0 回全景。',
    '右上「纸墨」可换八套配色，1–8 直达，I 循环。',
    '春、夏、秋、冬是四套代表纸墨的快捷入口。',
    'T 开关贴边漫游，点击水面会起涟漪，Esc 关页。',
  ].join('\n'), '空底座');
}
