// The four inhabited shores share the joinery of the buildings. All coordinates
// below are in the drawing's own space, including the mirrored pine boughs.
/** @param {Knife} p @param {number} x @param {number} y @param {number} sx @param {number} sy @param {Action} draw */
function at(p, x, y, sx, sy, draw) {
  p.g.save();
  p.g.translate(x, y);
  p.g.scale(sx, sy);
  draw();
  p.g.restore();
}

/** @param {Knife} p @param {number[]} points @param {number} w */
function trace(p, points, w, a = 1, tone = 'ink') {
  p.line(points, w, tone, a, 0.1);
}

/** @param {number} n @param {(t:number)=>number[]} fn */
function contour(n, fn) {
  const points = [];
  for (let i = 0; i <= n; i++) points.push(...fn(i / n));
  return points;
}

/** @param {number[]} points */
function reversed(points) {
  const result = [];
  for (let j = points.length - 2; j >= 0; j -= 2) result.push(points[j], points[j + 1]);
  return result;
}

// The left edge of the bank and, where present, the approaching road dissolve
// into the transparent paper. The moon and the farther bank lie outside this cut.
/** @param {Knife} options */
function softenBank({ g }, road = false) {
  g.save();
  g.globalCompositeOperation = 'destination-out';
  /** @param {number} x @param {number} y @param {number} u @param {number} v @param {number} w @param {number} h */
  function fade(x, y, u, v, w, h) {
    const cut = g.createLinearGradient(x, y, u, v);
    cut.addColorStop(0, 'rgba(0,0,0,0)');
    cut.addColorStop(0.42, 'rgba(0,0,0,0.34)');
    cut.addColorStop(1, 'rgba(0,0,0,1)');
    g.fillStyle = cut;
    g.fillRect(x, y, w, h);
  }
  fade(95, 0, 28, 0, -95, 360);
  if (road) fade(0, 301, 0, 339, 375, 59);
  g.restore();
}

// A hipped roof seen slightly from the right. The tile ends follow the swept
// eaves. The arris turns back towards the ridge on the short face.
/** @param {Knife} p @param {boolean} crown */
function roof(p, crown) {
  const { line, wash, dot } = p;
  /** @param {number} t */
  const eave = (t) => [-83 + 130 * t, 4 * t - 1 - 10 * (2 * t - 1) ** 6];
  /** @param {number} t */
  const ridge = (t) => [-45 + 65 * t, -29 + 3 * t - 2.4 * (2 * t - 1) ** 4];
  /** @param {number} t */
  const hip = (t) => [47 + 39 * t, -7 - 11 * t + 5.8 * Math.sin(Math.PI * t)];
  const front = contour(24, eave), end = contour(12, hip);
  const back = [86, -18, 73, -16.1, 56, -17.2, 37, -21, 20, -28.4];
  const face = [...front, 38, -10, 28, -17, ...contour(14, t => ridge(1 - t)), -53, -22, -64, -15, -76, -12];
  wash(face, 'paper', 0.48);
  wash(face, 'jade', 0.16);
  wash([...end, ...back, 27, -17, 36, -11], 'blue', 0.22);
  wash([...front, ...end, ...contour(12, t => {
    const [x, y] = hip(1 - t);
    return [x - 3, y + 3.2];
  }), ...contour(20, t => {
    const [x, y] = eave(1 - t);
    return [x, y + 3.4];
  })], 'shade', 0.32);
  line(back, 1.35, 'ink', 0.85);
  line([-83, -11, -68, -14, -56, -21, -45, -31], 1.5);
  line([20, -28.4, 26, -18, 35, -11, 47, -7], 1.9);
  line([22, -27, 30, -17, 42, -10, 50, -8], 0.75, 'gold', 0.93);
  for (let j = 1; j < 37; j++) {
    const t = j / 37, [x, y] = ridge(t), [u, v] = eave(t);
    const gap = j % 6 === 2 ? 0.14 : 0;
    line([x + (u - x) * gap, y + 1 + gap * (v - y), 0.65 * x + 0.35 * u, y * 0.54 + v * 0.46, u, v - 0.4],
      j % 6 === 0 ? 1.28 : 0.71, j % 3 === 1 ? 'ink' : 'soft', 0.72);
    if (j % 2) dot(u, v + 0.55, 1, 0.76, 'ink', 0.82);
  }
  for (let j = 1; j < 12; j++) {
    const t = j / 12, [x, y] = hip(t);
    line([20 + 8 * t, -27 + 4 * t, 33 + t * 14, -15.2 - 4 * t, x, y], 0.84, 'soft', 0.78);
  }
  for (const row of [front, end]) {
    line(row, 2.35, 'ink', 0.98);
    line(row.map((v, i) => i % 2 ? v + 2.8 : v), 1.11, 'ink', 0.87);
  }
  line(contour(14, ridge), 2.4);
  line([-44, -28, -23, -25.8, 0, -24.9, 20, -25.8], 0.91);
  for (const [x, y, dir] of [[-82, -11, -1], [46, -7, 1], [85, -18, 1], [-45, -31, -1], [20, -28, 1]]) {
    at(p, x, y, dir, 1, () => {
      wash([-6, 0, 1, -2, 4, -7, 4, -2, 0, 1], 'ink', 0.69);
      line([-9, 0, -1, -0.6, 3, -4, 4.6, -8, 5, -4, 2, 0, -3, 2], 1.23);
      if (y > -20) {
        line([-6, 4.2, -7, 10.8], 0.82);
        trace(p, [-9, 12.5, -7, 9.3, -4.7, 12.5, -9, 12.5], 0.95, 0.89);
        dot(-7, 14, 0.86, 1.1, 'ink', 0.94);
      }
    });
  }
  if (crown) {
    line([-19, -28, -13, -31, -11, -35, -9, -31, -3, -27], 1.42);
    line([-11, -29, -11, -42], 1.38);
    dot(-11, -37, 2.4, 2.1);
    dot(-11, -41.5, 1.26, 1.6, 'gold');
  }
}

/** @param {Knife} p @param {number} x @param {number} y @param {number} u @param {number} v @param {number} count @param {number} h */
function balcony(p, x, y, u, v, count, h) {
  const { line, dot } = p;
  const posts = Math.max(2, Math.round(count * 0.66));
  for (const dy of [0, -h * 0.48, -h]) {
    line([x - 1.5, y + dy, (x + u) / 2, (y + v) / 2 + dy + 0.5, u + 1.4, v + dy],
      dy === 0 ? 1.57 : 0.96, dy !== -h && dy !== 0 ? 'soft' : 'ink', 0.83);
  }
  for (let j = 0; j <= posts; j++) {
    const t = j / posts, a = x + (u - x) * t, b = y + (v - y) * t;
    line([a, b + 1, a - 0.22, b - h - 1.5], 1.28, 'ink', 0.93);
    dot(a, b - h - 2, 1.05, 1.17, 'ink', 0.89);
  }
}

