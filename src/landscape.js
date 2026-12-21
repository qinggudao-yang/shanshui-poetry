function carvePlate(p, canvas) {
  const rd = rng(p.seed),
    { theme, moon, send, sunX, sunY, sunR, focus: X } = p;
  const screen = ctx;
  const res = 1.75;
  canvas.width = 800 * res;
  canvas.height = 560 * res;
  try {
    ctx = canvas.getContext('2d');
    ctx.scale(res, res);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // A disc partially veiled by wind and the outer range.
    p.mirror = moon && !p.lantern && theme === 'sail';
    p.cloudy = p.rain || p.snow || p.mirror || (!send && !moon && rd() > 0.68);
    if (!p.cloudy) {
      const halo = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, sunR * 2.6);
      halo.addColorStop(0, 'rgba(252,250,244,.16)');
      halo.addColorStop(1, 'rgba(240,240,240,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, 800, 400);
      for (let j = -sunR + 0.25; j < sunR; j += moon ? 1.36 : 1.98) {
        const span = sqrt(sunR ** 2 - j ** 2);
        rectLine(
          sunX - span,
          sunY + j,
          sunX + span,
          sunY + j,
          moon ? 0.79 : 0.87 - ((0.57 * (j + sunR)) / sunR) * 0.5,
          moon ? 1.19 : 1.26,
        );
      }
      stroke(0.93, 1.01);
      disc(sunX, sunY, sunR, false);
    } else {
      for (let j = 0; j < 141; j++) {
        const x = rd() * 566 + 70,
          y = rd() * 209 + 31;
        if (!p.rain) printDot(x, y, 0.36 + rd() ** 3 * 1.28, rd() * 0.67);
      }
    }
    for (let j = 0; j < 17; j++) {
      const x = rd() * 537,
        Y = 65 + rd() * 159,
        w = 61 + rd() * 177;
      pathN(34, (u) => [x + u * w, Y + 1.1 * sin(u * 10 + j)], 0.16 + rd() * 0.31, 0.93);
    }
    for (let i = 0; i < 3; i++) {
      const pts = [],
        base = 319 + 20 * i;
      for (let j = 0; j <= 18; j++) {
        const x = j * 45,
          crest = exp(-(((x - (128 + rd() * 95)) / 125) ** 2)),
          peak =
            (i === 0 ? 161 : i === 1 ? 140 : 87) *
            crest *
            (theme === 'sail' ? 0.53 : theme === 'hill' ? 1.18 : 0.96),
          mid = abs(x - sunX) < 80 ? 37 : 0;
        const y = 185 + 47 * i + rd() * 80 - peak + mid;
        pts.push([x, min(y, base - 8)]);
      }
      promontory(rd, pts, 1.08 + i * 0.23, base, 0.28 + 0.107 * i, i !== 0);
      for (let k = 0; k < 68; k++) {
        const x = 90 + rd() * 565,
          y = base - 17 + rd() * 23;
        rectLine(x, y, x + rd() * 141, y + 0.4, 0.08 + rd() * 0.24, 0.7);
      }
    }
    // Near shore, chosen from the poem rather than its author's identity.
    const gate = theme === 'gate',
      city = gate || theme === 'hill',
      isTower = theme === 'tower';
    if (city) {
      const y = gate ? 351 : 299;
      if (gate) gatehouse(rd, X, y);
      else {
        pavilion(X - 51, y, 41, 21, 1, false);
        pavilion(X + 6, y, 50, 25, 1, false);
        pine(rd, X - 104, y - 6, 114, 1);
        pine(rd, X + 52, y, 95, -1);
      }
      promontory(
        rd,
        [
          [0, 349],
          [91, 309],
          [168, 335],
          [X - 26, y],
          [X, y - 1],
          [X + 20, y + 3],
          [X + 64, y + 1],
          [X + 139, y + 31],
          [X + 186, 386],
          [530, 406],
          [610, 424],
        ],
        0.4,
        425,
        0.7,
      );
      // The road widens towards the two travellers, broken by foothills.
      const via = gate
        ? [
            [0, 0],
            [18, 16],
            [18, 25],
            [-22, 44],
            [-61, 66],
            [-36, 84],
            [46, 114],
            [132, 161],
            [230, 180],
          ]
        : [
            [0, 2],
            [44, 23],
            [74, 43],
            [69, 58],
            [10, 85],
            [-23, 116],
            [-15, 138],
            [32, 169],
            [94, 220],
            [213, 230],
          ];
      const tr = (k, side) => {
        const j = min(via.length - 2, Math.floor(k * (via.length - 1))),
          t = k * (via.length - 1) - j;
        const radius = 5 + 27 * k ** 1.62;
        const path = (c) => {
          const l = (via[j - 1] || via[0])[c],
            a = via[j][c],
            b = via[j + 1][c],
            r = (via[j + 2] || via.at(-1))[c];
          return a + t * 0.5 * (b - l + t * (2 * l - 5 * a + 4 * b - r + t * (3 * (a - b) + r - l)));
        };
        return [
          X + path(0) + radius * side * (0.84 - 0.74 * k),
          y + path(1) - radius * side * (0.15 + k * 0.66),
        ];
      };
      ctx.beginPath();
      for (let i = 0; i <= 210; i++) ctx.lineTo(...tr(i / 210, 1));
      for (let i = 210; i >= 0; i--) ctx.lineTo(...tr(i / 210, -1));
      ctx.closePath();
      ctx.fillStyle = wash;
      ctx.fill();
      for (let j = 0; j < 22; j++) {
        const side = j % 2 ? 1 : -1,
          edge = j < 2 ? 1 : 0.15 + rd() * 1.06;
        for (let i = 0; i < 13; i++) {
          const pt = i / 13,
            fade = 0.3 + 0.7 * rd();
          if ((i === 6 && side === -1) || (j > 1 && rd() < 0.53)) continue;
          pathN(
            12,
            (u) => {
              const [x, y] = tr(pt + u / 13, side * edge);
              return [x + rd() * 0.86, y + rd() * 0.69];
            },
            (j < 2 ? 0.91 : 0.12 + 0.4 * rd()) * fade,
            j < 2 ? 1.24 : 0.71,
          );
        }
      }
      for (let i = 0; i < 99; i++) {
        const t = rd() * 0.86,
          side = (rd() > 0.5 ? 1 : -1) * (0.93 + rd() * 0.63);
        const [x, h] = tr(t, side);
        rectLine(x, h, x + rd() * 8, h + rd() * 0.58, 0.24 + rd() * 0.44, 0.87);
      }
      if (gate) {
        rider(X - 37, 442, 0.58, -1);
        rider(X + 59, 473, 0.84, 1);
      }
    } else {
      const rise = theme === 'sail' ? 29 : theme === 'bridge' ? 54 : 76;
      if (isTower) {
        pavilion(X, 366 - rise, 42, 22, 5);
        pavilion(X - 83, 358 - rise, 54, 22, 1, false);
        pavilion(X + 55, 378 - rise, 38, 16, 1, false);
      } else if (theme === 'bridge') {
        pavilion(X - 98, 331, 46, 25, 1, false);
        ancientBridge(X + 64, 381);
      } else if (theme === 'hall') {
        pavilion(X, 364 - rise, 72, 32, 2, false);
        pavilion(X + 89, 369 - rise, 43, 23, 1, false);
      } else {
        for (let i = 0; i < 6; i++)
          pavilion(X - 136 + i * 31, 351 + rd() * 13, 19 + rd() * 12, 10 + rd() * 4, 1, false);
      }
      if (theme !== 'bridge')
        promontory(
          rd,
          [
            [0, 276],
            [126, 340 - rise],
            [X, 366 - rise],
            [X + 96, 372 - rise],
            [X + 153, 368],
            [X + 240, 377],
            [X + 290, 383],
          ],
          0.67,
          387,
          0.81,
        );
      if (theme !== 'sail')
        for (let i = 0; i < 4; i++)
          pine(rd, X - 81 - rd() * 64, 354 + rd() * 24 - rise, 45 + rd() * 53, i % 2 ? 1 : -1, 0.63);
    }
    for (let j = 0; j < 201; j++) {
      const x = rd() * 699,
        y = 376 + rd() ** 2 * 139;
      if (city && x < X + 160 + (y - 377) * 0.67) continue;
      rectLine(x, y, x + rd() ** 2 * 93 + 3, y + (rd() - 0.5) * 1.1, 0.11 + rd() * 0.46, 0.55 + rd() * 0.68);
    }
    const head = theme === 'sail' ? 71 : 104 + rd() * 45;
    promontory(
      rd,
      [
        [0, 308],
        [64, 379],
        [116, 370],
        [head, 395],
        [head + 34, 441],
        [head + 106, 476],
        [head + 188, 493],
        [head + 237, 515],
      ],
      1.1,
      538,
      0.85,
    );
    if (theme !== 'sail') {
      pine(rd, head - 45, 403, theme === 'bridge' ? 92 : 156 + rd() * 33, -1);
      if (theme !== 'tower') pine(rd, head - 24, 429, 84 + rd() * 32, 1);
    } else {
      for (let j = 0; j < 53; j++) {
        const x = 61 + rd() * 118,
          h = 12 + rd() * 74,
          y = 396 + (x - 66) * 0.86;
        pathN(13, (t) => [x + t * t * h * 0.43, y - h * t], 0.67, 1);
        pathN(13, (t) => [x + 0.43 * h + t * h * 0.13, y - h - 10 * t], 0.87, 1.8);
      }
    }
    for (let i = 0; i < 142; i++) {
      const x = 55 + rd() * 196,
        y = x * 0.51 + 326 + rd() * 31;
      const h = rd() * 14;
      rectLine(x, y, x + rd() * 12 - 4, y - h, rd() * 0.56 + 0.29, 0.64 + rd() * 0.66);
    }
    for (let i = 0; i < 2; i++) {
      ctx.globalCompositeOperation = 'destination-in';
      const grad = ctx.createLinearGradient(0, 0, i ? 0 : 800, i ? 560 : 0);
      for (const [x, a] of i
        ? [
            [0, 0],
            [0.15, 1],
            [0.77, 1],
            [0.945, 0],
          ]
        : [
            [0, 0],
            [0.15, 0.91],
            [0.26, 1],
            [0.51, 1],
            [0.73, 0.4],
            [1, 0],
          ])
        grad.addColorStop(x, 'rgba(0,0,0,' + a + ')');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 800, 560);
    }
  } finally {
    ctx = screen;
  }
  return p;
}
// Main-thread graphics handle only the responsive foreground. The offline
// worker receives a scene description and returns an immutable print.
let pressWorker,
  pressURL,
  pressBusy = false,
  pressFailed = false;
