import { required } from '../shared/required.js';
import { rgba, T } from '../art/paint.js';
import { $ } from '../app/session.js';
import { abs, clamp, cos, exp, min, rng, sin } from '../shared/math.js';

// A single continuous engraving across the trail. Only painted when the scroll opens
// or resizes. Each stop seeds a different hill. The chosen stop has its own boat.
/** @param {HTMLElement} rail @param {Vista[]} entries */
function etchTrail(rail, entries) {
  const span = rail.clientWidth / Math.max(1, entries.length);
  const height = rail.clientHeight;
  if (span <= 0 || height <= 0) return;
  const sheet = $('ridge'),
    dpr = min(2, devicePixelRatio || 1, 8192 / rail.clientWidth);
  sheet.width = Math.ceil(rail.clientWidth * dpr);
  sheet.height = Math.ceil(height * dpr);
  const g = required(sheet.getContext('2d'), '2D context');
  g.scale(dpr, dpr);
  const w = rail.clientWidth,
    rand = rng(85277),
    floor = height - 49;
  const profile = entries.map((v, i) => {
    const n = v.path?.pages.at(-1)?.[0] ?? i * 111;
    const stop = /** @type {HTMLElement} */ (rail.children[i]);
    return {
      x: stop.offsetLeft + stop.offsetWidth * 0.5,
      high: (0.48 + 0.52 * Math.abs(Math.sin(n * 0.218 + 1.21 * i))) * (v.path?.clean ? 1 : 0.82),
      scale: stop.offsetWidth,
      phase: n * 0.018 + i * 1.47,
    };
  });
  /** @param {number} x @param {number} layer */
  const bank = (x, layer) => {
    let h = 0;
    for (const p of profile) {
      const u = (x - p.x) / p.scale + (0.26 - layer * 0.18);
      if (abs(u) > 1.75) continue;
      const a = exp(-u * u * (2.6 + 1.5 * layer));
      h += p.high * a * (0.86 + 0.13 * sin(p.phase + u * 11) + 0.06 * sin(31 * u + layer));
    }
    return (h + 0.04) * (0.7 + 0.27 * cos(x * 0.009 + layer * 1.1)) * (1 - layer * 0.27);
  };
  const depth = clamp((height - 110) * 0.58, 19, 91);
  for (let m = 0; m < 3; m++) {
    const points = [];
    let noise = 0;
    for (let x = 0; x < w + 2; x += 1.25) {
      noise = noise * 0.85 + rand() - 0.5;
      const y = floor - depth * bank(x, m) + noise * (1.52 - 0.31 * m);
      points.push([x, y]);
    }
    g.beginPath();
    for (const p of points) g.lineTo(p[0], p[1]);
    g.lineWidth = 0.75;
    g.strokeStyle = rgba(T.mtnStrokeRgb, 0.31 + 0.09 * m);
    g.stroke();
    g.lineTo(w, floor);
    g.lineTo(0, floor);
    g.closePath();
    g.fillStyle = m === 0 ? T.mtnFar : T.mtnMid;
    g.fill();
    for (const [x, y] of points) {
      if (rand() < 0.38) continue;
      g.strokeStyle = rgba(T.mtnStrokeRgb, 0.07 + rand() * 0.19);
      g.beginPath();
      g.moveTo(x, y);
      const dy = (floor - y) * (0.08 + rand() * 0.58),
        dx = dy * (sin(x / 57 + m) - 0.3);
      g.bezierCurveTo(x + dx * 0.33, y + dy * 0.63, x + dx * 0.7 - 2, y + dy * 0.65, x + dx, y + dy);
      g.stroke();
    }
  }
  const fade = g.createLinearGradient(0, floor - depth, 0, floor);
  fade.addColorStop(0, rgba(T.bg255, 0.16));
  fade.addColorStop(0.58, rgba(T.bg255, 0.02));
  fade.addColorStop(1, rgba(T.bg255, 0.92));
  g.fillStyle = fade;
  g.fillRect(0, 0, w, floor);
  g.strokeStyle = rgba(T.waterBrightRgb, 0.36);
  for (let i = 0; i < w / 6; i++) {
    const x = rand() * w,
      y = floor - rand() * 6;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + rand() * 19, y);
    g.stroke();
  }
}

export { etchTrail };