/** @param {Knife} p @param {number} x @param {number} y @param {number} scale @param {boolean} crown @param {boolean} rail */
function storey(p, x, y, scale, crown, rail) {
  at(p, x, y, scale, scale, () => {
    const { line, wash } = p;
    const facade = [-59, 0, 32, 3, 32, 38, -59, 35];
    const side = [32, 3, 64, -6, 64, 28, 32, 38];
    wash(facade, 'paper', 0.7, 0);
    wash(facade, 'clay', 0.085, 0);
    wash(side, 'paper', 0.85, 0);
    wash(side, 'jade', 0.18, 0);
    wash([-59, 0, 31, 1, 64, -7, 63, 4, 32, 13, -59, 10], 'shade', 0.2, 0);
    const posts = [-59, -42, -25, -2, 15, 32, 49, 64];
    /** @param {number} x */
    const offset = (x) => x <= 32 ? (x + 59) * 0.033 : 3 - (x - 32) * 0.305;
    for (let j = 0; j < posts.length; j++) {
      const a = posts[j], b = offset(a);
      line([a, b + 3, a - 0.3, b + 19, a + 0.1, b + 35], 2.2);
      line([a + 2.1, b + 8, a + 2.1, b + 33], 0.78, 'soft');
      trace(p, [a - 6.2, b + 4, a - 4, b + 8, a + 4, b + 8, a + 6, b + 4], 1.15);
      trace(p, [a - 3.7, b + 8.5, a - 1.8, b + 11, a + 2.4, b + 11, a + 4, b + 8], 1.07);
      if (j === posts.length - 1) break;
      const u = posts[j + 1], v = offset(u);
      if (j === 2) {
        wash([a + 3, b + 12, u - 2, v + 12, u - 2, v + 34, a + 3, b + 34], 'shade', 0.22, 0);
        line([a + 4, b + 30, a + 6, b + 16, u - 5, v + 15, u - 4, v + 33], 1.3, 'ink', 0.86, 0.09);
      } else {
        for (let k = 1; k < 5; k++) {
          const t = k / 5, m = a + t * (u - a), n = b + (v - b) * t;
          line([m, n + 13, m + 0.27, n + 27], 0.8, 'soft', 0.93);
        }
        trace(p, [a + 1, b + 19, u, v + 19], 0.82, 0.85);
        trace(p, [a + 1, b + 26, u, v + 26], 0.92);
      }
    }
    for (const d of [9, 12.2, 32, 35])
      trace(p, [-61, d, 32, d + 3, 65, d - 6.4], d === 35 ? 1.88 : 1.15);
    if (rail) {
      wash([-68, 36, 36, 39, 71, 28, 71, 34, 36, 45, -68, 42], 'shade', 0.24, 0);
      balcony(p, -68, 36, 36, 39, 10, 7.6);
      balcony(p, 36, 39, 71, 28, 4, 7.6);
      trace(p, [-70, 41, 36, 44.5, 72, 33], 1.6);
    }
    roof(p, crown);
  });
}

// In each spray the needles radiate from two or three knots, leaving sky
// between clusters and showing the lower outline of the crooked branch.
/** @param {Knife} p @param {number} x @param {number} y @param {number} w @param {number} rise */
function spray(p, x, y, w, rise) {
  const { line, wash, random } = p;
  const hand = x < 0 ? -1 : 1, fall = (random() - 0.64) * rise;
  const forks = [[-0.42, 0.47], [-0.24, -0.33], [-0.09, 0.29], [0.15, -0.68], [0.34, 0.12], [0.5, -0.2]];
  line([x - hand * w * 0.43, y + fall, x - hand * w * 0.19, y + 2.7, x, y + 0.4,
    x + hand * w * 0.27, y - 0.76, x + hand * w * 0.41, y - fall], 1.53, 'ink', 0.89, 0.45);
  for (const [s, t] of forks) {
    const u = x + (s + (random() - 0.5) * 0.17) * w * hand;
    const v = y + t * rise * 0.52 - s * fall + (random() - 0.5) * 3;
    const size = rise * (0.53 + random() * 0.47);
    const tip = u + hand * size * (s + 0.2);
    line([x, y + 1.2, u - hand * (3 + s), v + 2.5, u, v, tip, v - size * 0.62], 1.34, 'ink', 0.9, 0.36);
    wash([u - size, v - 0.6, u - size * 0.41, v - size * 0.45, tip, v - size * 0.84,
      u + size * 0.79, v - size * 0.57, u + size, v - 1.4, u + 0.4, v + 1.4], 'jade', 0.21, 0.26);
    for (let j = 0; j < 9; j++) {
      const a = (j - 1.1 + random()) * Math.PI / 8.1, r = size * (0.47 + 0.68 * random());
      const dx = (Math.cos(a) + s * 0.58) * r * hand * 1.24, dy = -Math.sin(a) * r;
      line([u, v, u + dx * 0.54, v + dy * 0.38 + 0.8, u + dx, v + dy], 0.76 + random() * 0.73,
        j % 3 === 0 ? 'soft' : 'ink', 0.65 + 0.32 * random());
    }
  }
}

/** @param {Knife} p @param {number} x @param {number} y @param {number} scale */
function pine(p, x, y, scale, dir = 1) {
  at(p, x, y, scale * dir, scale, () => {
    const { wash, line } = p;
    const bole = [-12, 0, -4, -7, -3, -23, -11, -40, -13, -49, -9, -62, 1, -73, 6, -84,
      1, -102, 5, -100, 11, -85, 7, -73, -3, -60, -6, -48, 2, -30, 4, -15, 4, -7, 12, 0];
    wash(bole, 'clay', 0.2);
    line(bole, 1.9, 'ink', 0.96, 0.49);
    line([-6, -1, -1, -12, -1, -24, -8, -42, -10, -53, -5, -64], 1.02);
    line([2, -4, 1, -16, -2, -30, -6, -37], 0.9, 'soft');
    line([-8, -49, -4, -60, 3, -68, 8, -82, 7, -89], 0.91, 'ink', 0.79);
    line([-18, 3, -5, -2, 2, -4, 8, -1, 17, 1], 1.34);
    /** @type {[number[],number,number,number,number][]} */
    const limbs = [
      [[-3, -33, 2, -44, 14, -53, 28, -52, 38, -58, 43, -65], 43, -65, 34, 9.2],
      [[-9, -46, -21, -50, -27, -47, -35, -53], -35, -53, 19, 7.5],
      [[-5, -64, -17, -71, -29, -69, -37, -73, -43, -81], -39, -80, 32, 11],
      [[5, -73, 19, -77, 25, -84, 32, -86], 34, -86, 23, 8.8],
      [[6, -84, -5, -90, -13, -89, -21, -95], -22, -95, 17, 8],
      [[2, -99, 6, -107, 20, -110], 15, -110, 40, 11],
    ];
    for (const [branch, u, v, w, r] of limbs) {
      line(branch, 2.52, 'ink', 0.99, 0.4);
      line(branch.map((n, i) => i % 2 ? n + 1.8 * (1 - i / branch.length) : n), 1.04);
      const a = Math.sign(u);
      line([branch[2], branch[3], u - 10 * a, v + 5, u - 6 * a, v - 1], 1.34);
      spray(p, u, v, w, r);
    }
    line([13, -52, 15, -60, 11, -65, 14, -70], 1.4);
    line([-22, -54, -27, -49, -34, -49], 1.33);
    line([1, -19, 8, -29, 15, -33, 19, -42, 26, -46], 1.6);
    spray(p, 29, -46, 21, 6.3);
    line([-11, -68, -18, -67, -23, -61, -32, -61], 1.43, 'ink', 0.83, 0.24);
    spray(p, -33, -62, 16, 5.6);
    line([9, -77, 13, -88, 24, -95, 27, -104], 1.36);
    line([-7, -35, -13, -30, -18, -34, -24, -32], 1.64, 'ink', 0.92, 0.22);
    line([-15, -32, -19, -37, -21, -38], 1.11);
  });
}

