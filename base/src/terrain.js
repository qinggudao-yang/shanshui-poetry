// 山河的低频底稿：河道、落脚点与远淡的墨气合成一张可平铺的 RGBA 贴图。
// R 河道、G 墨量、B 河岸与山脊、A 远淡。像素只在坐标上积分，不受屏幕尺寸影响。
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

function rng(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

/** 在斜向可平铺坐标里叠加若干椭圆墨点。 */
function inkField(width, height, size) {
  const stride = size * 4;
  const edge = size - 1;
  const plane = new Float32Array(stride * size);
  function dab(x, y, rx, ry, channel, weight) {
    const u = (((3 * x) / width + (2 * y) / height) * size) / 13 - 0.5;
    const v = (((3 * y) / height - (2 * x) / width) * size) / 13 - 0.5;
    const a = width / (size * rx);
    const b = height / (size * ry);
    const ex = Math.sqrt(9 / (a * a) + 4 / (b * b)) / 13;
    const ey = Math.sqrt(4 / (a * a) + 9 / (b * b)) / 13;
    const left = Math.ceil(u - ex);
    const right = Math.floor(u + ex);
    for (let j = Math.ceil(v - ey); j <= v + ey; j++) {
      const row = (j & edge) * stride + channel;
      let dx = (3 * (left - u) - 2 * (j - v)) * a;
      let dy = (2 * (left - u) + 3 * (j - v)) * b;
      for (let i = left; i <= right; i++, dx += 3 * a, dy += 2 * b) {
        const r = 1 - dx * dx - dy * dy;
        if (r > 0) plane[row + (i & edge) * 4] += weight * r * r * r;
      }
    }
  }
  function print() {
    const bytes = new Uint8Array(plane.length);
    for (let i = 0; i < bytes.length; i++) bytes[i] = clamp(plane[i] * 255 + 0.5, 0, 255);
    return { size, bytes };
  }
  return { dab, print };
}

/** 河岸、河心与空舞台的落脚点，合成一张山河底稿。 */
function buildStageSheet(width, height, streams, spots, size = 1024) {
  const { dab, print } = inkField(width, height, size);
  for (const { kind, idx, p } of streams) {
    const side = idx % 2 ? 1 : -1;
    const weight = [0.72, 1, 0.48, 0.22][kind] ?? 0.5;
    for (let j = 0; j < p.length - 1; j += 3) {
      const q = p[j];
      const step = p[Math.min(j + 3, p.length - 1)].s - q.s;
      const tip = Math.min(1, q.t * 10, 10 - q.t * 10);
      const r = 26 + q.w * 0.44;
      const gain = weight * tip * step;
      dab(q.x, q.y, r, r, 0, (gain * 0.52) / r);
      const d = (74 + q.w * 0.34) * side * (0.91 + 0.34 * Math.sin(q.s / 341 + idx));
      const wide = 84 + q.w * 0.52;
      dab(q.x + q.nx * d, q.y + q.ny * d, wide, wide, 2,
        (gain * (0.68 + 0.32 * Math.sin(q.s / 241 + idx))) / wide);
    }
  }
  // 原布局的落脚点派生成淡墨山根。隔几个取一个，让岛与岛留出水面。
  for (let i = 0; i < spots.length; i += 4) {
    const [x, y, s] = spots[i];
    const r = 58 + s * 1.1;
    dab(x, y, r * 1.2, r, 1, 0.018 + s * 0.0003);
    dab(x - r * 0.34, y - r * 0.44, r * 0.66, r * 0.52, 2, 0.008);
  }
  // 四笔极淡的远山，只做气息，不构成具体形状。
  const veil = rng(4177);
  for (let i = 0; i < 5; i++) {
    dab(veil() * width, veil() * height, 740 + veil() * 520, 460 + veil() * 320, 3, 0.013);
  }
  return print();
}

/** 纸纤维与颗粒：四个尺度合成，平铺无接缝，只在启动时算一次。 */
function makeTooth() {
  const n = 256;
  const bytes = new Uint8Array(4 * n * n);
  const random = rng(93457);
  const field = new Float32Array(n * n);
  function octave(step, amount) {
    const w = n / step;
    const mask = w - 1;
    const v = new Float32Array(w * w);
    for (let i = 0; i < v.length; i++) v[i] = random() * 2 - 1;
    for (let y = 0; y < n; y++) {
      const row = Math.floor(y / step);
      let t = (y % step) / step;
      t *= t * (3 - 2 * t);
      for (let x = 0; x < n; x++) {
        const col = Math.floor(x / step);
        let r = (x % step) / step;
        r *= r * (3 - 2 * r);
        const i = col + row * w;
        const j = ((col + 1) & mask) + row * w;
        const top = v[i] * (1 - r) + v[j] * r;
        const bottom = v[(i + w) % v.length] * (1 - r) + v[(j + w) % v.length] * r;
        field[x + n * y] += amount * (top * (1 - t) + bottom * t);
      }
    }
  }
  for (const [channel, start, ratio] of [[0, 32, 0.53], [1, 8, 0.64], [2, 2, 0.81]]) {
    field.fill(0);
    for (let step = start, amount = 0.81; step >= 1; step /= 2, amount *= ratio) octave(step, amount);
    for (let i = 0; i < field.length; i++) {
      bytes[4 * i + channel] = clamp(127.5 + 115 * field[i], 0, 255);
    }
  }
  return { size: n, bytes };
}
