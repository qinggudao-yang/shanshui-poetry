const deep = {
  path: [],
  active: null,
  box: null,
  pair: null,
  previous: null,
  save: null,
  anchor: null,
  origin: null,
  resting: 0,
  clean: false,
  open: 0,
  spread: 0,
  stamp: '',

  gesture: 0,
};
const mounted = () => deep.path.length > 0,
  topScene = () => deep.path.at(-1);
const chartNames = [];
function indexMap() {
  for (const { i, x, y } of owners) {
    let score = Infinity;
    for (const a of domains) {
      const pos = closestPointTo(a.x, a.y, (x + 0.5) * MW, (y + 0.5) * MH);
      const d = hypot(pos.x / MW - x - 0.5, pos.y / MH - y - 0.5) - a.size * 0.0013;
      if (d < score) {
        chartNames[i] = a.n;
        score = d;
      }
    }
  }
}
function closestPointTo(x, y, X, Y) {
  const i = Math.floor((x - X) / MW + 0.5),
    j = Math.floor((y - Y) / MH + 0.5),
    o = owners[classOf(i, j)];
  return { x: x + (o.x - i) * MW, y: y + (o.y - j) * MH };
}
function paperMode(on, save = true) {
  document.body.classList.toggle('paper', on);
  $('paper').querySelector('span').textContent = on ? '玄墨' : '素纸';
  $('paper').setAttribute('aria-pressed', on);
  if (save) scheduleSave();
}
function makeScene(a, selected = -1) {
  if (!a.l) {
    selected = a.row;
    a = a.p;
  }
  return { a, selected, spots: [], created: now, mask: 0n, over: -1, fold: -1, shelf: 0 };
}
function depthBar() {
  const f = topScene(),
    active = !!f && !peek && !inkMode && !connect;
  const path = $('path5');
  const recall = $('recall'),
    page = active && f.a.l === 1;
  recall.lastChild.textContent = page ? (f.mask ? '揭晓' : '背诵') : '回想';
  recall.title = page ? '背诵' : '回想';
  recall.classList.toggle('on', page ? !!f.mask : hideNames);
  recall.setAttribute('aria-pressed', page ? !!f.mask : hideNames);
  path.hidden = !active;
  $('pair5').hidden = !active;
  $('read5').hidden = !active;
  const far = $('panorama');
  far.querySelector('span').textContent = deep.save ? '回原处' : '远景';
  far.title = deep.save ? '回原处' : '远景';
  if (!active) {
    deep.stamp = '';
    return;
  }
  const a = f.a,
    topic = a.l === 2;
  const sig = deep.path.map((f) => f.a.id).join('-') + ':' + W;
  if (deep.stamp !== sig) {
    path.replaceChildren();
    deep.stamp = sig;
    function add(n, fn) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'pathNode';
      el.textContent = n;
      el.title = n === '‹' ? '返回' : n;
      el.onclick = fn;
      path.appendChild(el);
    }
    add('‹', retreat);
    if (W > 1100) add('全卷', () => leavePage());
    if (!topic && W > 920) add(a.p.n, () => enterNode(a.p));
    add(a.n, () => (topic ? enterNode(a.k[f.shelf*10]||a.k[0]) : readSpace()));
  }
  $('pair5').textContent = deep.pair ? '合卷' : '并读';
  $('pair5').setAttribute('aria-pressed', !!deep.pair);
  $('read5').textContent = topic ? '卷首' : deep.clean ? '还卷' : '静读';

}
function clearDepth(record = true) {
  if(record && mounted()) rememberVista();
  Object.assign(deep, {
    active: null,
    path: [],
    pair: null,
    box: null,
    origin: null,
    anchor: null,
    open: 0,
    spread: 0,
    clean: false,
    resting: 0,
    previous: null,
    save: null,

    stamp: '',
    gesture: 0,
  });
  hits.length = 0;
  returnCamera = null;
}
function enterNode(a, seed = false) {
  if (!a) return;
  if (connect) {
    linkTo(a);
    return;
  }
  if (peek) unpeek(false);
  if (inkMode) togglePen();
  hideNames = false;
  setHover(null);
  stopDrift();
  if(!deep.pair || deep.pair!==topScene()) rememberVista();
  const d = deep,
    f = makeScene(a),
    current = topScene();
  d.replacing = !!current;
  if (d.save) {
    d.previous = d.save;
    d.save = null;
  }
  if (d.pair && d.pair.a === f.a) {
    d.pair = null;
    d.spread = 0;
  }
  if (!mounted()) {
    d.origin = { ...dest };
    d.path = [f];
    d.open = paused ? 1 : 0.01;
  } else if (f.a.l === 1 && current.a.l === 2 && current.a === f.a.p) {
    d.path.push(f);
  } else if (f.a.l === 2) {
    d.path = [f];
    d.pair = null;
    d.spread = 0;
    d.clean = false;
  } else {
    if (d.path.length === 2 && d.path[0].a !== f.a.p) d.path = [];
    if (d.path.length) d.path[d.path.length - 1] = f;
    else d.path = [f];
  }
  d.active = null;
  d.created = now;
  requestPlate(f.a);
  const base = closestPoint(f.a.x, f.a.y);
  d.anchor = { ...base, z: f.a.l === 2 ? 1.4 : 1.88 };
  dest = { ...d.anchor };
  d.entryX = mx;
  d.entryY = my;
  d.lastWheel = seed ? now : -10000;
  d.gesture = 0;
  hits.length = 0;
  moveUntil = now + 165;
  chime(f.a, true);
  updateBar();
  scheduleSave();
}
function leavePage() {
  const o = deep.origin;
  clearDepth();
  if (o) dest = { ...o };
  setHover(null);
  moveUntil = now + 138;
  updateBar();
  scheduleSave();
}
function retreat() {
  if (deep.save) {
    farDepth();
    return true;
  }
  if (!mounted()) return false;
  if (topScene().mask) {
    topScene().mask = 0n;
    updateBar();
    return true;
  }
  if (deep.clean) {
    readSpace();
    return true;
  }
  if (deep.pair) {
    togglePair();
    return true;
  }
  if (deep.path.length > 1) {
    const a = deep.path[0].a;
    enterNode(a);
    return true;
  }
  if (deep.previous) {
    const x = deep.previous;
    clearDepth();
    deep.save = x;
    farDepth();
    return true;
  }
  leavePage();
  return true;
}
function farDepth() {
  if (deep.save) {
    const saved = deep.save;
    clearDepth();
    restorePage(saved);
    dest = { ...deep.anchor };
    deep.open = 0.01;
    deep.created = now;
  } else if (mounted()) {
    const saved = syncDepthStore(),
      a = topScene().a;
    clearDepth();
    deep.save = saved;
    dest = { ...closestPoint(a.x, a.y), z: minimumZoom };
  } else return false;
  setHover(null);
  moveUntil = now + 182;
  updateBar();
  scheduleSave();
  return true;
}
function turnPage(step) {
  if (!mounted() || peek) return false;
  const f = topScene(),
    a = f.a;
  if (a.l === 2) {
    enterNode(domains[mod(a.d + step, domains.length)]);
    return true;
  }
  const list = a.p.k,
    len = list.length;
  let v = list[mod(list.indexOf(a) + step, len)];
  if (len > 1 && v === deep.pair?.a) v = list[mod(list.indexOf(v) + step, len)];
  enterNode(v);
  return true;
}
function turnRandom() {
  const current = topScene()?.a;
  if(textsInWorld.length<3 && !textsInWorld.some(p=>p!==current&&p!==deep.pair?.a)) return;
  let a;
  do {
    a = textsInWorld[Math.floor(Math.random() * textsInWorld.length)];
  } while (a === current || a === deep.pair?.a);
  enterNode(a);
}
function togglePair() {
  if (!mounted()) return;
  rememberVista();
  const d = deep;
  d.clean = false;
  if (d.pair) {
    d.pair = null;
  } else {
    if (topScene().a.l === 2) enterNode(topScene().a.k[topScene().shelf*10]||topScene().a.k[0]);
    if(textsInWorld.length<2) return;
    d.pair = topScene();
    d.pair.mask = 0n;
    if(d.pair.a.p.k.length===1) enterNode(textsInWorld[mod(d.pair.a.volume+1,textsInWorld.length)]);
    else turnPage(1);
  }
  updateBar();
  scheduleSave();
}
function recite() {
  const f = topScene();
  if (!f) return;
  if (f.a.l === 2) enterNode(f.a.k[f.shelf*10]||f.a.k[0]);
  const s = topScene();
  const units = BigInt(s.a.units.length);
  s.mask=s.mask?0n:(1n<<units)-1n;
  updateBar();
}
function readSpace() {
  const f = topScene();
  if (!f) return;
  if (f.a.l === 2) {
    enterNode(f.a.k[f.shelf*10]||f.a.k[0]);
    return;
  }
  deep.clean = !deep.clean;
  if (deep.clean) deep.pair = null;
  updateBar();
  scheduleSave();
}
function syncDepthStore() {
  if (!mounted()) return null;
  return {
    pages: deep.path.map(f=>[f.a.id, f.selected,f.fold,f.shelf]),
    pair: deep.pair ? [deep.pair.a.id, deep.pair.selected,deep.pair.fold] : null,
    origin: deep.origin,
    anchor: deep.anchor,
    clean: deep.clean,
  };
}
function restorePage(q) {
  if (!q?.pages?.length || !q.origin || !q.anchor || q.pages.some((e) => !N[e[0]]?.l)) return;
  if (![q.origin, q.anchor].every((c) => [c.x, c.y, c.z].every(Number.isFinite))) return;
  const restore=([i,row,fold=-1,shelf=0])=>Object.assign(makeScene(N[i],row),{fold,shelf});
  deep.path=q.pages.map(restore);
  deep.origin = q.origin;
  deep.anchor = q.anchor;
  deep.created = now;
  if (q.pair && N[q.pair[0]]?.l === 1) deep.pair = restore(q.pair);
  deep.clean = !!q.clean;
  deep.open = 1;
  deep.spread = deep.pair ? 1 : 0;
}
function reopenDepth(q) {
  restorePage(q);
}
function nearestWord(x, y) {
  let a = pick(x, y);
  if (a) return a;
  let dist = clamp(min(W, H) * 0.078, 35, 100);
  for (const b of live) {
    if (b.alpha < 0.18) continue;
    const d = hypot(max(0, abs(x - b.px) - b.sw * 0.47), max(0, abs(y - b.py) - b.sh * 0.47));
    if (d < dist) {
      a = b;
      dist = d;
    }
  }
  return a;
}
function spatialZoom(x, y, f, plain = false) {
  if (inkMode || drawing || connect || peek || hideNames || mode || !Number.isFinite(f) || abs(f - 1) < 0.002)
    return false;
  if (plain) {
    if (mounted() || deep.save) {
      clearDepth();
      updateBar();
    }
    return false;
  }
  const d = deep;
  // Map magnification is continuous. Only an explicit action can open a page.
  if (!mounted()) return false;
  const last = d.lastWheel || 0,
    step = Math.log(f),
    first = now - last > 180;
  if (first || d.gesture * step < 0) d.gesture = 0;
  d.gesture += step;
  if (!first && now - last < 108) return true;
  const h = hitAt(x, y),
    landing = topScene();
  if (f < 1) {
    if (abs(d.gesture) < 0.076) return true;
    d.lastWheel = now;
    d.gesture = 0;
    retreat();
    if (mounted()) deep.lastWheel = now;
    return true;
  }
  if (abs(d.gesture) < 0.084) return true;
  d.gesture = 0;
  d.lastWheel = now;
  if (h?.kind === 'title' && h.a) {
    enterNode(h.a, true);
    return true;
  }
  if (boxDistance(x, y) > 1.1 && hypot(x - d.entryX, y - d.entryY) > 28) {
    const b = nearestWord(x, y);
    if (b) {
      enterNode(b, true);
      return true;
    }
  }
  if (landing.a.l === 2) {
    let p = landing.a.k[landing.shelf*10]||landing.a.k[0];
    if (hypot(x - d.entryX, y - d.entryY) > 23)
      for (const q of landing.spots)
        if (q.kind === 'title' && abs(q.x - x) < q.w * 0.52 && abs(q.y - y) < q.h * 0.55) {
          p = q.a;
          break;
        }
    enterNode(p, true);
  } else if (!d.clean && now - d.created > 245) readSpace();
  return true;
}
function tickDepth() {
  const d = deep;
  d.resting = blend(d.resting, d.clean ? 1 : 0, 12);
  if (!mounted()) return;
  d.open = blend(d.open, 1, 13);
  d.spread = blend(d.spread, d.pair ? 1 : 0, 15);
  if (d.open > 0.998) d.open = 1;
  if (d.spread < 0.002) d.spread = 0;
  if (d.spread > 0.998) d.spread = 1;
}
// A single projected anchor drives both the drawn sheet and hit testing.
function setupLens(){
 const d=deep;d.box=null;
 if(!mounted()||peek||hideNames||inkMode)return;
 const f=topScene(),p=projectPosition(d.anchor.x,d.anchor.y,{}), narrow=W<785||H>W*1.04;
 if(f.sway==null) f.sway=clamp((p.px/W-.5)*2,-1,1);
 const spread=ease(d.spread),open=ease(d.open);
 const bias=(narrow?0:1)*(1-spread)*(1-ease(d.resting));
 const unit=narrow?min((W-18)/419,(H-108)/664):min(W/1550,(H-103)/751);
 const sz=unit*(1+d.resting*(narrow?.018:.11));
 const bx=sz*(narrow?230:652),by=sz*(narrow?346:339);
 const tx=min(W*(.099+f.sway*.023),W*.5-605*sz-23);
 const ty=min(H*(f.a.l===2?.066:.082),vY-66-239*sz);
 // Keep the first frame close to the spot under the pointer. Moving the
 // camera still displaces the entire page rather than detaching the text.
 const handoff=d.replacing?1-ease((now-d.created-104)/185):0;
 const x=mix(p.px,W/2,handoff)+bias*open*max(0,tx);
 const y=mix(p.py,vY,handoff)-bias*open*max(0,ty);
 d.box={x,y,u:sz,bx:mix(bx,W*.481,d.spread),by:mix(by,(H-100)*.435,d.spread),narrow,open,bias};
 if((abs(p.px-W/2)>W*.5+bx*.24||abs(p.py-vY)>H*.5+by*.32)&&now-d.created>480){clearDepth();updateBar()}
}
// Short threads move out of the water towards the open part of the sheet.
function readingCurrent(f,off){
 if(off<.01||deep.spread>.01)return;
 ctx.save();ctx.globalAlpha*=off;
 const t=paused?0:clock;
 for(let j=0;j<5;j++){
  const seed=j*1.618+f.a.d*.31;
  const y0=243+j*5,y1=196+j*1.5+4*sin(t*.43+seed);
  const path=(k)=>{let m=1-k;return [-799+600*k, m*m*m*y0+3*m*m*k*(244+12*sin(seed+t*.3))+3*m*k*k*(169+8*j)+k*k*k*y1]};
  ctx.beginPath();
  for(let i=0;i<=45;i++){let [x,y]=path(i/45);if(!i)ctx.moveTo(x,y);else ctx.lineTo(x,y)}
  const grad=ctx.createLinearGradient(-799,0,-199,0);
  grad.addColorStop(0,'#ffffff00');grad.addColorStop(.54,'#ffffff40');grad.addColorStop(1,'#ffffff00');
  ctx.strokeStyle=grad;ctx.lineWidth=.56;ctx.stroke();
  const k=mod(t*(.041+.004*j)+seed,1),a=path(k);
  printDot(a[0],a[1],j%2?.76:1.15,.69*sin(PI*k));
 }
 ctx.restore();
}