/** @param {Knife} p @param {number} x @param {number} y @param {number} size */
function rushes(p, x, y, size, dir = 1) {
  const { random, line } = p;
  for (let j = 0; j < 11; j++) {
    const a = (j - 4) / 6, h = size * (0.45 + 0.55 * random());
    const u = x + dir * size * a * 0.55, lean = a * dir * size * 0.56;
    line([u, y + random() * 1.8, u + lean * 0.3, y - h * 0.62, u + lean, y - h * (1 - a * a * 0.36)],
      0.6 + random() * 0.68, j % 3 ? 'ink' : 'jade', 0.77);
  }
}

// Moss follows the top of a broken ledge, with longer dry strokes underneath.
/** @param {Knife} p @param {number} x @param {number} y @param {number} length @param {number} dy */
function ledge(p, x, y, length, dy, dir = 1) {
  const { random, line, wash } = p;
  const crest = [x, y];
  for (let i = 1; i <= 6; i++) {
    const u = i / 6;
    crest.push(x + length * u, y + dy * u + random() * 2.7 - 1.3);
  }
  wash([...crest, x + length - dir * 9, y + dy + 7, x - dir * 5, y + 4], 'blue', 0.095, 0.26);
  line(crest, 1.2, 'ink', 0.76, 0.31);
  for (let i = 0; i < 6; i++) {
    const u = crest[i * 2], v = crest[i * 2 + 1];
    const w = (2.8 + 6.2 * random()) * dir, h = 3.6 + random() * 7;
    line([u, v + 1, u - 0.28 * w, v + h * 0.5, u - w, v + h], random() * 0.64 + 0.62, 'soft', 0.76);
    if (i % 3 === 0) {
      line([u + 2, v, u + 3 - w * 0.5, v + h * 0.4, u + 2 - w, v + h * 1.26], 0.72, 'soft', 0.82);
      continue;
    }
    for (let j = 0; j < 3; j++) {
      const a = u + j * 1.66 - 1, b = v - 0.53 * j - random() * 1.56;
      line([a, b + 1, a + 1.4, b, a + random() * 4.3 + 1, b + 0.8], 1 + random() * 0.69,
        j === 1 ? 'jade' : 'ink', 0.52 + random() * 0.31);
    }
  }
}

/** @param {Knife} p @param {number} x @param {number} y @param {number} size */
function outcrop(p, x, y, size, dir = 1) {
  at(p, x, y, size * dir, size, () => {
    const { wash, line } = p;
    const rock = [-24, 0, -18, -5, -14, -13, -4, -16, 4, -14, 11, -7, 19, -5, 24, -1];
    wash(rock, 'paper', 0.6, 0.28);
    wash(rock, 'jade', 0.15, 0.28);
    wash([-15, -1, -6, -6, -4, -13, 2, -14, 9, -6, 17, -2], 'blue', 0.13);
    line(rock, 1.35, 'ink', 0.87, 0.3);
    line([-22, 0, -10, 1, 1, -0.5, 25, -1], 1.05, 'soft');
    line([-15, -11, -8, -10, -5, -13, 3, -14], 1.07);
    line([-12, -1, -6, -6, -6, -10], 0.93);
    line([-5, -2, 0, -6, 1, -12], 0.84, 'soft');
    line([2, -2, 5, -5, 6, -8], 0.84, 'soft');
  });
}