const pressQueue = new Map();
function filePrint(id, p, canvas) {
  if (prints.size >= 7) {
    const drop = [...prints.keys()].find((k) => k !== deep.pair?.a.id && k !== topScene()?.a.id);
    prints.get(drop)?.canvas.close?.();
    prints.delete(drop);
  }
  p.canvas = canvas;
  p.arrival = now;
  prints.set(id, p);
}
function noPress() {
  pressFailed = true;
  pressBusy = false;
  pressQueue.clear();
  if (pressWorker) pressWorker.terminate();
  if (pressURL) URL.revokeObjectURL(pressURL);
  pressWorker = pressURL = null;
}
function setupPress() {
  if (typeof OffscreenCanvas === 'undefined' || typeof Worker === 'undefined') {
    noPress();
    return;
  }
  try {
    const routines = [
      rng,
      stroke,
      line,
      disc,
      ova,
      rectLine,
      pathN,
      printDot,
      ink,
      onPaper,
      promontory,
      pine,
      tiledRoof,
      pavilion,
      gatehouse,
      rider,
      ancientBridge,
      carvePlate,
    ];
    const source = [
      "let ctx;const PI=Math.PI,TAU=2*PI,SS='#ecebe6',wash='#060607',{min,max,cos,sin,abs,exp,hypot,sqrt,pow}=Math;",
      'const clamp=' + clamp + ', mix=' + mix + ', ease=' + ease + ';',
      ...routines.map((fn) => fn.toString()),
      'onmessage=e=>{const {id,p}=e.data, c=new OffscreenCanvas(1,1);carvePlate(p,c);const bitmap=c.transferToImageBitmap();postMessage({id,p,bitmap},[bitmap]);}',
    ].join(String.fromCharCode(10));
    pressURL = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
    pressWorker = new Worker(pressURL);
    pressWorker.onmessage = ({ data: { id, p, bitmap } }) => {
      filePrint(id, p, bitmap);
      pressBusy = false;
      startPlate();
    };
    pressWorker.onerror = noPress;
  } catch (e) {
    noPress();
  }
}
function startPlate() {
  if (pressBusy || pressFailed || !pressQueue.size) return;
  const id = [...pressQueue.keys()].at(-1),
    p = pressQueue.get(id);
  pressQueue.delete(id);
  pressBusy = { id, at: now };
  try {
    pressWorker.postMessage({ id, p });
  } catch (e) {
    noPress();
  }
}
function requestPlate(a) {
  if (!a || prints.has(a.id) || pressFailed || pressBusy?.id === a.id || pressQueue.has(a.id)) return;
  if (pressQueue.size > 2) pressQueue.delete(pressQueue.keys().next().value);
  pressQueue.set(a.id, plateSpec(a));
  startPlate();
}
function woodblock(a) {
  if (prints.has(a.id)) return prints.get(a.id);
  if (pressBusy && now - pressBusy.at > 1250) noPress();
  if (!pressFailed) {
    requestPlate(a);
    return null;
  }
  const canvas = document.createElement('canvas');
  filePrint(a.id, carvePlate(plateSpec(a), canvas), canvas);
  return prints.get(a.id);
}
function movingPlate(p, verse) {
  const t = clock + p.phase;
  if (p.mirror) {
    for (let i = 0; i < 48; i++) {
      const k = i / 47,
        a = sin(k * PI),
        w = 37 * a * (0.57 + 0.34 * sin(i * 7 + t * 0.67)),
        x = 258 + 10 * cos(i * 3.26 + t * 0.86);
      rectLine(
        x - w,
        394 + i * 1.88,
        x + w,
        394 + i * 1.88,
        0.15 + 0.57 * a * (0.71 + 0.28 * sin(i * 0.71 + t)),
        1.39,
      );
    }
  }
  if (p.theme === 'sail' || p.theme === 'tower' || p.theme === 'hall') {
    const x = (p.mirror ? 392 : 353) + 51 * sin(t * 0.17),
      y = 435 + 2 * sin(t * 1.8);
    onPaper(x, y, p.theme === 'sail' ? 1.32 : 0.73, () => {
      ctx.rotate(0.03 * sin(t));
      ink('M-55 -11Q-18 1 53 -12L37 0L-32 2Z', 1, 1.72, wash);
      ink('M-44 -6Q-9 4 47 -9M-22 -6V-13Q-10 -37 1 -12V-4M-10 -22Q24 -27 24 -7', 0.96, 1.41);
      rectLine(-32, -21, -49, 9, 0.86, 1.37);
      printDot(-32, -27, 3.24);
      ink('M-37 -9L-35 -20L-31 -23L-25 -11ZM-38 -29L-32 -33L-25 -29Z', 0.99, 1, SS);
      if (p.lantern) {
        const power = verse && /灯|火/.test(verse) ? 1 : 0.66;
        const lum = (0.94 + 0.038 * cos(t * 4.9) + 0.02 * sin(t * 9)) * power;
        const gr = ctx.createRadialGradient(14, -31, 0, 14, -31, 55 * lum);
        gr.addColorStop(0, 'rgba(254,253,250,.9)');
        gr.addColorStop(0.21, 'rgba(249,249,244,.24)');
        gr.addColorStop(1, 'transparent');
        ctx.fillStyle = gr;
        ctx.fillRect(-45, -90, 120, 120);
        rectLine(24, -9, 24, -47, 0.93, 1.38);
        rectLine(24, -44, 10, -44, 0.83, 1.04);
        rectLine(14, -44, 14, -36, 0.93, 1);
        printDot(14, -31, 4.9, 0.97);
        ink('M10 -36h8M10 -26h8M14 -25v4', 0.88, 0.85);
        for (let j = 0; j < 17; j++) {
          const h = j / 17,
            w = (0.9 + sin(j * 0.79 + t * 2) * 0.48) * 6 * (1 + h);
          const xx = 14 + 6 * sin(j * 2.45 + t);
          rectLine(xx - w, 6 + j * 2.16, xx + w, 6 + j * 2.16, lum * (1 - h), 1.2);
        }
      } else if (p.theme === 'sail') {
        rectLine(9, -5, 9, -100, 0.99, 1.44);
        ink('M9 -93Q49 -59 46 -29L10 -24ZM6 -69Q-19 -58 -23 -29L7 -25Z', 0.99, 1.16, wash);
        for (let i = 0; i < 13; i++) {
          const u = i / 13;
          rectLine(10, -90 + u * 64, 9 + 37 * (2 * u - u * u), -88 + u * 64, 0.82, 1.1);
          rectLine(6, -68 + u * 43, 6 - 29 * (2 * u - u * u), -68 + u * 43, 0.66, 1.02);
        }
        ink('M10 -97q11 -6 20 0l-19 3Z', 0.88, 1, SS);
      }
    });
    for (let j = 0; j < 6; j++) {
      const w = 57 + sin(0.81 * t + j) * 31;
      pathN(22, (u) => [x - w + w * 2 * u, y + 5 + j * 3.1 + sin(10 * u + t + j)], 0.64 - j * 0.078, 0.96);
    }
  }
  const drift = sin(t * 0.131) * 44;
  for (let j = 0; j < (p.cloudy ? 0 : p.send ? 5 : 3); j++) {
    const x = 313 + drift + j * 21,
      y = p.sunY + 85 - 6.3 * j - 15 * sin(j * 2.1) + sin(t * 0.72 + j) * 9,
      w = 10 + j * 1.22;
    for (let s of [-1, 1])
      pathN(
        9,
        (u) => [x + s * u * w, y + u * cos(t * 2.21 + j) * 0.6 * w - 4 * sin(u * PI)],
        0.92 - j * 0.057,
        1.59 - 0.12 * j,
      );
  }
  for (let j = 0; j < (p.rain ? 86 : p.snow ? 94 : 11); j++) {
    const k = mod(j * 0.719 + t * (p.rain ? 0.53 : 0.063) * (0.63 + 0.36 * sin(j * 193)), 1);
    const x = 122 + mod(j * 43.19 - 42 * k + 23 * sin(t * 0.76 + j * 29), 451),
      y = 20 + 430 * k,
      a = 0.62 * sin(k * PI);
    if (p.rain) rectLine(x, y, x - 1.6, y + 11, a, 0.81);
    else printDot(x, y, p.snow ? 1.9 : 1.3, a + 0.1);
  }
}
function landscapeAt(a, x, y, u, alpha = 1) {
  const p = woodblock(a);
  if (!p) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(u, u);
  ctx.globalAlpha *= alpha * (paused ? 1 : ease((now - p.arrival) / 172));
  ctx.drawImage(p.canvas, 0, 0, 800, 560);
  const f = deep.pair?.a === a ? deep.pair : topScene();
  const line = (f?.over >= 0 ? f.over : f?.selected) ?? -1;
  movingPlate(p, a.k[line]?.q);
  ctx.restore();
}

// Set all verse in the same world transform as the surrounding map. Each
// column has a physical hit area, including the small stops at the foot.
const KAI = '"STKaiti","KaiTi","Kaiti SC",' + SONG;
const digits = '零一二三四五六七八九十';
function cnNum(n) {
  if (n <= 10) return digits[n];
  if (n < 20) return '十' + digits[n - 10];
  if (n === 20) return '二十';
  if (n < 30) return '廿' + digits[n - 20];
  if (n === 30) return '三十';
  if (n < 40) return '卅' + digits[n - 30];
  return digits[Math.floor(n / 10)] + '十' + (n % 10 ? digits[n % 10] : '');
}
