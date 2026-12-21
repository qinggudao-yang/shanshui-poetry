function initTide() {
  const tiers = portrait
    ? [
        [3, 5],
        [6, 11],
        [14, 25],
      ]
    : [
        [5, 4],
        [11, 8],
        [25, 17],
      ];
  for (let z = 0; z < tiers.length; z++) {
    const [nx, ny] = tiers[z],
      w = MW / nx,
      h = MH / ny,
      span = sqrt(w * h),
      maps = [];
    for (let id = 0; id < 13; id++) {
      const rand = rng(31987 + id * 87139 + z * 315937),
        sheet = [];
      for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx; i++) {
          const q = rand();
          const kind = q < 0.21 ? 0 : q < 0.47 ? 1 : q < 0.8 ? 2 : 3;
          const phase = TAU * rand(),
            turn = (rand() - 0.5) * 1.6 + 0.35 * sin(id * 3.76 + phase);
          const l = span * (0.45 + 0.57 * rand());
          sheet.push({
            x: 0.12 + rand() * 0.76,
            y: 0.09 + rand() * 0.82,
            kind,
            turn,
            l,
            hand: rand() > 0.5 ? 1 : -1,
            phase,
            tone: 0.5 + 0.5 * rand(),
            angle: 0.26 + 0.57 * rand(),
            speed: (0.13 + rand() * 0.25) * (rand() < 0.5 ? 1 : -1),
            n: Math.floor(4 + rand() * 8),
            seed: rand(),
            tilt: rand() * 1.75 - 0.9,
          });
        }
      maps.push(sheet);
    }
    tide.maps.push({ maps, nx, ny, w, h, span });
  }
}
function eddy(cell, x, y, l, opacity, level) {
  const { phase: p, hand: sign, kind, n, seed } = cell;
  const t = cell.speed * clock;
  const angle = cell.turn + 0.13 * sin(p + t);
  const c = cos(angle),
    s = sin(angle),
    aspect = cell.angle;
  const loops = kind === 0;
  const count = loops ? n + 3 : n;
  const samples = clamp(Math.ceil(l * (loops ? 0.136 : 0.071)), loops ? 24 : 14, loops ? 112 : 72);
  // Long and short strokes alternate with deliberate gaps inside each fan.
  for (let j = 0; j < count; j++) {
    const q = j / (count - 1),
      h = q * q;
    const weight = j > 1 && j % 2 === 0 ? ease((cam.z - 0.54) / 0.4) : 1;
    if (weight < 0.015) continue;
    const a = t + p + q * 1.85;
    const ink =
      opacity * weight * (j === 1 ? 1.28 : j === count - 3 ? 1.07 : 0.69 + 0.31 * cos(1.68 * j + t * 0.73));
    const width = j === 1 ? 1.36 : j % 3 === 0 ? 1.05 : 0.88;
    const start = clamp(0.05 + 0.18 * sin(j * 3.89 + p) + q * 0.1, 0, 0.34);
    const end = 1 - 0.25 * (0.5 + 0.5 * cos(3.31 * j + q * 2 + t * 0.81 + p));
    const r0 = 0.12 + 0.76 * (0.29 * q + 0.71 * h),
      bend = 0.6 + cell.tilt * 0.55;
    const evolve = cos(0.67 * a + q * 1.33);
    const broken = j === 3 && seed < 0.44;
    const offset = 0.6 * sin(a * 0.86);
    for (let i = 0; i <= samples; i++) {
      const u = i / samples,
        f = mix(start, end, u),
        v = f * 2 - 1;
      let xx, yy;
      if (loops) {
        const theta = sign * (f * 5.58 + 0.6 * evolve - 0.74 * q + cell.tilt);
        const rad = r0 * (0.55 + 0.38 * f + 0.067 * sin(theta * 3 + a * 0.43));
        xx = 0.88 * rad * cos(theta) + 0.24 * v * v + 0.12 * f * evolve;
        yy = 0.82 * aspect * rad * sin(theta) + 0.13 * v * v * cell.tilt;
      } else if (kind === 1) {
        // The individual barbs fold under a moving crest.
        const e = v + 0.12 * evolve;
        xx = 1.19 * e - 0.37 * q * e * e + 0.24 * h;
        yy =
          aspect *
          sign *
          (0.21 * cos(e * 3.7 + a * 0.33) +
            (0.13 + 0.58 * h) * sin(e * 2.34 + bend + t * 0.43) +
            0.22 * q +
            0.27 * e * e);
      } else if (kind === 2) {
        xx = 1.35 * v + 0.16 * sin(q * 2 + t * 0.62);
        yy =
          sign *
          aspect *
          ((h - 0.28) * (0.62 + 0.47 * cos(v * 3.13 + p + t)) +
            0.28 * sin(2.84 * v + 0.54 * q + t * 0.74) +
            0.16 * sin(4.7 * v + p - 0.31 * t));
      } else {
        const m = 1 - f;
        xx = 1.14 * v + 0.48 * q * m * m - 0.6 * sin(2.9 * f) * h;
        yy =
          sign *
          aspect *
          ((0.62 + q * 0.69) * cos(f * 2.3 + offset) + 0.59 * q * f * f + 0.1 * h * sin(f * 4.21 + a));
      }
      const px = x + l * (c * xx - s * yy),
        py = y + l * (s * xx + c * yy);
      const edge = min(1, u * 5, (1 - u) * 4.6);
      const crest = max(0, cos(u * 6.81 - t * 2.9 + q * 1.6 + p));
      const light = ink * edge * (0.61 + 0.31 * crest + 0.51 * crest ** 8);
      if ((j === 1 || j === count - 3) && i % 2 === 0) {
        const dust = cos(i * 41 + p + j * 17);
        const glow = light * max(0, 0.29 + 0.71 * cos(u * 9 - p - t * 1.7 + j));
        const dist = 4 + 4 * evolve + 13 * dust;
        bead(px - s * dist, py + c * dist, 0.53 + 0.77 * dust * dust, glow * 1.28);
      }
      if (broken) {
        if (i % 3 === 0) bead(px, py, 0.84, light * 1.9);
      } else draft(px, py, width * min(1, 0.52 + edge), light);
    }
    if (!broken) commitStroke();
  }
  // Flecks echo a fraction of a curve. Uneven spacing keeps even a still frame legible.
  const k = level === 0 ? 20 : 12;
  for (let i = 0; i < k; i++) {
    const age = mod(seed * 29 + i * 0.61803 + t * 0.109, 1),
      v = 2 * age - 1;
    const xx = v * (1.23 + 0.27 * sin(i)),
      yy = aspect * (0.18 * cos(v * 3.11 + t) + 0.44 * sin(37 * i + p) + 0.28 * cell.tilt * v * v);
    const px = x + l * (c * xx - s * yy),
      py = y + l * (s * xx + c * yy);
    const light = opacity * (0.76 + 1.16 * cos(p + 2.43 * i + t * 2.8) ** 2) * sin(PI * age);
    bead(px, py, 0.61 + (i % 5 === 0 ? 0.88 : 0.31), light);
    if (i % 6 === 0 && light > 0.065) {
      draft(px - c * 9, py - s * 9, 0.72, 0);
      draft(px, py, 0.94, light);
      commitStroke();
    }
  }
}
function windTier(level, strength) {
  if (strength < 0.008) return;
  const { maps, w, h, span, nx, ny } = tide.maps[level];
  const { dx, dy, xs, ys } = tide,
    scale = sqrt(xs * ys);
  const extent = (span * 2.2 * max(xs, ys)) / scale;
  const maxJ = Math.floor((dy + H / ys + extent) / h),
    maxI = Math.floor((dx + W / xs + extent) / w);
  for (let j = Math.floor((dy - extent) / h); j <= maxJ; j++) {
    const row = Math.floor(j / ny),
      off = mod(j, ny) * nx;
    for (let i = Math.floor((dx - extent) / w); i <= maxI; i++) {
      const col = Math.floor(i / nx);
      const cell = maps[classOf(col, row)][off + mod(i, nx)];
      const x = ((i + cell.x) * w - dx) * xs,
        y = ((j + cell.y) * h - dy) * ys;
      const size = cell.l * scale,
        d = size * (cell.kind === 0 ? 1.23 : 1.93);
      if (x < -d || x > W + d || y < -d || y > H + d) continue;
      eddy(cell, x, y, size, strength * cell.tone, level);
    }
  }
}
function buildTide(g) {
  const m = tide,
    z = cam.z;
  m.end = m.specks = m.len = 0;
  m.painter = g;
  if (drift.intensity <= 0) {
    silkField.wakes.length = 0;
    return;
  }
  m.xs = sx * z;
  m.ys = sy * z;
  m.dx = cam.x - W / (2 * m.xs);
  m.dy = cam.y - vY / m.ys;
  m.depth = ease((z - 1.38) / 2.88);
  m.hand = paused ? 0 : force * 0.48;
  m.radius = 1 / clamp(W * 0.146, 120, 264) ** 2;
  m.gain = ground * (1 - 0.97 * deep.resting) * drift.intensity * (0.26 + 0.74 * ground);
  m.impulse = flash && !paused && now - flash.t < 812;
  if (m.impulse) {
    const u = (now - flash.t) / 812;
    m.front = 17 + 236 * u * (1.46 - 0.46 * u);
    m.energy = 20 * (1 - u) ** 2;
  }
  const one = ease((z - 1.1) / 1.92),
    two = ease((z - 2.86) / 3.2),
    third = ease((z - 6) / 5.2);
  const original = m.gain,
    far = skyWeight();
  drawSky(far);
  m.gain = original * (1 - 0.88 * far);
  windTier(0, 0.215 * (1 - 0.9 * one) * (1 - two) * (1 - ease((far - 0.75) * 4)));
  windTier(1, 0.26 * one * (1 - 0.79 * two) * (1 - third));
  windTier(2, 0.34 * two);
  m.gain = original;
  m.hand = 0;
  m.impulse = false;
  drawWake();
  if (flash && !paused) ripple();
}
function ripple() {
  const age = (now - flash.t) / 812;
  if (age > 1) return;
  for (let j = 0; j < 4; j++) {
    const u = age - 0.077 * j;
    if (u < 0) continue;
    const radius = 14 + 218 * u * (1.46 - 0.46 * u);
    const a0 = j * 2.41 + 0.33 * clock;
    for (let i = 0; i <= 54; i++) {
      const f = i / 54,
        b = a0 + (j ? 3.8 : TAU) * f;
      const k = radius + sin(b * 3.0 + u * 4 + j) * 3 * u;
      draft(
        flash.x + cos(b) * k,
        flash.y + sin(b) * k * 0.91,
        0.79 + 0.19 * (j % 2),
        (0.62 - 0.064 * j) * (1 - u) ** 3 * (j ? sin(f * PI) : 0.56),
      );
    }
    commitStroke();
  }
}