/** @param {Knife} p */
export function tower(p) {
  const { wash, line } = p;
  const bank = [24, 283, 41, 277, 56, 275, 64, 267, 71, 259, 89, 239, 124, 224, 171, 215, 229, 218,
    254, 233, 265, 246, 286, 250, 296, 266, 310, 268, 319, 276, 341, 278, 360, 284];
  const foot = [285, 286, 226, 283, 206, 286, 162, 286, 115, 292, 93, 289, 59, 291, 26, 287];
  wash([...bank, ...foot], 'paper', 0.92);
  wash([...bank, ...foot], 'jade', 0.11);
  wash([62, 272, 93, 251, 128, 243, 172, 230, 212, 232, 198, 248, 201, 261, 174, 280, 89, 286], 'blue', 0.093);
  wash([88, 263, 124, 227, 160, 225, 148, 237, 121, 241, 114, 260, 98, 269], 'shade', 0.13, 0.28);
  wash([109, 281, 128, 261, 150, 255, 164, 243, 171, 248, 151, 268, 133, 274], 'paper', 0.48, 0.28);
  wash([169, 267, 185, 232, 207, 229, 197, 251, 189, 251, 184, 262], 'jade', 0.16, 0.36);
  wash([211, 246, 223, 236, 234, 245, 220, 250, 216, 265, 201, 274], 'blue', 0.14, 0.29);
  wash([192, 280, 213, 257, 225, 224, 245, 232, 268, 252, 310, 278], 'clay', 0.105);
  line(bank, 1.5, 'ink', 0.87, 0.44);
  line([32, 282, 66, 270, 79, 255, 103, 255, 117, 249, 132, 236, 158, 234, 182, 226], 1.1, 'ink', 0.78);
  line([49, 282, 71, 278, 85, 265, 102, 262, 115, 257, 133, 258, 160, 247, 161, 242], 1.26, 'ink', 0.77, 0.38);
  line([110, 287, 133, 280, 147, 275, 158, 262, 177, 257, 194, 245, 201, 232], 1.28, 'ink', 0.8, 0.35);
  line([169, 278, 175, 269, 194, 266, 202, 257, 211, 251, 215, 235], 1.24);
  /** @type {[number,number,number,number,number?][]} */
  const ledges = [[57, 277, 20, -4], [93, 264, 26, -5], [112, 244, 21, -8], [118, 275, 23, -9],
    [145, 241, 21, -5], [177, 256, 16, -5], [185, 236, 24, -6], [192, 274, 23, -5],
    [243, 231, 14, 7, -1], [261, 255, 22, 4, -1], [304, 273, 15, 3, -1]];
  for (const args of ledges) ledge(p, ...args);
  for (const [x, y, d, h] of [[86, 259, -16, 20], [136, 241, -20, 19], [166, 237, -16, 20],
    [185, 249, -22, 20], [212, 256, -19, 24], [258, 248, -4, 22], [290, 259, 9, 15]]) {
    for (let j = 0; j < 4; j++) {
      const u = x + j * 3.3 + p.random() * 1.4, v = y - j * 0.6 + p.random() * 5;
      line([u, v, u + d * 0.43 - j, v + 0.31 * h, u + d * 0.62 - j, v + 0.72 * h,
        u + d - j, v + h + 4 * Math.sin(j)], 0.78 + (j === 0 ? 0.5 : 0), 'soft', 0.87);
    }
  }
  // The stairs change direction on the small landing above the water.
  wash([205, 226, 219, 225, 257, 246, 248, 253, 281, 275, 262, 276, 227, 253, 237, 247], 'paper', 0.8, 0);
  for (const [x, y, u, v, n] of [[204, 226, 239, 247, 7], [228, 253, 262, 276, 8]]) {
    for (let i = 0; i <= n; i++) {
      const a = x + (u - x) * i / n, b = y + (v - y) * i / n + p.random() * 0.93;
      const width = 14.1 + 2.5 * p.random();
      trace(p, [a, b, a + width, b - 1.2, a + width, b + 1.2], 1.12, 0.79);
    }
  }
  trace(p, [205, 226, 238, 247, 227, 253, 261, 276], 1.38);
  trace(p, [219, 225, 257, 246, 248, 253, 280, 275], 1.36);
  pine(p, 277, 254, 0.61, -1);
  // Stone plinth and a narrow side terrace.
  const base = [105, 210, 217, 214, 252, 203, 255, 218, 218, 229, 103, 225];
  wash(base, 'paper', 0.87, 0);
  wash(base, 'clay', 0.12, 0);
  trace(p, base, 1.5);
  trace(p, [104, 214, 217, 218, 254, 206], 1.25);
  trace(p, [104, 217, 217, 221, 254, 209], 0.92);
  trace(p, [217, 216, 218, 229], 1.38);
  for (let j = 0; j < 9; j++) {
    const x = 111 + j * 12.1, y = 217.5 + j * 0.44;
    trace(p, [x, y + 0.5, x - 1, y + 3.9, x + 9, y + 4.3], 0.83, 0.85, 'soft');
    line([x + 5, y + 4.1, x + 5, y + 7.9], 0.78, 'soft');
  }
  storey(p, 180, 177, 1.01, false, false);
  storey(p, 180, 130, 0.9, false, true);
  storey(p, 180, 88, 0.78, true, true);
  balcony(p, 99, 215, 215, 219, 11, 7.5);
  balcony(p, 215, 219, 258, 205, 5, 7.5);
  at(p, 86, 260, 0.92, 1.09, () => pine(p, 0, 0, 1));
  rushes(p, 75, 261, 12, -1);
  rushes(p, 105, 259, 9);
  rushes(p, 126, 282, 11, -1);
  rushes(p, 161, 236, 7);
  rushes(p, 195, 276, 8, -1);
  rushes(p, 229, 277, 10);
  rushes(p, 303, 276, 12);
  outcrop(p, 71, 287, 0.62);
  outcrop(p, 96, 291, 0.78, -1);
  outcrop(p, 119, 288, 0.42);
  outcrop(p, 163, 285, 0.95);
  outcrop(p, 139, 288, 0.56, -1);
  outcrop(p, 209, 284, 0.6);
  outcrop(p, 230, 284, 0.44, -1);
  outcrop(p, 297, 281, 0.84, -1);
  outcrop(p, 326, 283, 0.5);
  line([23, 291, 94, 289, 120, 291, 148, 290, 184, 286, 212, 287, 243, 282, 292, 284, 343, 285, 379, 284],
    1.32, 'ink', 0.79);
  line([120, 294, 164, 292, 216, 293, 255, 290], 0.9, 'soft');
  softenBank(p);
}

/** @param {Knife} p @param {number} x @param {number} y @param {number} u @param {number} v @param {number} count */
function curtainWall(p, x, y, u, v, count) {
  const { line, wash } = p;
  const crest = [x, y];
  const dx = (u - x) / count, dy = (v - y) / count;
  for (let i = 0; i < count; i++) {
    const a = x + i * dx, b = y + i * dy;
    const h = 5.6 - 2 * i / count;
    crest.push(a, b - h, a + dx * 0.57, b - h + dy * 0.57, a + dx * 0.57, b + dy * 0.57, a + dx, b + dy);
  }
  const foot = [u + 4, v + 23, u - dx * 2, v + 23, x + dx * count * 0.64, v + 27, x, y + 48];
  wash([...crest, ...foot], 'paper', 0.58, 0);
  wash([...crest, ...foot], 'clay', 0.115, 0);
  line(foot, 0.99, 'soft', 0.84);
  line([u, v - 0.9, u + 4, v + 23], 1.03, 'soft');
  trace(p, crest, 1.13, 0.88);
  trace(p, [x, y + 3.2, u, v + 3.2], 1.04, 0.83);
  for (let i = 0; i < count; i++) {
    const a = x + i * dx, b = y + i * dy, h = 1 - i / count;
    line([a, b + 8, a + dx * 0.82, b + dy * 0.74 + 8], 0.85, 'soft', 0.87);
    if (i % 3 !== 0) line([a + dx * 0.3, b + 14, a + 1.92 * dx, b + 14 + 1.5 * dy], 0.86, 'soft', 0.86);
    if (i % 2) line([a + dx * 0.5, b + 19, a + dx * 0.55, b + 27 + h * 4], 0.72, 'soft', 0.68);
  }
}

/** @param {Knife} p @param {number} x @param {number} y @param {number} s */
function pennant(p, x, y, s) {
  at(p, x, y, s, s, () => {
    const { line, wash, dot } = p;
    line([0, 3, -1, -35], 1.58);
    dot(-1, -35, 1.45, 1.66);
    const silk = [-1, -32, 8, -34, 22, -30, 34, -31, 23, -27.4, 30, -24, 21, -24, 9, -28, 0, -26];
    wash(silk, 'pink', 0.26, 0.52);
    line(silk, 1.03, 'ink', 0.87, 0.56);
    line([0, -30, 8, -31.5, 16, -29, 23, -28], 0.82, 'gold', 0.9);
  });
}

