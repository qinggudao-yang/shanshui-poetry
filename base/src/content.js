// 季候、落点与阅读页。所有文字都用系统字体，不再加载任何字形图集。

const SONG = '"Songti SC","Noto Serif CJK SC","Noto Serif SC","STSong","SimSun",serif';

/** @param {string} hex @returns {number[]} */
const rgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

// 沿用原项目四套纸墨的色彩，只保留四时。
const SEASONS = [
  {
    id: 'spring', name: '春', hint: '云笺',
    paper: rgb('#f6f5f1'), ink: rgb('#1d2b44'), stone: rgb('#7d8f8b'),
    water: rgb('#6c8f93'), rim: rgb('#3d6570'), accent: '#a34b46',
    css: { paper: '#f6f5f1', ink: '#1d2b44', dim: '#6f7773', line: 'rgba(29,43,68,.22)', accent: '#a34b46' },
    particle: 'petal', count: 24,
  },
  {
    id: 'summer', name: '夏', hint: '天青',
    paper: rgb('#dce5ea'), ink: rgb('#1e3340'), stone: rgb('#7f979e'),
    water: rgb('#7395a6'), rim: rgb('#2f5b6d'), accent: '#2f6f5e',
    css: { paper: '#dce5ea', ink: '#1e3340', dim: '#5f727a', line: 'rgba(30,51,64,.24)', accent: '#2f6f5e' },
    particle: 'mote', count: 16,
  },
  {
    id: 'autumn', name: '秋', hint: '敦煌',
    paper: rgb('#f0e1c4'), ink: rgb('#302016'), stone: rgb('#9b8365'),
    water: rgb('#5d8f84'), rim: rgb('#1f594f'), accent: '#b8502e',
    css: { paper: '#f0e1c4', ink: '#302016', dim: '#7d6952', line: 'rgba(48,32,22,.24)', accent: '#b8502e' },
    particle: 'leaf', count: 20,
  },
  {
    id: 'winter', name: '冬', hint: '飞雪',
    paper: rgb('#f2f6fa'), ink: rgb('#233547'), stone: rgb('#93a6b6'),
    water: rgb('#7893a9'), rim: rgb('#3d5f79'), accent: '#4a6a84',
    css: { paper: '#f2f6fa', ink: '#233547', dim: '#6d7f8e', line: 'rgba(35,53,71,.24)', accent: '#4a6a84' },
    particle: 'snow', count: 46,
  },
];

const seasonById = (id) => SEASONS.find((s) => s.id === id) || SEASONS[0];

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

/** 季候的细屑：花瓣、浮尘、落叶、雪。 */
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
    const season = seasonById(this.seasonId);
    this.kind = season.particle;
    const count = season.count;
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
  setSeason(id) {
    this.seasonId = id;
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
    '拖动或方向键漫游，滚轮或双指缩放，0 回全景，1–4 换季候。',
  ].join('\n'), '空底座');
}