// Echo the other half of a couplet in place, with no line across intervening words.
function echoLine(a, elapsed) {
  const pair = !hideNames ? coupletPeer(a) : null;
  const sweep = (b, t, other) => {
    if (t < 0 || b.px + b.sw < 0 || b.px - b.sw > W || b.py < 0 || b.py > H) return;
    const amt = paused ? 1 : ease((t + 25) / 143);
    const half = b.sw * 0.5 * (1 - (b.region ? 0.49 : 0.21) * b.detail) + 2,
      y = b.sh * (0.572 - (b.region ? 0.5 : 0) * b.detail);
    ctx.save();
    ctx.translate(b.px, b.py);
    ctx.rotate(b.rot);
    const x = mix(-half, half, amt);
    const alpha = other ? 0.68 : 0.92;
    const h = ctx.createLinearGradient(-half, 0, half, 0);
    h.addColorStop(0, '#ffffff20');
    h.addColorStop(0.31, '#fffffff0');
    h.addColorStop(0.87, '#ffffffa0');
    h.addColorStop(1, '#ffffff30');
    ctx.strokeStyle = h;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = clamp(b.fs * 0.025, 0.86, 1.48);
    ctx.beginPath();
    ctx.moveTo(-half, y);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    disc(x, y, amt < 1 ? 1.55 : 1.02);
    ctx.restore();
  };
  sweep(a, elapsed, false);
  if (pair) {
    const {begin,end}=a.p.units[a.unit];
    for(let j=begin;j<=end;j++) if(j!==a.row)sweep(a.p.k[j],paused?200:elapsed-62*abs(j-a.row),true);
  }
}