/** @param {Knife} p @param {number} x @param {number} y @param {number} s @param {boolean} bay */
function rider(p, x, y, s, bay) {
  at(p, x, y, s, s, () => {
    const { wash, line, dot } = p;
    // The far legs and tail are clear of the raised forehoof.
    const far = bay ? [-10, -18, -12, -9, -18, -3, -17, -1, -20, -1, -21, -4, -15, -11, -16, -20]
      : [-11, -19, -9, -11, -3, -3, 0, -1, -5, -1, -12, -9, -16, -20];
    wash(far, 'shade', 0.25);
    line(far, 1.24, 'ink', 0.98, 0.14);
    trace(p, [8, -19, 9, -10, 6, -2, 10, -1, 9, -3, 13, -11, 13, -19], 1.54);
    const tail = [-16, -29, -23, -29, -30, -22, -34, -22, -27, -19, -21, -24, -26, -16, -31, -13,
      -24, -14, -17, -22];
    wash(tail, 'ink', 0.74);
    line(tail, 1.3);
    const flank = [-17, -18, -20, -23, -18, -30, -12, -32, 0, -30, 8, -33, 13, -41,
      17, -45, 20, -44, 21, -48, 23, -43, 26, -42, 31, -35, 30, -32, 27, -32, 23, -35, 19, -35,
      18, -26, 16, -20, 23, -15, 21, -7, 18, -7, 20, -13, 14, -15, 10, -18, 1, -16, -7, -18,
      -12, -13, -15, -9, -13, -3, -10, -1, -15, -1, -18, -9, -16, -15, -17, -18];
    wash(flank, 'paper', 0.93, 0.45);
    wash(flank, bay ? 'clay' : 'blue', bay ? 0.23 : 0.08, 0.45);
    line(flank, 1.62, 'ink', 1, 0.45);
    line([8, -32, 13, -42, 17, -45, 21, -44], 3.2);
    line([15, -39, 11, -35, 10, -28], 1.14);
    dot(24.2, -40.5, 0.99, 0.93);
    line([26, -40, 24, -35, 16, -33, 8, -37], 1.3);
    line([29, -37, 26, -33, 17, -30, 10, -36], 0.99);
    line([-13, -30, -8, -23, 3, -22, 7, -30], 1.48);
    wash([-13, -31, -8, -25, 4, -25, 7, -31], 'pink', 0.5);
    const coat = [-4, -51, -9, -47, -9, -40, -12, -35, -20, -32, -13, -30, -5, -31,
      2, -27, 1, -21, 5, -20, 6, -30, 2, -33, 3, -38, 9, -35, 12, -39, 6, -42, 2, -49];
    wash(coat, 'ink', 0.94, 0.42);
    line(coat, 1.24, 'ink', 1, 0.42);
    line([-7, -47, -5, -42, 2, -39, 6, -40], 1.04, 'paper', 0.92);
    line([-8, -35, 0, -36, 4, -34], 1.02, 'gold');
    dot(-1, -54, 3.76, 4.7, 'ink');
    wash([-11, -55, -3, -62, 0, -62, 6, -56, 9, -55, -1, -56], 'ink', 1, 0.15);
    line([-12, -55, -3, -57, 9, -55], 1.5);
    line([-5, -53, -12, -53, -17, -50, -24, -51], 1.51);
    line([-21, 1, -11, 0, 3, 2, 17, 1, 25, 2], 1.03, 'soft', 0.85);
  });
}

/** @param {Knife} p */
export function gate(p) {
  const { line, wash } = p;
  curtainWall(p, 129, 178, 42, 191, 9);
  curtainWall(p, 229, 176, 366, 209, 15);
  wash([235, 220, 278, 224, 324, 234, 366, 232, 381, 235, 354, 242, 296, 241, 254, 233], 'blue', 0.095);
  line([239, 221, 272, 223, 306, 230, 326, 232, 357, 231, 381, 235], 1.09, 'soft');
  line([281, 228, 308, 236, 348, 238, 387, 237], 0.84, 'soft');
  rushes(p, 323, 234, 7);
  outcrop(p, 299, 232, 0.48);
  const foundation = [120, 217, 128, 159, 230, 160, 237, 219];
  wash(foundation, 'paper', 0.98, 0);
  wash(foundation, 'clay', 0.13, 0);
  trace(p, foundation, 1.68);
  trace(p, [229, 160, 245, 156, 251, 216, 237, 219], 1.16);
  wash([229, 160, 245, 156, 251, 216, 237, 219], 'jade', 0.17, 0);
  trace(p, [125, 164, 230, 165, 246, 161], 1.68);
  trace(p, [124, 168, 231, 169, 246, 165], 0.97);
  /** @param {number} r */
  const arch = (r) => [178 - r, 220, ...contour(20, t => [178 - r * Math.cos(Math.PI * t), 196 - r * Math.sin(Math.PI * t)]), 178 + r, 220];
  wash(arch(14), 'shade', 0.25);
  wash([168, 218, 168, 200, 170, 194, 179, 191, 187, 198, 188, 217], 'paper', 0.83);
  line(arch(14), 2);
  line(arch(18), 1.03);
  line([168, 219, 168, 201, 170, 194, 177, 190, 185, 192, 191, 198], 1.38);
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI * i / 8, c = Math.cos(a), s = Math.sin(a);
    line([178 + 14 * c, 196 - 14 * s, 178 + 18 * c, 196 - 18 * s], 1.03);
  }
  for (const x of [129, 201]) {
    for (let i = 0; i < 6; i++) {
      const a = x + (i % 3) * 4, b = 174 + i * 6;
      trace(p, [a, b, a + 10, b, a + 10, b + 4], 0.79, 0.75, 'soft');
      if (i % 2) trace(p, [a + 13, b, a + 22, b], 0.9, 0.88, 'soft');
    }
  }
  pennant(p, 128, 164, 0.94);
  pennant(p, 240, 161, 1.05);
  storey(p, 185, 128, 0.92, false, false);
  storey(p, 185, 90, 0.76, false, true);
  const bank = [25, 246, 58, 226, 96, 218, 125, 212, 163, 218, 193, 218, 233, 221, 266, 228,
    284, 242, 313, 247, 321, 257, 352, 266, 382, 269];
  wash([...bank, 271, 274, 207, 273, 136, 294, 117, 316, 58, 308], 'paper', 0.88);
  wash([...bank, 302, 273, 218, 268, 135, 286, 78, 309, 44, 292], 'jade', 0.13);
  line(bank, 1.44, 'ink', 0.85);
  line([62, 242, 110, 224, 136, 221, 156, 224], 1.08, 'soft');
  line([215, 228, 244, 234, 264, 245, 292, 246, 314, 261, 356, 264], 1.17, 'soft');
  line([188, 257, 220, 252, 247, 255, 263, 263, 296, 269, 350, 269, 390, 271], 1.4, 'ink', 0.82);
  for (const [x, y, dx] of [[85, 253, -28], [131, 229, -24], [264, 233, 7], [290, 249, 11]]) {
    for (let i = 0; i < 7; i++) {
      const a = x + i * 3.6 + p.random() * 1.5, b = y + i * 0.6 + p.random() * 4;
      line([a, b, a + dx * 0.5 - 2, b + 8 + i, a + dx, b + 17 + 6 * p.random()], 0.94, 'soft', 0.84);
    }
  }
  const near = [165, 216, 182, 229, 160, 242, 123, 256, 112, 269, 130, 282, 180, 304, 225, 328, 252, 342];
  const far = [190, 216, 202, 230, 186, 244, 153, 260, 151, 266, 174, 277, 231, 296, 281, 316, 348, 333];
  wash([...near, ...reversed(far)], 'paper', 0.95);
  wash([...near, 277, 337, 196, 302, 143, 277, 127, 267, 166, 245, 191, 230], 'clay', 0.085);
  line(near, 1.56, 'ink', 0.93);
  line(far, 1.24, 'ink', 0.91);
  line([174, 222, 187, 230, 164, 244, 133, 259], 0.84, 'soft');
  line([124, 275, 163, 293, 193, 307, 246, 334], 0.87, 'soft');
  line([178, 281, 216, 295, 257, 311, 325, 331], 0.86, 'soft');
  pine(p, 82, 278, 1.11, 1);
  rushes(p, 96, 290, 15, -1);
  rushes(p, 144, 295, 9, -1);
  rushes(p, 263, 262, 11);
  rushes(p, 311, 266, 9);
  outcrop(p, 82, 298, 0.84, -1);
  outcrop(p, 121, 304, 0.62);
  outcrop(p, 281, 269, 0.78);
  rider(p, 153, 279, 0.53, true);
  rider(p, 224, 309, 0.79, false);
  softenBank(p, true);
}

