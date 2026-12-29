// 八套馆藏纸墨，数值取自原项目 src/theme/registry.js。
// 每套含：纸色、墨色、山石、水色、反光、烟岚、水纹速度、雪量与季候落屑。

const rgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

const THEMES = [
  {
    id: 'indigo', name: '星汉', sub: '金银错彩', light: false, season: null,
    paper: '#071025', ink: '#e2e8ef', dim: '#8aa4bf', accent: '#edb762',
    line: 'rgba(166,206,244,.22)', stone: '#132a45', water: '#536d94', rim: '#fce6b6',
    hill: ['#3b3a5e', '#1c2744', '#ffce95'],
    waterStrength: 1, hillGain: 0.7,
    glaze: { a: ['#2e548e', 0.11, 24], b: ['#dab87e', 0.032, 0] },
    ripple: 1.78, curl: 1, snow: 0, particle: '',
  },
  {
    id: 'dusk', name: '飞雪', sub: '白茫茫真干净', light: true, season: 'winter',
    paper: '#f2f6fa', ink: '#172330', dim: '#627484', accent: '#b42b22',
    line: 'rgba(24,42,60,.16)', stone: '#c1d1df', water: '#839db3', rim: '#476882',
    hill: ['#d6e2ec', '#eef4f9', '#7d98b0'],
    waterStrength: 0.8, hillGain: 0.9,
    glaze: { a: ['#7e9ab2', 0.065, 24], b: ['#f8fcff', 0.16, 0] },
    ripple: 0.85, curl: 0.76, snow: 440, particle: '',
  },
  {
    id: 'xuan', name: '云笺', sub: '雪纸松烟', light: true, season: 'spring',
    paper: '#f6f5f1', ink: '#192335', dim: '#686055', accent: '#bc2817',
    line: 'rgba(34,29,22,.18)', stone: '#cbc1ad', water: '#7b9c9e', rim: '#446e79',
    hill: ['#c2ccc7', '#dfe1d8', '#6b817f'],
    waterStrength: 1, hillGain: 1,
    glaze: { a: ['#748890', 0.075, 28], b: ['#fffdf2', 0.26, 0] },
    ripple: 0.85, curl: 1, snow: 0, particle: 'petal',
  },
  {
    id: 'ink', name: '玄墨', sub: '乌金碑拓', light: false, season: null,
    paper: '#060607', ink: '#f4f3f0', dim: '#b2b2b2', accent: '#f4f3f0',
    line: 'rgba(255,255,255,.21)', stone: '#161618', water: '#b8c3d8', rim: '#f6f9ff',
    hill: ['#383a3e', '#0d0e11', '#918f88'],
    waterStrength: 0.3, hillGain: 0.28,
    glaze: { a: ['#6c6e74', 0.068, 20], b: ['#f4f6fc', 0.06, 0] },
    ripple: 1, curl: 1, snow: 0, particle: '',
  },
  {
    id: 'celadon', name: '天青', sub: '汝窑雨过', light: true, season: 'summer',
    paper: '#dce5ea', ink: '#172630', dim: '#546d7b', accent: '#b83c2e',
    line: 'rgba(22,48,62,.17)', stone: '#a3bac7', water: '#84a2b2', rim: '#376478',
    hill: ['#c4bca7', '#d6d6c8', '#877664'],
    waterStrength: 1, hillGain: 1,
    glaze: { a: ['#7494a2', 0.075, 28], b: ['#f4f8fa', 0.26, 0] },
    ripple: 0.85, curl: 1, snow: 0, particle: 'mote',
  },
  {
    id: 'dunhuang', name: '敦煌', sub: '藏经壁彩', light: true, season: 'autumn',
    paper: '#eee0c4', ink: '#241810', dim: '#705845', accent: '#23685e',
    line: 'rgba(50,31,18,.18)', stone: '#a2b7a8', water: '#6a9b90', rim: '#26685e',
    hill: ['#d1985f', '#e8c489', '#8d482a'],
    waterStrength: 1, hillGain: 1,
    glaze: { a: ['#ac7e56', 0.075, 28], b: ['#faf0da', 0.26, 0] },
    ripple: 0.85, curl: 1, snow: 0, particle: 'leaf',
  },
  {
    id: 'qinglv', name: '青绿', sub: '千里石青', light: false, season: null,
    paper: '#081520', ink: '#ecf0e4', dim: '#8da7a0', accent: '#6ad2b8',
    line: 'rgba(166,216,204,.22)', stone: '#164b42', water: '#1d6474', rim: '#78d9c0',
    hill: ['#225990', '#113758', '#65a9d9'],
    waterStrength: 1, hillGain: 0.78,
    glaze: { a: ['#1a607e', 0.115, 22], b: ['#e0be72', 0.04, 0] },
    ripple: 1, curl: 1.26, snow: 0, particle: '',
  },
  {
    id: 'lacquer', name: '泥金', sub: '乌漆描金', light: false, season: null,
    paper: '#0b0807', ink: '#efe3ca', dim: '#a8977a', accent: '#e8bd6a',
    line: 'rgba(230,192,120,.23)', stone: '#20160d', water: '#765324', rim: '#f4cc7b',
    hill: ['#783424', '#421e1a', '#da8b50'],
    waterStrength: 1, hillGain: 0.85,
    glaze: { a: ['#7e4e22', 0.085, 18], b: ['#a87630', 0.032, 0] },
    ripple: 1.26, curl: 1, snow: 0, particle: '',
  },
];

for (const theme of THEMES) {
  theme.paperRgb = rgb(theme.paper);
  theme.inkRgb = rgb(theme.ink);
  theme.stoneRgb = rgb(theme.stone);
  theme.waterRgb = rgb(theme.water);
  theme.rimRgb = rgb(theme.rim);
  theme.glazeA = rgb(theme.glaze.a[0]);
  theme.glazeB = rgb(theme.glaze.b[0]);
  theme.hillTopRgb = rgb(theme.hill[0]);
  theme.hillShadeRgb = rgb(theme.hill[1]);
  theme.hillLineRgb = rgb(theme.hill[2]);
  // 深色纸的山脊只留一道细线，避免整座山发白。
  theme.ridgeRgb = theme.light
    ? theme.inkRgb
    : theme.hillLineRgb.map((v, i) => v * 0.58 + theme.hillShadeRgb[i] * 0.42);
  theme.css = {
    paper: theme.paper,
    ink: theme.ink,
    dim: theme.dim,
    line: theme.line,
    accent: theme.accent,
  };
}

const themeById = (id) => THEMES.find((t) => t.id === id) || THEMES[0];
const SEASON_THEME = { spring: 'xuan', summer: 'celadon', autumn: 'dunhuang', winter: 'dusk' };

/** 月相图形：八套纸墨各占一月，按钮上随主题换相。 */
function moonPhase(index) {
  const angle = ((index + 0.5) * Math.PI * 2) / THEMES.length;
  const side = angle < Math.PI ? 1 : 0;
  const x = Math.cos(angle);
  const radius = Math.abs(x * 15).toFixed(3);
  return 'M36 10A15 15 0 0 ' + side + ' 36 40A' + radius + ' 15 0 0 ' + (x > 0 ? 1 - side : side) + ' 36 10Z';
}
