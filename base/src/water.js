// 河湖的细流：每条河道拆成十余根细丝，按原项目的错位与疏密铺开。
// 底图只留一层极淡的水气，真正的河面由这些细线在画布上叠出来。

const WATER_RIVERS = [];
const WATER_STRANDS = [];
const TAU = Math.PI * 2;

function buildWater(rivers) {
  WATER_RIVERS.length = 0;
  WATER_STRANDS.length = 0;
  for (const river of rivers) {
    WATER_RIVERS.push(river);
    const count = river.kind === 0 ? 19 : river.kind === 1 ? 10 : 6;
    const { idx, kind, p } = river;
    for (let i = 0; i < count; i++) {
      const u = (i / (count - 1) - 0.5) * 2;
      const hero = i === Math.floor(count * 0.36) || i === Math.floor(count * 0.66);
      const phase = (i * 2.399 + idx * 1.71) % TAU;
      const points = [];
      for (let j = 0; j < p.length; j += 2) {
        const q = p[j];
        const envelope = 0.5 + 0.5 * Math.sin(q.s * 0.0069 - idx * 2.3);
        const fan = kind === 1 ? 0.94 + 0.85 * envelope : kind === 2 ? 0.46 + 1.43 * envelope : 1.36;
        const shift = u * (0.35 + 0.64 * Math.abs(u)) * (0.68 + 0.24 * Math.cos(q.s * 0.005 + idx))
          + Math.sin(q.s * 0.0046 + idx + u * 0.83) * 0.24
          + Math.sin(q.s * 0.0025 - 2.73 * u) * 0.27;
        const cross = Math.sin(q.s * 0.009 + idx + u * 0.78) * u * (kind === 1 ? 0.42 : kind === 2 ? 0.66 : 0.35);
        const w = q.w * (shift * fan + cross) * 0.55;
        const taper = Math.min(1, q.t * 10, (1 - q.t) * 10);
        const fade = 0.17 + 0.83 * Math.pow(0.5 + 0.5 * Math.cos(q.s * (hero ? 0.0034 : 0.0096) + phase + idx), 0.64);
        const tone = hero ? 0.78 : 0.2 + 0.3 * Math.sin(1.4 * i + q.s * 0.012) ** 2;
        points.push({
          x: q.x + q.nx * w,
          y: q.y + q.ny * w,
          a: tone * taper * fade,
          s: q.s,
        });
      }
      WATER_STRANDS.push({
        points,
        hero,
        kind,
        idx,
        phase,
        width: hero ? 0.9 + (i % 3) * 0.1 : 0.55 + (i % 5) * 0.06,
      });
    }
  }
}

function dissolve(a, b, t) {
  return `rgb(${Math.round((a[0] + (b[0] - a[0]) * t) * 255)},${Math.round((a[1] + (b[1] - a[1]) * t) * 255)},${Math.round((a[2] + (b[2] - a[2]) * t) * 255)})`;
}

/** 画一层细水线；相机、缩放、纸墨与时间都从外面传进来。 */
function drawWater(ctx, { camera, view, scale, theme, time, energy, silk = 1, open = 0 }) {
  if (!WATER_STRANDS.length || silk <= 0.001) return;
  const fade = 1 - 0.94 * open;
  const { W, H } = view;
  const zoom = Math.max(0.55, Math.min(2.6, camera.z));
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const strand of WATER_STRANDS) {
    const pts = strand.points;
    // 先粗筛：整根都在画面外就不投影。
    const first = pts[0];
    const last = pts[pts.length - 1];
    const x0 = Math.min(first.x, last.x);
    const x1 = Math.max(first.x, last.x);
    const y0 = Math.min(first.y, last.y);
    const y1 = Math.max(first.y, last.y);
    const pad = 240;
    if (x1 < camera.x - W / (2 * scale) - pad || x0 > camera.x + W / (2 * scale) + pad
      || y1 < camera.y - H / (2 * scale) - pad || y0 > camera.y + H / (2 * scale) + pad) continue;
    const tint = strand.hero ? 0.85 : 0.3 + 0.12 * Math.sin(strand.idx + strand.phase);
    ctx.strokeStyle = dissolve(theme.waterRgb, theme.rimRgb, tint);
    ctx.lineWidth = strand.width * zoom;
    const chunks = 4;
    for (let c = 0; c < chunks; c++) {
      const from = Math.floor((c * (pts.length - 1)) / chunks);
      const to = Math.min(pts.length - 1, Math.floor(((c + 1) * (pts.length - 1)) / chunks));
      if (to - from < 2) continue;
      let alpha = 0;
      let n = 0;
      let prevX = 0;
      let prevY = 0;
      ctx.beginPath();
      for (let j = from; j <= to; j++) {
        const p = pts[j];
        const x = W * 0.5 + (p.x - camera.x) * scale;
        const y = H * 0.5 + (p.y - camera.y) * scale;
        if (j === from || Math.hypot(x - prevX, y - prevY) > 22) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        prevX = x;
        prevY = y;
        alpha += p.a;
        n++;
      }
      alpha = (alpha / n) * (strand.hero ? 1.2 : 1.4) * (0.82 + 0.3 * energy)
        * (0.82 + 0.18 * Math.sin(time * 1.1 + strand.phase + strand.idx)) * silk * theme.waterStrength * fade;
      if (alpha < 0.012) continue;
      ctx.globalAlpha = Math.min(0.92, alpha);
      ctx.stroke();
    }
  }
  ctx.restore();
}
