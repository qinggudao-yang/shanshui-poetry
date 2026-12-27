import { rng, TAU } from '../shared/math.js';
import { THEMES } from '../theme/registry.js';

/** @param {PlateContext} g @param {{seed:number,lamp?:boolean}} spec @param {PlatePalette} palette */
export function knife(g, spec, palette) {
  const night = !palette.light;
  const random = rng(spec.seed);
  const preset = (THEMES[palette.id] || (night ? THEMES.indigo : THEMES.xuan)).woodblock;
  /** @type {Record<string,string>} */
  const tones = {
    moon: preset.moon,
    sun: preset.sun ?? preset.gold,
    ink: preset.ink,
    soft: preset.soft,
    gold: preset.gold,
    jade: preset.jade,
    blue: preset.blue,
    clay: preset.clay,
    pink: preset.pink,
    shade: preset.shade,
    paper: palette.spotRgb,
  };
  const opacity = preset.opacity;
  const lampRgb = preset.lamp;
  /** @param {string} tone @param {number} a */
  const pigment = (tone, a) => 'rgba(' + (tones[tone] || tone) + ',' + Math.min(1, a * (opacity[tone] ?? 1)) + ')';

  // Hermite knots are shared by the colour block and both edges of a cut.
  // Keep corners pointed when tension is zero (tiles, lattice, masonry).
  /** @param {number[]} points @param {number} tension @param {(x:number,y:number)=>void} sample */
  function trace(points, tension, sample) {
    const last = points.length - 2;
    sample(points[0], points[1]);
    for (let i = 0; i < last; i += 2) {
      const x = points[i],
        y = points[i + 1];
      const dx = points[i + 2] - x,
        dy = points[i + 3] - y;
      const l = Math.max(0, i - 2),
        r = Math.min(last, i + 4);
      const ax = ((x + dx - points[l]) * tension) / 2,
        ay = ((y + dy - points[l + 1]) * tension) / 2;
      const bx = ((points[r] - x) * tension) / 2,
        by = ((points[r + 1] - y) * tension) / 2;
      const n = Math.min(96, Math.ceil(Math.hypot(dx, dy) / 2.5) + 2);
      for (let j = 1; j <= n; j++) {
        const t = j / n,
          a = t * (1 - t) ** 2,
          b = t * t * (t - 1);
        const h = tension ? t * t * (3 - 2 * t) : t;
        sample(x + h * dx + a * ax + b * bx, y + h * dy + a * ay + b * by);
      }
    }
  }

  // Work in arc length. The knife digs in off-centre, then rolls out to a
  // hairline. A shallow lateral chatter cuts one irregular edge into the wood.
  /** @type {number[]} */
  const path = [];
  /** @type {number[]} */
  const back = [];
  /** @param {number[]} points */
  function line(points, width = 1, tone = 'ink', alpha = 1, tension = 0.7) {
    if (width <= 0 || alpha <= 0 || points.length < 4) return;
    path.length = back.length = 0;
    let distance = 0;
    trace(points, tension, (x, y) => {
      const n = path.length;
      if (n) distance += Math.hypot(x - path[n - 3], y - path[n - 2]);
      path.push(x, y, distance);
    });
    if (!distance) return;
    const phase = random() * TAU,
      bias = random() * 0.46 - 0.23;
    const last = path.length - 3;
    g.beginPath();
    for (let i = 0; i <= last; i += 3) {
      const prev = Math.max(0, i - 3),
        next = Math.min(last, i + 3);
      const dx = path[next] - path[prev],
        dy = path[next + 1] - path[prev + 1];
      const d = path[i + 2],
        t = d / distance;
      const s = 1 / (Math.hypot(dx, dy) || 1);
      const pressure = (0.095 + 0.91 * Math.sin(Math.PI * t) ** 0.44) * (1 + bias * (2 * t - 1));
      const half = width * 0.57 * pressure * (1 + 0.084 * Math.sin(phase + d * 0.47) + 0.093 * (random() - 0.5));
      const drift = Math.min(width * 0.22, 0.24) * pressure * (Math.sin(d * 0.33 + phase) + random() - 0.5);
      const x = path[i],
        y = path[i + 1];
      g.lineTo(x - dy * s * (half + drift), y + dx * s * (half + drift));
      back.push(x + dy * s * (half - drift), y - dx * s * (half - drift));
    }
    for (let i = back.length - 2; i >= 0; i -= 2) g.lineTo(back[i], back[i + 1]);
    g.closePath();
    g.fillStyle = pigment(tone, alpha);
    g.fill();
  }
  /** @param {number[]} points */
  function wash(points, tone = 'jade', alpha = 0.15, tension = 0.7) {
    g.beginPath();
    trace(points, tension, (x, y) => g.lineTo(x, y));
    g.closePath();
    g.fillStyle = pigment(tone, alpha);
    g.fill();
  }
  /** @param {number} x @param {number} y @param {number} rx @param {number} ry */
  function dot(x, y, rx, ry, tone = 'ink', alpha = 1) {
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, TAU);
    g.fillStyle = pigment(tone, alpha);
    g.fill();
  }
  /** @param {number} x @param {number} y */
  function lamp(x, y) {
    dot(x, y, 3.6, 4, '234,135,53', 0.14);
    dot(x, y, 1.43, 1.65, lampRgb, 0.97);
  }
  return { g, night, id: palette.id, tones, line, wash, dot, lamp, random, seed: spec.seed, lit: spec.lamp };
}