// Clusters drift in and out of phase with the line work. The seed is tied to a
// location in the world, so moving the camera does not drag dust across the glass.
function swimmer(x, y, angle, scale, beat, value) {
  const c = cos(angle) * scale,
    s = sin(angle) * scale;
  const bend = (u) => u * u * (1.34 + 5 * max(0, u - 0.7) * 3) * sin(6.4 * u - beat);
  const mark = (u, v, width, exposure) => {
    const xx = 16 - 36 * u,
      yy = bend(u) + v;
    draft(x + c * xx - s * yy, y + s * xx + c * yy, width, exposure * value);
  };
  const high = scale > 1.7;
  for (let j = -3; j <= 3; j++) {
    const q = j / 3,
      primary = abs(j) === 3;
    const steps = high ? 42 : 22;
    for (let k = 0; k <= steps; k++) {
      const u = k / steps,
        fin = max(0, (u - 0.738) / 0.262);
      const edge =
        4.65 * sqrt(max(0, sin(PI * min(1, u * 1.4)))) * (1 - 0.71 * u) + 0.39 * sin(PI * u) + fin * 4.95;
      const v = edge * q * (1 + 0.17 * sin(beat) * fin);
      mark(u - 0.1 * fin * (1 - q * q), v, primary ? 1.14 : 0.76, (primary ? 0.86 : 0.39) * (1 - 0.27 * fin));
    }
    commitStroke();
  }
  for (let sign of [-1, 1]) {
    const lines = high ? 4 : 2;
    for (let j = 0; j < lines; j++) {
      const q = j / (lines - 1);
      for (let k = 0; k <= 12; k++) {
        const u = k / 12;
        mark(
          0.275 + 0.31 * u + 0.054 * sin(u * PI) * q,
          sign * (2.96 + u * (3.73 + sin(beat * 0.83)) * (1 - q * 0.64) + 2.1 * sin(PI * u)),
          0.91,
          0.76 * (1 - 0.73 * q) * (1 - 0.47 * u),
        );
      }
      commitStroke();
    }
    bead(
      x + 11 * c - sign * 1.3 * s,
      y + 11 * s + sign * 1.3 * c,
      Math.min(scale * 0.72 + 0.31, 1.7),
      0.94 * value,
    );
  }
  for (let i = 0; i < 7; i++) {
    const a = mod(beat * 0.12 + i / 7, 1),
      u = 1.04 + 0.64 * a;
    const xx = 16 - 36 * u,
      yy = 4 * sin(a * 6 + beat * 0.84 + i * 0.17);
    bead(x + c * xx - s * yy, y + s * xx + c * yy, 0.76 + 0.51 * (1 - a), value * 0.71 * (1 - a));
  }
}