function boxDistance(x, y) {
  const b = deep.box;
  if (!b) return 999;
  const i = (x - b.x) / b.bx,
    j = (y - b.y) / b.by;
  return sqrt(sqrt(i * i * i * i + j * j * j * j));
}
function bendSpace(obj, art = false) {
  const b = deep.box,
    x = art ? obj.x : obj.px,
    y = art ? obj.y : obj.py,
    r = boxDistance(x, y);
  obj.alpha *= 1 - b.open * 0.29;
  if (r > 2.5) return;
  const k = b.open,
    stretch = k * 0.28 * (1 - ease((r - 0.57) / 1.42)),
    ratio = 1 + stretch / max(0.16, r);
  const scale = 1 - k * 0.28 * (1 - ease((r - 0.5) / 1.23));
  const nx = b.x + (x - b.x) * ratio,
    ny = b.y + (y - b.y) * ratio;
  if (art) {
    obj.x = nx;
    obj.y = ny;
    obj.s *= scale;
  } else {
    obj.px = nx;
    obj.py = ny;
    obj.sw *= scale;
    obj.sh *= scale;
    obj.fs *= scale;
  }
  obj.alpha *= 1 - k * (1 - ease((r - 0.54) / 0.52));
}

function pathN(n, fn, alpha = 1, width = 1) {
  stroke(alpha, width);
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    let [x, y] = fn(i / n);
    ctx.lineTo(x, y);
  }
  ctx.stroke();
}
function printDot(x, y, r, alpha = 1) {
  ctx.fillStyle = 'rgba(246,246,244,' + alpha + ')';
  disc(x, y, r);
}