// A white garden wall with stepped fire gables and a circular lattice light.
/** @param {Knife} p */
function court(p) {
  const { line, wash, dot } = p;
  const cap = [23, 194, 89, 184, 89, 174, 106, 173, 106, 161, 119, 160,
    119, 149, 136, 147, 137, 160, 157, 158, 157, 170, 178, 168, 178, 183, 208, 186];
  wash([...cap, 208, 242, 112, 257, 26, 250], 'paper', 0.89, 0.06);
  wash([...cap, 208, 242, 112, 257, 26, 250], 'clay', 0.08, 0.06);
  wash([30, 197, 87, 187, 78, 191, 69, 194, 58, 195, 44, 200], 'jade', 0.14);
  trace(p, cap, 2.2);
  trace(p, cap.map((a, i) => i % 2 ? a + 3 : a + 0.8), 1.12);
  for (let i = 0; i < cap.length - 2; i += 4) {
    const [x, y, u, v] = cap.slice(i, i + 4);
    const n = Math.ceil((u - x) / 3);
    line([x - 4, y - 3, x, y, u, v, u + 3, v - 3], 1.65, 'ink', 0.87, 0.23);
    for (let k = 0; k < n; k++) {
      const a = x + (u - x) * k / n, b = y + (v - y) * k / n;
      line([a - 0.3, b, a + 0.6, b + 3.1], 0.93);
    }
  }
  trace(p, [209, 186, 208, 245, 171, 247], 1.34);
  line([45, 244, 90, 246, 138, 240, 207, 236], 1.04, 'soft');
  line([59, 248, 90, 249, 137, 244, 208, 240], 1.16, 'ink', 0.87);
  line([36, 244, 53, 236, 59, 222, 66, 216, 67, 204], 1.5, 'ink', 0.78, 0.51);
  line([54, 234, 53, 225, 47, 217, 38, 213], 1.12);
  line([52, 234, 63, 231, 69, 223, 81, 217], 1.22);
  for (const [a, b] of [[43, 215], [48, 218], [65, 214], [68, 208], [72, 220], [80, 217], [62, 231]]) {
    for (let j = 0; j < 5; j++) {
      const angle = j * 2 * Math.PI / 5;
      const u = a + 4.5 * Math.sin(angle), v = b + 4.2 * Math.cos(angle);
      wash([a, b, u + 1.3, v + 1.3, u, v, u - 1.2, v + 1], j % 2 ? 'pink' : 'jade', 0.38);
      line([a, b, u, v], 0.8, 'ink', 0.66);
    }
  }
  for (const [a, b] of [[116, 188], [125, 181], [126, 229], [179, 226], [188, 221], [138, 235]]) {
    trace(p, [a, b, a + 7, b - 0.7, a + 7.1, b + 3], 0.77, 0.65, 'soft');
    line([a + 4, b + 3, a + 13, b + 2.6], 0.66, 'soft', 0.68);
  }
  const x = 151, y = 209;
  for (const r of [18.3, 15.5]) {
    const ring = contour(40, t => [x + r * Math.cos(t * Math.PI * 2), y + r * Math.sin(t * Math.PI * 2)]);
    if (r < 18) wash(ring, 'jade', 0.15);
    line(ring, r < 18 ? 1.16 : 1.56);
  }
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const petal = contour(10, t => {
      const r = 3.6 + Math.sin(Math.PI * t) * 10.5, theta = a + (t - 0.5) * Math.PI / 4;
      return [x + r * Math.cos(theta), y + r * Math.sin(theta)];
    });
    line(petal, 1.17);
    const b = a + Math.PI / 8;
    line([x + 7 * Math.cos(b), y + 7 * Math.sin(b), x + 15 * Math.cos(b), y + 15 * Math.sin(b)], 1.1);
  }
  dot(x, y, 2.3, 2.3, 'ink', 0.82);
  if (p.lit) {
    line([182, 187, 182, 197], 1.02);
    wash([179, 197, 185, 197, 187, 202, 185, 207, 179, 207, 177, 202], 'pink', 0.25);
    line([179, 197, 185, 197, 187, 202, 185, 207, 179, 207, 177, 202, 179, 197], 0.88);
    line([182, 207, 182, 212], 0.98);
    p.lamp(182, 202);
  }
}

/** @param {Knife} p */
function willow(p) {
  const { line, wash, random } = p;
  const trunk = [92, 251, 98, 235, 95, 216, 87, 194, 86, 181, 96, 161, 112, 143,
    115, 134, 109, 124, 100, 117, 111, 120, 121, 132, 119, 146,
    104, 165, 98, 183, 103, 203, 111, 221, 111, 239, 119, 249];
  wash(trunk, 'paper', 0.95);
  wash(trunk, 'clay', 0.19);
  line(trunk, 1.78, 'ink', 0.96, 0.49);
  line([85, 252, 96, 248, 103, 237, 102, 218, 94, 196, 91, 182, 98, 165], 1.31);
  line([122, 250, 109, 243, 106, 222, 99, 207, 96, 193, 97, 178], 0.98);
  line([112, 148, 123, 126, 149, 114, 166, 111, 179, 99, 203, 95, 219, 103], 2.71);
  line([111, 157, 127, 131, 150, 117, 169, 113, 181, 102], 1.17);
  line([90, 180, 84, 163, 81, 137, 70, 125, 58, 120, 44, 129], 2.24);
  line([95, 166, 87, 152, 84, 134, 83, 113, 99, 95, 111, 88], 1.46);
  line([118, 133, 123, 110, 142, 86, 165, 77, 191, 83], 1.53);
  line([137, 123, 151, 109, 164, 88, 179, 79, 203, 76, 217, 82], 1.46);
  line([142, 121, 163, 119, 188, 113, 218, 117, 234, 125], 1.21);
  // Each main branch carries a group of whips. The breeze bends their tips
  // back towards the bridge without aligning the ends into a curtain.
  for (const [x, y, dx, dy, n] of [[64, 121, -20, 66, 5], [84, 119, -15, 82, 5], [102, 94, 12, 43, 5],
    [157, 80, -16, 67, 5], [186, 79, 24, 84, 6], [204, 97, 27, 67, 5], [188, 113, -13, 46, 4], [225, 119, 21, 72, 5]]) {
    for (let i = 0; i < n; i++) {
      const spread = (i - n * 0.5) * 4.5, h = dy * (0.49 + random() * 0.63);
      /** @param {number} t */
      const stem = (t) => [x + (dx + spread) * (1 - (1 - t) ** 3) + 4 * Math.sin(t * 6 + i) * t,
        y - 5 * Math.sin(t * 4) + h * t ** 1.6 + spread * 0.12];
      line(contour(12, stem), 0.72 + random() * 0.45, i % 2 ? 'ink' : 'soft', 0.86);
      for (let j = 0; j < 7; j++) {
        const [u, v] = stem(0.17 + j * 0.114 + random() * 0.075);
        const d = (j % 2 ? -1 : 1) * (1.6 + random() * 3.2), r = 4 + random() * 6;
        wash([u, v, u + d, v + r * 0.44, u + d * 1.16, v + r, u + 0.48 * d, v + 0.55 * r],
          j % 2 ? 'jade' : 'ink', 0.45, 0.53);
      }
    }
  }
}