// The same continuous banks govern typesetting and moving strokes. Knots are
// (map x, map y, half-width). No knot is clipped to a storage region.
function riverAtlas(W, H) {
  const tall = H > W;
  const paths = [
    [
      1,
      [
        [-1.16, -0.18, 16],
        [-0.84, 0.22, 68],
        [-0.64, 0.21, 29],
        [-0.35, 0.057, 106],
        [-0.205, 0.15, 38],
        [-0.09, 0.424, 25],
        [0.095, 0.444, 92],
        [0.221, 0.524, 36],
        [0.342, 0.623, 19],
        [0.491, 0.48, 91],
        [0.54, 0.344, 36],
        [0.698, 0.388, 52],
        [0.844, 0.581, 16],
        [1.04, 0.513, 74],
        [1.249, 0.263, 31],
        [1.49, 0.33, 62],
        [1.68, 0.57, 4],
      ],
    ],
    [
      0,
      [
        [0.04, -0.95, 4],
        [0.226, -0.691, 84],
        [0.438, -0.68, 43],
        [0.689, -0.413, 121],
        [0.476, -0.126, 18],
        [0.235, -0.067, 66],
        [0.118, 0.111, 37],
        [0.213, 0.245, 15],
        [0.38, 0.182, 6],
      ],
    ],
    [
      2,
      [
        [-0.36, 0.65, 3],
        [-0.208, 0.85, 51],
        [0.086, 0.958, 62],
        [0.264, 0.863, 14],
        [0.37, 0.766, 39],
        [0.553, 0.727, 12],
        [0.642, 0.835, 58],
        [0.631, 1.19, 20],
        [0.856, 1.507, 99],
        [1.05, 1.398, 50],
        [1.118, 1.12, 14],
        [1.24, 0.913, 62],
        [1.543, 1.006, 3],
      ],
    ],
    [
      1,
      [
        [0.63, -1.36, 6],
        [1.027, -1.27, 105],
        [1.231, -1.08, 22],
        [1.175, -0.89, 35],
        [0.921, -0.692, 22],
        [0.825, -0.421, 83],
        [0.86, -0.196, 16],
        [1.11, 0.026, 69],
        [1.397, -0.208, 93],
        [1.64, -0.056, 19],
        [1.755, 0.283, 51],
        [2.183, 0.517, 124],
        [2.35, 0.26, 4],
      ],
    ],
    [
      0,
      [
        [-0.832, -1.48, 2],
        [-1.009, -1.073, 96],
        [-0.81, -0.91, 26],
        [-0.446, -0.968, 69],
        [-0.217, -0.485, 36],
        [-0.367, -0.298, 51],
        [-0.63, -0.327, 24],
        [-0.79, -0.241, 16],
        [-0.683, 0.087, 3],
      ],
    ],
    [
      2,
      [
        [-1.22, 0.036, 2],
        [-1.248, 0.33, 47],
        [-1.071, 0.643, 31],
        [-0.66, 0.745, 104],
        [-0.516, 0.962, 30],
        [-0.741, 1.29, 17],
        [-0.636, 1.636, 63],
        [-0.279, 1.711, 21],
        [-0.15, 1.5, 5],
      ],
    ],
    [
      1,
      [
        [-0.11, 0.61, 7],
        [-0.041, 1.014, 32],
        [0.137, 1.2, 97],
        [0.366, 1.38, 18],
        [0.258, 1.684, 71],
        [0.445, 1.916, 12],
        [0.865, 1.854, 108],
        [1.31, 2.106, 22],
        [1.28, 2.44, 2],
      ],
    ],
    [
      0,
      [
        [1.876, 0.477, 4],
        [1.905, 0.92, 84],
        [1.621, 1.288, 26],
        [1.554, 1.563, 51],
        [1.623, 1.91, 17],
        [1.942, 2.114, 113],
        [2.194, 2.07, 4],
      ],
    ],
    [
      2,
      [
        [-1.91, 0.99, 4],
        [-1.587, 1.376, 75],
        [-1.447, 1.159, 14],
        [-1.113, 1.235, 104],
        [-0.985, 1.711, 31],
        [-0.553, 1.998, 16],
        [-0.377, 2.308, 48],
        [-0.63, 2.434, 5],
      ],
    ],
    [
      1,
      [
        [-1.938, -0.136, 5],
        [-1.617, -0.22, 74],
        [-1.574, 0.32, 21],
        [-1.807, 0.498, 77],
        [-1.772, 0.619, 11],
        [-1.537, 0.951, 67],
        [-1.184, 0.91, 35],
        [-1.092, 1.55, 2],
      ],
    ],
    [
      0,
      [
        [-0.592, -0.742, 4],
        [-0.302, -1.074, 51],
        [0.129, -1.24, 96],
        [0.176, -1.54, 24],
        [-0.03, -1.823, 66],
        [0.025, -2.035, 14],
        [0.34, -2.18, 4],
      ],
    ],
    [
      0,
      [
        [1.36, -0.39, 6],
        [1.341, -0.708, 61],
        [1.573, -0.987, 23],
        [1.865, -0.92, 94],
        [2.251, -1.286, 21],
        [2.42, -1.47, 64],
        [2.611, -1.35, 4],
      ],
    ],
    [
      2,
      [
        [0.575, 0.486, 1],
        [0.728, 0.252, 18],
        [0.907, 0.174, 27],
        [1.133, 0.348, 15],
        [1.447, 0.34, 1],
      ],
    ],
    [
      0,
      [
        [0.91, 0.735, 1],
        [0.795, 0.815, 9],
        [0.828, 0.935, 34],
        [0.974, 0.967, 12],
        [1.25, 0.8, 2],
      ],
    ],
  ];
  function cubic(a, b, c, d, t) {
    return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  }
  return paths.map(([kind, knots], idx) => {
    const nodes = knots.map(([x, y, w]) => [W * (tall ? y : x), H * (tall ? x : y), w]);
    const p = [];
    let len = 0;
    for (let j = 0; j < nodes.length - 1; j++) {
      const [a, b, c, d] = [nodes[j - 1] || nodes[j], nodes[j], nodes[j + 1], nodes[j + 2] || nodes[j + 1]];
      const n = Math.ceil(Math.hypot(b[0] - c[0], b[1] - c[1]) / 7.5);
      for (let i = 0; i < n; i++) {
        const [x, y, w] = [0, 1, 2].map((s) => cubic(a[s], b[s], c[s], d[s], i / n));
        if (p.length) len += Math.hypot(x - p.at(-1).x, y - p.at(-1).y);
        p.push({ x, y, w: Math.max(3, w), s: len });
      }
    }
    for (let i = 0; i < p.length; i++) {
      const a = p[i - 1] || p[i],
        b = p[i + 1] || p[i],
        q = p[i],
        l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      q.nx = (a.y - b.y) / l;
      q.ny = (b.x - a.x) / l;
      q.t = q.s / len;
      q.w *= Math.min(1, 5 * q.t, 5 * (1 - q.t));
    }
    return { kind, idx, p, len };
  });
}
if (typeof module !== 'undefined') module.exports = riverAtlas;