// A small woodcut workshop. Draw each view once in local coordinates,
// leaving the water, birds, falling leaves and boat free to move.
const prints = new Map(),
  wash = '#060607';
function plateSpec(a) {
  const v = a.l === 2 ? a.k[0] : a,
    seed = (v.id + 23) * 71971;
  let q = v.n + v.k.map((t) => t.n).join(''),
    rd = rng(seed),
    theme;
  const send = v.p.n === '李白' && v.n === '送友人';
  if(send)theme='gate';
  else if(v.n==='静夜思'||v.n==='山居秋暝'||v.n==='春晓')theme='hill';
  else if(v.n==='长恨歌'||v.n==='登鹳雀楼')theme='tower';
  else if(v.n==='将进酒'||v.n==='琵琶行')theme='sail';
  else if(v.n==='水调歌头·明月几时有')theme='hall';
  else if (/寺|僧|禅|塔|观主|院|上人/.test(v.n)) theme = 'tower';
  else if (/江|湖|船|泛|舟|溪|渡|渔/.test(v.n)) theme = 'sail';
  else if (/桥|园|柳|郊|春游/.test(v.n)) theme = 'bridge';
  else if (/塞|征|马|军|关|出城|入城/.test(v.n)) theme = 'gate';
  else if (/岳|岭|登|峰|阴|山中|庐山|隐居|草堂/.test(v.n)) theme = 'hill';
  else if (/阁|宫|楼|亭|游|台|宅/.test(v.n)) theme = 'hall';
  else {
    const kinds = ['hill', 'bridge', 'hall', 'sail', 'tower', 'gate'];
    const hints = [
      /山|峰|隐|云|松/,
      /桥|岸|柳|花/,
      /楼|亭|阁|宫|院/,
      /楫|舟|水|江|船|渡|湖/,
      /钟|寺|僧|塔/,
      /城|马|骑|征|关/,
    ];
    let best = -1;
    hints.forEach((re, i) => {
      const quality = (re.test(q) ? 1 : 0) + rd();
      if (quality > best) {
        best = quality;
        theme = kinds[i];
      }
    });
  }
  return {
    theme,
    seed,
    send,
    lantern: /江船火|渔火|渔灯|孤灯|船灯|江灯|夜雨|渔家灯/.test(q),
    rain: !send && /雨|霖/.test(q),
    snow: /雪/.test(q),
    moon: !send && /月|夜|夕|孤星|明河/.test(q),
    sunX: send ? 386 : 327 + rd() * 112,
    sunY: send ? 137 : 105 + rd() * 49,
    sunR: v.n==='静夜思'?64:send?50:30+rd()*30,
    focus: send ? 266 : 208 + rd() * 102,
    shoal: rd(),
    phase: rd() * 6,
  };
}
function ink(d, a = 1, w = 1, fill = null) {
  const p = new Path2D(d);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill(p);
  }
  if (w > 0) {
    stroke(a, w);
    ctx.stroke(p);
  }
}
function onPaper(x, y, scale, fn) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  fn();
  ctx.restore();
}
function promontory(rd, peaks, span, base, light, fissures = true) {
  // Broken ridgelines, with a slightly different rocky seam in each fold.
  const xs = peaks[0][0],
    end = peaks.at(-1)[0],
    ridge = [];
  let t = 0,
    phase = rd() * 12;
  for (let x = xs; x <= end; x += 1.5) {
    while (t < peaks.length - 2 && x > peaks[t + 1][0]) t++;
    let [u, y] = peaks[t],
      [v, z] = peaks[t + 1],
      k = clamp((x - u) / (v - u), 0, 1);
    const detail =
      sin(phase + x * 0.047) * 4 +
      sin(phase + x * 0.155) * 3.6 +
      sin(phase + x * 0.44) * 1.55 +
      sin(x * 1.66) +
      rd() * 2;
    ridge.push([x, mix(y, z, k * 0.65 + 0.35 * ease(k)) + detail * span]);
  }
  ctx.save();
  ctx.beginPath();
  for (const [x, y] of ridge) ctx.lineTo(x, y);
  stroke(light * 1.1, 1.28);
  ctx.stroke();
  ctx.lineTo(end, base + 2);
  ctx.lineTo(xs, base + 2);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, min(...peaks.map((p) => p[1])), 0, base);
  g.addColorStop(0, '#171719');
  g.addColorStop(0.8, '#070708');
  g.addColorStop(1, wash);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.clip();
  for (let n = 2; n < ridge.length - 3; n++) {
    const [x, y] = ridge[n],
      dif = ridge[n + 2][1] - ridge[n - 2][1],
      h = base - y,
      tilt = sin(phase + x * 0.026) * 0.26 + cos(x * 0.044) * 0.23 - 0.23;
    if (rd() < 0.23 + 0.4 * (dif > 0 ? 1 : 0)) {
      const len = (rd() * 0.8 + 0.2) * max(0, h),
        v = rd() * 18;
      pathN(
        13,
        (u) => [
          x + tilt * u * len + u * v * sin(2 + 4.2 * u + phase + x * 0.029) + rd() * 1.4,
          y + len * u ** 1.45 + rd() * 1.5,
        ],
        light * (0.08 + rd() * 0.5),
        0.4 + rd() * 0.57,
      );
    }
    if (rd() < 0.28 && fissures) {
      const q = rd() * h * 0.66,
        sx = x + q * tilt;
      for (let i = 0; i < rd() * 13 + 2; i++) {
        const X = sx + (rd() - 0.5) * 28,
          Y = y + q + rd() * 10;
        rectLine(X, Y, X + 2 + rd() * 4, Y - 0.5 + rd(), light * (0.28 + rd() * 0.59), 0.4 + rd() * 0.98);
      }
    }
    if (rd() < 0.08)
      pathN(
        13,
        (k) => [x + tilt * k * h * 1.2 + 2 * sin(k * 8 + x * 0.06) + rd() * 3, y + k * h * 0.94],
        light * 0.66,
        0.84,
      );
  }
  ctx.restore();
  for (let n = 0; n < ridge.length - 5; n += 2) {
    const [x, y] = ridge[n];
    if (rd() < 0.24 && fissures) {
      const r = rd() * 3 + 1;
      for (let j = 0; j < 6; j++)
        printDot(x + rd() * 9, y - r * rd(), 0.45 + rd() * 1.23, light * (0.26 + rd() * 0.57));
    }
  }
}
function pine(rd, x, y, h, lean = 1, light = 0.89) {
  onPaper(x, y, h / 100, () => {
    ctx.scale(lean, 1);
    ink(
      'M-7 0Q1 -8 -4 -35L-1 -42Q-9 -59 -4 -70L-14 -88L-10 -88L0 -71Q-3 -54 5 -43L1 -33Q6 -10 9 0',
      light,
      1.5,
      wash,
    );
    for (let j = 0; j < 5; j++) {
      const u = j - 1.8;
      ink('M' + u + ' -1q-4 -10 -1 -33l3 -8q-9 -13 -5 -26', light * 0.56, 0.82);
    }
    for (let i = 0; i < 7; i++) {
      const dir = i % 2 ? -1 : 1,
        X = -4 - max(0, i - 3) * 2 + (i === 6 ? 0 : dir * (24 + rd() * 22) * (1 - i * 0.094)),
        Y = -45 - i * 8 - rd() * 6,
        start = -32 - i * 8;
      ink('M' + (i > 2 ? -4 : 1) + ' ' + start + 'l' + X * 0.72 + ' -5L' + X + ' ' + Y, light, 2.24);
      for (let j = 0; j < 5; j++) {
        const u = X + rd() * 28 - 14,
          v = Y + rd() * 6;
        rectLine(X, Y, u, v - 3, light, 1.3);
        stroke(light * (0.39 + 0.33 * rd()), 1.12);
        ctx.beginPath();
        for (let k = 0; k < 14; k++) {
          const phi = PI * (0.02 + rd() * 0.97),
            d = 4 + rd() * 5;
          line(u, v, u + cos(phi) * d * 1.22, v - sin(phi) * d);
        }
        ctx.stroke();
      }
    }
  });
}
function tiledRoof(x, y, w, h, temple = true) {
  ctx.save();
  ctx.translate(x, y);
  const top = temple ? 0.34 : 0.53;
  const e = (t) => -h * 0.33 * abs(t) ** 4 + 0.065 * h * cos(t * PI * 1.4),
    ridge = (t) => -h - 0.1 * h * abs(t) ** 6;
  const side = (s) => 'Q' + s * w * 0.64 + ' ' + -0.04 * h + ' ' + s * w * 1.05 + ' ' + -h * 0.45;
  ink(
    'M' +
      -w * top +
      ' ' +
      -h +
      'L' +
      w * top +
      ' ' +
      -h +
      side(1) +
      ' Q0 ' +
      0.4 * h +
      ' ' +
      -w * 1.05 +
      ' ' +
      -h * 0.45 +
      ' Q' +
      -w * 0.64 +
      ' ' +
      -0.04 * h +
      ' ' +
      -w * top +
      ' ' +
      -h,
    0.89,
    1.32,
    wash,
  );
  for (let i = 0; i < 3; i++) pathN(40, (t) => [w * (t * 2 - 1), e(t * 2 - 1) + i * 2], 0.87 - i * 0.12, 1);
  pathN(32, (t) => [w * top * (t * 2 - 1), ridge(t * 2 - 1)], 0.94, 2.1);
  const cnt = Math.round(w / 3);
  for (let j = -cnt; j <= cnt; j++) {
    const u = j / cnt;
    pathN(
      6,
      (t) => [w * u * mix(top, 1, t), mix(ridge(u), e(u), t) + h * 0.13 * sin(PI * t)],
      0.52 + 0.3 * (j % 3 === 0),
      0.77,
    );
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 2; j++) {
      const X = s * (j ? top * w : w),
        Y = j ? -h * 1.1 : -0.36 * h;
      ink(
        'M' +
          (X - 4 * s) +
          ' ' +
          (Y + 3) +
          'q' +
          10 * s +
          ' -3 ' +
          8 * s +
          ' -10q' +
          6 * s +
          ' 6 ' +
          -5 * s +
          ' 12',
        0.88,
        1.43,
        wash,
      );
    }
    rectLine(s * w * 0.89, -h * 0.17, s * w * 0.89, 4, 0.67, 0.9);
    printDot(s * w * 0.89, 5, 1.55, 0.8);
  }
  ctx.restore();
}
function pavilion(x, y, w, h, stages, spire = true) {
  for (let i = 0; i < stages; i++) {
    const r = w * (1 - 0.107 * i),
      ht = h * (1 - 0.07 * i),
      base = y - ht;
    ctx.fillStyle = wash;
    ctx.fillRect(x - r * 0.64, base, r * 1.28, ht);
    for (let n = -3; n <= 3; n++) {
      const cx = x + n * r * 0.205;
      rectLine(cx, base, cx, y, 0.92, 1.83);
      rectLine(cx + 2, base, cx + 2, y, 0.55, 0.73);
      if (n < 3) {
        for (let j = 1; j <= 4; j++)
          rectLine(cx + j * r * 0.041, base + ht * 0.39, cx + j * r * 0.041, y - ht * 0.18, 0.55, 0.72);
      }
    }
    for (let top of [0, 3, ht * 0.66, ht - 3, ht])
      rectLine(x - r * 0.683, base + top, x + r * 0.683, base + top, 0.78, 1.05);
    tiledRoof(x, base, r, ht * 0.83, spire);
    y -= ht * 1.46;
  }
  if (spire) {
    const end = y - h * 0.28;
    rectLine(x, end + 4, x, end - h * 1.57, 1, 1.37);
    for (let j = 0; j < 6; j++) {
      stroke(0.81, 1.07);
      ova(x, end - j * 3.7, 6 - j * 0.81, 1.65);
    }
    printDot(x, end - h * 1.36, 1.87, 0.98);
  }
}
function gatehouse(rd, X, y) {
  onPaper(X, y, 1, () => {
    ink(
      'M-210 -4L-210 -48L-69 -61L-59 -74H60L67 -59L181 -39L190 -5L16 0V-25 C16 -53 -16 -53 -16 -25V0Z',
      0.66,
      1.06,
      wash,
    );
    for (let s of [-1, 1]) {
      ctx.save();
      ctx.scale(s, 1);
      for (let i = 0; i < 12; i++) {
        let x = 65 + 12 * i,
          Y = -60 + i * (s < 0 ? 0.7 : 1.87);
        ink('M' + x + ' ' + Y + 'v-6h7v6h5', 0.67, 1, wash);
      }
      for (let i = 0; i < 9; i++) {
        const h = -62 + i * 6;
        for (let j = 0; j < 17; j++) {
          const x = 22 + rd() * 168,
            Y = h + (x - 55) * 0.15;
          if (Y < -3 && x > 56) rectLine(x, Y, x + rd() * 18, Y + 1.68, 0.22 + rd() * 0.32, 0.74);
        }
      }
      ctx.restore();
    }
    ink('M-66 -1L-58 -68H58L66 -1M-21 0V-26C-21 -56 21 -56 21 -26V0', 0.89, 1.5);
    for (let i = 0; i < 4; i++) rectLine(-62, -70 + i * 3, 62, -70 + i * 3, 0.9, 1);
    for (let i = 0; i < 36; i++) {
      const x = rd() * 106 - 53,
        y = -rd() * 53 - 2;
      if (abs(x) > 23) rectLine(x, y, x + rd() * 7, y, 0.67, 0.76);
    }
    pavilion(0, -72, 76, 30, 2, false);
    for (let s of [-1, 1]) {
      rectLine(s * 56, -69, s * 56, -112, 0.88, 1.04);
      ink('M' + s * 56 + ' -112q18 -7 34 1q-11 -1 -17 6l-17 -1Z', 0.78, 1, wash);
    }
  });
}
function rider(x, y, s, dir) {
  onPaper(x, y, s, () => {
    ctx.scale(dir, 1);
    ink(
      'M-19 -18 Q-21 -30 -10 -30Q1 -28 9 -31L14 -42L16 -50L18 -46L23 -48L21 -44L31 -35 Q31 -29 23 -33L18 -35Q16 -27 17 -22L13 -15L13 -6L17 0L12 0L9 -8L8 -18L-6 -18Q-12 -12 -13 -8L-10 0L-14 0L-18 -9L-14 -17Z',
      1,
      1.4,
      wash,
    );
    ink(
      'M-17 -26Q-28 -27 -30 -10Q-27 -17 -25 -18Q-27 -13 -27 -9L-16 -24M-9 -18L-5 -10L-7 -2M9 -18L22 -12L20 -3M28 -34Q14 -23 5 -39M21 -40L24 -42',
      0.91,
      1.36,
    );
    ink('M-12 -32L-4 -40Q-9 -53 -1 -54Q4 -54 5 -47L12 -41L10 -38L3 -40L6 -32L0 -22H-4L-1 -32Z', 1, 1.14, SS);
    printDot(0, -59, 4.39);
    ink('M-10 -60L-2 -66L9 -61Z', 0.98, 0.91, SS);
    ink('M-3 -56Q-11 -60 -13 -55T-24 -53', 0.89, 1.18);
  });
}
function ancientBridge(x, y) {
  ctx.save();
  ctx.translate(x, y);
  ink(
    'M-171 0Q-134 -3 -91 -38Q0 -114 91 -38Q134 -3 171 0L87 1Q56 -9 44 -29C24 -63 -24 -63 -44 -29Q-56 -9 -87 1L-171 0',
    1,
    1.58,
    wash,
  );
  for (let j = 0; j < 4; j++)
    pathN(92, (k) => [(k - 0.5) * 337, -76 * pow(max(0, sin(PI * k)), 2.12) - j * 3.78], 0.81, 1.15);
  for (let j = 1; j < 20; j++) {
    const k = j / 20,
      x = (k - 0.5) * 337,
      h = -76 * pow(sin(PI * k), 2.12);
    rectLine(x, h + 2, x, h - 16, 0.87, 2.08);
    printDot(x, h - 16, 2.1, 0.85);
    const r = abs(x);
    if (r < 48) rectLine(x * 0.83, h + 2, x * 0.75, -52 + x ** 2 * 0.0064, 0.8, 1);
    else if (r <= 136)
      for (let i = 0; i < 4; i++) rectLine(x, h * 0.76 + i * 2.9, x + 7, h * 0.76 + i * 2.9 + 0.3, 0.56, 0.82);
  }
  ctx.restore();
}