/** @param {Knife} p */
function bridge(p) {
  const { wash, line, dot } = p;
  /** @param {number} x */
  const deck = x => 277 - 56 * Math.cos(Math.PI * x / 232) ** 2;
  /** @param {number} d */
  const edge = (d, dx = 0) => contour(48, t => {
    const x = (t - 0.5) * 232;
    return [x + dx, deck(x) + d];
  });
  /** @param {number} r */
  const arch = (r, x = 0, y = 0) => contour(40, t => [x + r * Math.cos(Math.PI * t), 284 + y - r * Math.sin(Math.PI * t)]);
  const stone = [...edge(0), 117, 284, ...arch(46), -116, 284];
  wash(stone, 'paper', 0.93);
  wash(stone, 'clay', 0.12);
  wash([...arch(46), ...reversed(arch(42, -4, 1))], 'jade', 0.23);
  line(arch(42, -4, 1), 1.38, 'ink', 0.82);
  line(arch(46), 1.9);
  line(arch(50.4), 1.23);
  for (let i = 0; i < 21; i++) {
    const a = i * Math.PI / 20, x = Math.cos(a), y = Math.sin(a);
    line([46 * x, 284 - 46 * y, 50.5 * x, 284 - 50.5 * y], 1.05);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const x = 33 + i * 10, y = deck(x) + 8;
      const end = Math.min(281, y + 8 + 5 * p.random());
      trace(p, [s * x, y, s * x, end, s * (x + 10), end], 0.91, 0.8, 'soft');
    }
    line([45 * s, 284, 71 * s, 284.5, 119 * s, 283], 1.2, 'ink', 0.86);
  }
  wash([...edge(0), ...reversed(edge(-4, 4))], 'jade', 0.19);
  for (const d of [-13, -8.5, -3.4, 0, 3.7]) line(edge(d), d === 0 ? 1.94 : 1.11);
  for (let i = -9; i <= 9; i++) {
    const x = i * 12, y = deck(x);
    line([x, y + 1, x - 0.35, y - 16], 1.7);
    dot(x, y - 16.5, 1.51, 1.78, 'ink', 0.86);
    if (i < 9) {
      const u = x + 6;
      line([u, deck(u), u + 0.15, deck(u) - 9.4], 0.98);
    }
  }
}

/** @param {Knife} p */
export function garden(p) {
  const { line, wash, random } = p;
  court(p);
  const bank = [22, 279, 42, 272, 53, 269, 65, 251, 98, 246, 126, 249, 154, 245, 175, 250, 187, 266, 197, 284];
  wash([...bank, 141, 288, 84, 291, 28, 287], 'jade', 0.13);
  line(bank, 1.22, 'ink', 0.87);
  line([45, 270, 73, 256, 105, 255, 143, 252, 163, 255], 1.13);
  line([24, 287, 83, 289, 130, 286, 179, 285, 210, 284], 1.21, 'ink', 0.87);
  willow(p);
  ledge(p, 42, 271, 26, -4);
  ledge(p, 64, 258, 26, -5);
  ledge(p, 111, 254, 23, -2);
  ledge(p, 75, 281, 19, -3);
  at(p, 244, 0, 1, 1, () => bridge(p));
  line([306, 285, 345, 286, 375, 284, 409, 285], 1.06, 'soft');
  outcrop(p, 56, 284, 0.75);
  outcrop(p, 79, 287, 0.59, -1);
  outcrop(p, 99, 271, 1.07);
  outcrop(p, 132, 281, 1.29, -1);
  outcrop(p, 166, 284, 0.71);
  outcrop(p, 348, 282, 0.83);
  outcrop(p, 368, 285, 0.51, -1);
  for (const [x, y, r] of [[73, 269, 17], [115, 264, 13], [155, 282, 11], [337, 276, 12], [361, 281, 16]])
    rushes(p, x, y, r, -1);
  // Reflections break at the waterline, opening out around the floating petals.
  for (const s of [-1, 1]) {
    for (let i = 1; i <= 8; i++) {
      const y = 284 + i * 2.7, x = 244 + s * (47 - 0.45 * i ** 1.48 + 2.5 * random());
      line([x - 8 * random(), y, x, y + 0.4, x + 11 * random(), y - 0.2], 1.11, 'soft', 0.86 - 0.075 * i);
    }
  }
  for (const [x, y, tilt] of [[91, 299, -1], [137, 306, 1], [153, 298, -1], [182, 314, 1], [241, 304, 1],
    [256, 295, -1], [317, 300, 1], [244, 176, -1], [272, 182, 1], [264, 158, 1], [212, 193, -1]]) {
    wash([x, y, x + 3.5, y - 1.5, x + 6, y + tilt, x + 2, y + 1.6 * tilt], 'pink', 0.49);
    line([x - 3, y + 2.2, x + 1, y + 1.5, x + 6, y + tilt], 0.84, 'pink', 0.72);
  }
  softenBank(p);
}