// Arc-length-parametrized ribbons. Their knots and widths also define the
// space between the printed lines of poetry in pack.cjs.
const skyWeight = () => 1 - ease((cam.z - 0.43) / 0.64);
let currents = [],
  whirls = [];
function prepareSky() {
  currents = riverAtlas(MW, MH);
  const eddies = [
    [0.52, 0.41, 173, 0.13, 1.29],
    [1.248, 0.26, 258, 0.61, 1.72],
    [-0.745, 0.62, 290, -0.79, 0.88],
    [-0.64, 1.38, 126, -0.27, 1.52],
    [0.352, -0.636, 260, 0.85, 1.05],
    [1.384, -0.856, 134, 0.73, 1.91],
    [1.9, 1.85, 255, -0.29, 1.33],
    [0.248, 1.689, 344, -1.2, 0.81],
    [-1.643, 0.31, 184, 0.58, 1.67],
  ];
  for (const [i, [cx, cy, r, phi, turns]] of eddies.entries()) {
    const p = [],
      a = cos(phi),
      b = sin(phi);
    let len = 0;
    for (let j = 0; j <= 244; j++) {
      const t = j / 244,
        theta = turns * t * TAU + phi,
        rad = (0.068 + t ** 1.5) * r;
      const X = rad * cos(theta),
        Y = rad * sin(theta) * (0.65 + 0.12 * cos(phi * 4));
      const x = (portrait ? cy : cx) * MW + X * a - Y * b,
        y = (portrait ? cx : cy) * MH + X * b + Y * a;
      if (j) len += hypot(x - p.at(-1).x, y - p.at(-1).y);
      p.push({ x, y, w: r * (0.05 + 0.24 * t) * sin(t * PI), s: len, t });
    }
    for (let i = 0; i < p.length; i++) {
      const l = p[i - 1] || p[i],
        u = p[i + 1] || p[i],
        v = hypot(l.x - u.x, l.y - u.y) || 1;
      p[i].nx = (l.y - u.y) / v;
      p[i].ny = (u.x - l.x) / v;
    }
    currents.push({ kind: 3, idx: 20 + i, p, len });
  }
  for (const v of currents) {
    const { kind, idx, p } = v,
      roll = rng(9372 + idx * 1103);
    const count = [10, 19, 6, 11][kind];
    v.speed = (12.5 + roll() * 12.5) * (roll() > 0.27 ? 1 : -1);
    v.chunks = [];
    v.rays = [];
    for (let i = 0; i < p.length; i += 47) {
      const seg = p.slice(i, i + 48);
      if (seg.length < 2) continue;
      const l = min(...seg.map((q) => q.x - q.w * 2.9)) - 20,
        r = max(...seg.map((q) => q.x + q.w * 2.9)) + 20;
      const u = min(...seg.map((q) => q.y - q.w * 2.9)) - 20,
        d = max(...seg.map((q) => q.y + q.w * 2.9)) + 20;
      // At a distance the chord error for 2 steps may be a fraction
      // of a screen pixel. Only decimate gentle arcs and preserve every joint.
      const coarse = seg.every(
        (q, j) =>
          !j ||
          j === seg.length - 1 ||
          abs(2 * q.x - seg[j - 1].x - seg[j + 1].x) + abs(2 * q.y - seg[j - 1].y - seg[j + 1].y) < 1.65,
      );
      v.chunks.push({ l, r, u, d, i, n: seg.length, coarse });
    }
    for (let i = 0; i < count; i++) {
      const u = (i / (count - 1) - 0.5) * 2,
        offset = u * (0.35 + 0.64 * abs(u)),
        hero = i === Math.floor(count * 0.36) || i === Math.floor(count * 0.66);
      const ribbon = {
        hero,
        dots: i % 6 === 1 && !hero,
        w: hero ? 1.1 + roll() * 0.52 + (kind === 1 ? 0.37 : 0) : 0.77 + roll() * 0.29,
        phase: roll() * TAU,
        delay: roll() * 385,
      };
      const seq = (ribbon.seq = new Float32Array(p.length * 5));
      const phaseSin = (ribbon.sin = new Float32Array(p.length)),
        phaseCos = (ribbon.cos = new Float32Array(p.length));
      let nextSpeck = roll() * 18;
      for (let j = 0; j < p.length; j++) {
        const q = p[j],
          s = q.s,
          iv = j * 5;
        const phi = s * 0.007 - idx + ribbon.phase * 0.19;
        phaseSin[j] = sin(phi);
        phaseCos[j] = cos(phi);
        const shift =
          offset * (0.68 + 0.24 * cos(s * 0.005 + idx)) +
          sin(s * 0.0046 + idx + u * 0.83) * 0.24 +
          sin(s * 0.0025 - 2.73 * u) * 0.27;
        const taper = min(1, q.t * 10, (1 - q.t) * 10);
        const envelope = 0.5 + 0.5 * sin(s * 0.0069 - idx * 2.3);
        const fan =
          kind === 1 ? 0.94 + 0.85 * envelope : kind === 3 ? 1.07 : kind === 2 ? 0.46 + 1.43 * envelope : 1.36;
        const cross = sin(s * 0.009 + idx + u * 0.78) * u * (kind === 1 ? 0.42 : kind === 2 ? 0.66 : 0.35);
        const w = q.w * (shift * fan + cross);
        const accent = hero ? 0.77 : 0.22 + 0.2 * sin(1.4 * i + s * 0.012) ** 2;
        const fade = 0.17 + 0.83 * (0.5 + 0.5 * cos(s * (hero ? 0.0034 : 0.0096) + ribbon.phase + idx)) ** 0.64;
        seq[iv] = q.x + q.nx * w;
        seq[iv + 1] = q.y + q.ny * w;
        seq[iv + 2] = accent * taper * fade * [0.89, idx === 0 ? 1.16 : 1.04, 0.77, 0.86][kind];
        if (kind !== 1) {
          const breakAt = 0.5 + 0.5 * sin(s * 0.008 + idx * 5.12);
          seq[iv + 2] *= 0.12 + 0.88 * ease(breakAt * 1.57);
        }
        if (ribbon.dots) {
          if (s < nextSpeck) seq[iv + 2] = 0;
          else nextSpeck = s + 6 + roll() ** 2 * 21 + (roll() < 0.14 ? 66 : 0);
        }
        seq[iv + 3] = q.nx * (2 + q.w * 0.063);
        seq[iv + 4] = q.ny * (2 + q.w * 0.063);
      }
      v.rays.push(ribbon);
    }
  }
}
function drawSky(far) {
  const { dx, dy, xs, ys } = tide,
    xmax = dx + W / xs,
    ymax = dy + H / ys,
    unit = sqrt(xs * ys);
  const nowX = cam.x / MW,
    nowY = cam.y / MH;
  const old = tide.gain;
  tide.gain *= 0.84 + 0.16 * far;
  // Transform the camera into the oblique lattice. Test true stroke bounds
  // in each neighbouring copy instead of clipping paths on a cell boundary.
  for (const flow of currents) {
    const { idx, p, kind, rays, chunks, speed, len } = flow;
    const T = clock * 0.24,
      st = sin(T),
      ct = cos(T);
    const tone = kind === 3 ? 0.28 + 0.72 * far : 1;
    for (const c of chunks) {
      const U = nowX - ((c.r + c.l) * 0.5) / MW,
        V = nowY - ((c.u + c.d) * 0.5) / MH;
      const A = Math.round((3 * U + 2 * V) / 13),
        B = Math.round((-2 * U + 3 * V) / 13);
      for (let a = A - 1; a <= A + 1; a++)
        for (let b = B - 1; b <= B + 1; b++) {
          const xx = (3 * a - 2 * b) * MW,
            yy = (2 * a + 3 * b) * MH;
          if (c.r + xx < dx || c.l + xx > xmax || c.d + yy < dy || c.u + yy > ymax) continue;
          const ox = xx - dx,
            oy = yy - dy;
          const range = c.i + c.n;
          for (const r of rays) {
            const ar = r.seq,
              travel = clock * speed + r.delay,
              weight = r.w * (0.91 + 0.09 * min(2, unit));
            let n = 0;
            const step = far > 0.68 && c.coarse && !r.dots ? 2 : 1;
            for (let i = c.i; i < range; i = i === range - 1 ? range : min(i + step, range - 1)) {
              const next = min(i + step, range - 1);
              if (r.dots && r.seq[i * 5 + 2] === 0) continue;
              const k = i * 5,
                q = p[i],
                s = q.s;
              const oscillate = r.sin[i] * ct - r.cos[i] * st;
              const x = (ar[k] + ox + ar[k + 3] * oscillate) * xs,
                y = (ar[k + 1] + oy + ar[k + 4] * oscillate) * ys;
              if (x < -45 || x > W + 45 || y < -45 || y > H + 45) {
                if (n > 0) commitStroke();
                n = 0;
                continue;
              }
              const tau = mod(s - travel + 310, 620) - 310;
              const alpha =
                ar[k + 2] * tone * (0.88 + 0.15 * oscillate + 0.85 * max(0, 1 - abs(tau) / 77) ** 2);
              if (r.dots) {
                if (i < range - 1) bead(x, y, 0.84 + alpha * 2, alpha * 1.43);
              } else {
                draft(x, y, weight, alpha);
                n++;
              }
              if (r.hero && i < range - 1 && tau <= 0 && p[next].s - s + tau > 0 && q.t > 0.02 && q.t < 0.98) {
                const blend = -tau / (p[next].s - s);
                const X = x + (ar[next * 5] - ar[k]) * xs * blend,
                  Y = y + (ar[next * 5 + 1] - ar[k + 1]) * ys * blend;
                bead(X, Y, 1.4 + alpha, alpha * 1.88);
              }
            }
            if (n) commitStroke();
          }
          if (kind === 1 || kind === 0) {
            for (let j = c.i; j < range - 1; j++) {
              const q = p[j],
                o = p[j + 1];
              let t = mod(q.s - clock * speed * 1.7 + idx * 152, 1307);
              if (t + o.s - q.s < 1307 || q.t < 0.02 || q.t > 0.98 || q.w < 7) continue;
              const v = (1307 - t) / (o.s - q.s),
                x = (ox + mix(q.x, o.x, v)) * xs,
                y = (oy + mix(q.y, o.y, v)) * ys;
              if (x < -85 || y < -85 || x > W + 85 || y > H + 85) continue;
              const strength = min(1, (q.w - 7) / 23) * min(1, 11 * q.t, 11 * (1 - q.t));
              const turn = atan2(-q.nx * ys, q.ny * xs) + (speed > 0 ? 0 : PI);
              if (far < 0.99)
                swimmer(
                  x,
                  y,
                  turn,
                  clamp(unit ** 0.74, 0.45, 3.22),
                  clock * 3.78 + idx,
                  strength * (1 - far) * 0.88,
                );
              if (far > 0.02) {
                const size = far * strength;
                bead(x, y, 2.14, size);
                draft(x - 9, y, 0.7, 0);
                draft(x, y, 1.18, size);
                draft(x + 9, y, 0.7, 0);
                commitStroke();
                draft(x, y - 8, 0.7, 0);
                draft(x, y, 1.18, size);
                draft(x, y + 8, 0.7, 0);
                commitStroke();
              }
            }
          }
        }
    }
  }
  tide.gain = old;
}