/** @param {Knife} p @param {number} x @param {number} y @param {number} scale */
function thatch(p, x, y, scale) {
  at(p, x, y, scale, scale, () => {
    const { line, wash, random } = p;
    // Eaves, ridge and exposed end of the roof have separate straw courses.
    const wall = [-57, 1, 32, 4, 58, -7, 58, 31, 32, 42, -57, 38];
    wash(wall, 'paper', 0.96, 0);
    wash(wall, 'clay', 0.11, 0);
    wash([32, 3, 58, -10, 58, 31, 32, 42], 'shade', 0.19, 0);
    trace(p, wall, 1.63);
    trace(p, [-58, 34, 32, 38, 58, 28], 1.05);
    for (const x of [-56, -25, 1, 32]) {
      const y = (x + 56) * 0.045;
      line([x, y, x - 0.5, y + 20, x, y + 39], 2.16);
      line([x + 2, y + 2, x + 1.7, y + 36], 0.89, 'soft');
    }
    for (const x of [-51, 6]) {
      const y = x === 6 ? 13 : 10;
      const frame = [x, y, x + 21, y + 1, x + 21, y + 18, x, y + 17, x, y];
      wash(frame, 'jade', 0.15, 0);
      trace(p, frame, 1.29);
      for (let i = 1; i <= 6; i++) trace(p, [x + 3 * i, y, x + 3 * i, y + 18], 0.89, 0.93);
      trace(p, [x, y + 5, x + 21, y + 6], 0.95);
      trace(p, [x, y + 12, x + 21, y + 13], 0.95);
      if (p.lit && x === 6 && scale === 1) p.lamp(16, y + 9);
    }
    wash([-20, 38, -20, 10, -3, 11, -3, 40], 'shade', 0.25, 0);
    trace(p, [-20, 38, -20, 10, -3, 11, -3, 40], 1.7);
    trace(p, [-20, 11, -14, 15, -14, 38, -20, 40], 1.14);
    for (let j = 0; j < 7; j++) {
      const x = 35 + 3.3 * j, v = 39 - 1.4 * j;
      line([x, 2 - 1.4 * j, x + 0.24, v], 0.94, 'soft');
    }
    trace(p, [32, 31, 58, 19], 1.15);
    const face = [-71, 1, -59, -9, -49, -24, -43, -30, -29, -29, 9, -27, 29, -27,
      44, -24, 58, -16, 70, -10, 61, -6, 47, -3, 36, 5, 9, 4, -19, 3, -48, 2];
    wash(face, 'paper', 0.95, 0.23);
    wash(face, 'clay', 0.23, 0.23);
    wash([31, -26, 47, -22, 69, -10, 37, 5, 20, 1], 'jade', 0.15, 0.22);
    line(face, 1.55, 'ink', 0.96, 0.29);
    line([-48, -32, -28, -31, -5, -30, 16, -29, 37, -29, 48, -26], 2.4);
    line([-66, 3, -37, 4, -14, 4, 17, 6, 36, 7, 63, -5], 2.15);
    for (let j = 0; j < 56; j++) {
      const t = j / 56, x = -44 + 78 * t, y = -30 + 3.5 * t + random() * 3;
      const u = -71 + t * 108, v = 1.4 + t * 3.4 + random() * 4;
      const k = random() * 0.54;
      line([x + k * (u - x), y + k * (v - y), x + 0.72 * (u - x) + random() * 1.6, 0.28 * y + 0.72 * v, u, v],
        0.76 + random() * 0.59, j % 3 === 0 ? 'ink' : 'soft', 0.84);
    }
    for (let j = 0; j < 13; j++) {
      const a = j / 12;
      line([35 + a * 5, -26, 38 + a * 18, -12 - a * 4, 37 + a * 31, 6 - a * 14], 0.98, 'ink', 0.77);
    }
    line([-61, -9, -24, -7, 13, -6, 34, -5, 57, -15], 1.33, 'ink', 0.83, 0.18);
    line([-53, -18, -26, -17, 6, -16, 34, -16], 1.22);
  });
}

/** @param {Knife} p @param {number} x @param {number} y @param {number} u @param {number} v @param {number} count */
function hurdle(p, x, y, u, v, count) {
  const { line, random } = p;
  for (let j = 0; j < count; j++) {
    const a = x + (u - x) * j / count, b = y + (v - y) * j / count;
    const tilt = 4 * random() - 1, h = 13 + 6 * random();
    line([a, b + 2, a + tilt, b - h], 1.69, 'ink', 0.94);
    if (j % 3 === 1) line([a - 5, b, a + 6, b - 13], 0.98, 'soft');
  }
  for (let i = 0; i < 2; i++) {
    const d = i ? -4 : -12;
    line([x, y + d, 0.55 * x + 0.45 * u, 0.55 * y + 0.45 * v + d + 0.9, u, v + d], 1.38);
  }
}

/** @param {Knife} p */
export function cottage(p) {
  const { line, wash } = p;
  const bank = [22, 275, 58, 255, 91, 244, 116, 224, 147, 217, 205, 214, 238, 222, 264, 241,
    292, 249, 307, 267, 351, 277, 388, 284];
  wash([...bank, 300, 288, 212, 282, 127, 309, 57, 307], 'paper', 0.88);
  wash([...bank, 285, 286, 213, 285, 132, 310, 74, 306, 44, 297], 'jade', 0.13);
  wash([187, 218, 230, 225, 254, 245, 294, 257, 320, 278, 251, 276, 218, 265, 182, 265], 'clay', 0.095);
  line(bank, 1.44, 'ink', 0.9);
  line([44, 278, 68, 265, 91, 261, 112, 250, 142, 247, 163, 236], 1.2);
  line([24, 301, 60, 291, 105, 270, 137, 265, 171, 252], 1.1, 'soft');
  line([139, 304, 166, 293, 190, 291, 222, 282, 259, 285, 280, 281, 322, 284, 391, 285], 1.33);
  line([209, 243, 242, 246, 263, 258, 294, 264, 305, 275], 1.2);
  line([215, 251, 232, 257, 251, 266, 271, 267, 290, 279], 0.87, 'soft');
  for (let j = 0; j < 15; j++) {
    const x = 221 + 6 * j, y = 251 + (j % 6) * 1.5 + p.random() * 5 + j * 1.12;
    line([x, y, x - 5, y + 5, x - 8, y + 9, x - 15, y + 13], 0.98, 'soft', 0.77);
  }
  pine(p, 258, 234, 1.05, -1);
  thatch(p, 120, 185, 0.74);
  thatch(p, 188, 174, 1);
  line([80, 214, 124, 215, 164, 218, 202, 220, 236, 215], 1.41);
  const near = [172, 215, 164, 223, 164, 231, 178, 243, 191, 252, 179, 261, 139, 280, 112, 299, 116, 316, 143, 340];
  const far = [182, 215, 175, 224, 177, 230, 197, 240, 211, 253, 202, 266, 162, 290, 150, 305, 160, 319, 202, 340];
  wash([...near, ...reversed(far)], 'paper', 0.96);
  wash([...near, 165, 340, 130, 313, 131, 298, 149, 282, 182, 265, 200, 252, 170, 229], 'clay', 0.1);
  line(near, 1.56);
  line(far, 1.11, 'ink', 0.85);
  line([183, 263, 158, 277, 130, 293, 124, 311, 131, 325], 0.88, 'soft');
  line([182, 274, 152, 295, 147, 308, 156, 321], 0.78, 'soft');
  hurdle(p, 84, 250, 151, 236, 13);
  hurdle(p, 189, 236, 259, 244, 13);
  for (const x of [152, 188]) {
    line([x, 239, x + 0.5, 201], 2.49);
    line([x + 2, 237, x + 2, 204], 1.05);
  }
  trace(p, [143, 206, 170, 198, 197, 207, 168, 204, 143, 206], 1.78);
  trace(p, [150, 210, 190, 211], 1.53);
  trace(p, [152, 218, 164, 222, 164, 238, 152, 235], 1.41);
  trace(p, [151, 234, 164, 222], 1.35);
  for (let j = 0; j < 3; j++) line([155 + j * 3, 218 + j, 156 + j * 3, 237], 0.89);
  at(p, 79, 266, 0.76, 1.36, () => pine(p, 0, 0, 1));
  rushes(p, 118, 262, 13);
  rushes(p, 246, 244, 12);
  rushes(p, 98, 300, 16, -1);
  rushes(p, 278, 282, 15);
  outcrop(p, 86, 295, 0.89);
  outcrop(p, 107, 301, 0.57);
  outcrop(p, 241, 285, 0.96, -1);
  outcrop(p, 316, 282, 0.66);
  outcrop(p, 338, 284, 0.42, -1);
  softenBank(p, true);
}
