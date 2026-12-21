function localSite(f, x, y, w, h, kind, a, cb) {
  const b = f.pose,
    point = { x: b.x + x * b.u, y: b.y + y * b.u, w: w * b.u, h: h * b.u, kind, a };
  f.spots.push(point);
  if (f.ready) hotspot(point.x, point.y, point.w, point.h, kind, a, null, cb);
  return !mode && abs(mx - point.x) < point.w / 2 && abs(my - point.y) < point.h / 2;
}
function column(s, x, y, size, pitch, alpha = 1, font = SONG, weight = 500) {
  [...s].forEach((ch, i) => txt(ch, x, y + pitch * i, size, alpha, font, weight));
}
function seal(x, y, s) {
  onPaper(x, y, s / 36, () => {
    ctx.rotate(-0.061);
    stroke(0.97, 1.42);
    ctx.strokeRect(-17.5, -17.5, 35, 35);
    stroke(0.92, 0.58);
    ctx.strokeRect(-15.6, -15.6, 31.2, 31.2);
    for (const [i, ch] of [...'字裡山河'].entries())
      txt(ch, i < 2 ? 7 : -7, i % 2 ? 6.5 : -7, 13.76, 0.93, SONG, 700);
  });
}
function finial(x, y, h) {
  for (const s of [1, -1]) {
    const z = y + s * h;
    rectLine(x, z, x, y, 0.48, 0.68);
    ctx.save();
    ctx.translate(x, z);
    ctx.scale(1, s);
    ink('M-7 1L-7 -7L0 -11L7 -7L7 1L0 -3Z', 0.76, 0.65);
    rectLine(-8, 3, 8, 3, 0.77, 0.8);
    ctx.restore();
  }
}
function signPoem(f, narrow) {
  const a = f.a,
    t = a.n,
    tx = narrow ? 166 : 482,
    ty = narrow ? -256 : -207;
  const hasDot = t.includes('·');
  let col1 = t,
    col2 = '';
  if (hasDot) {
    const idx = t.indexOf('·');
    col1 = t.slice(0, idx);
    col2 = t.slice(idx + 1).replace(/·/g, ' ');
  } else if (t.length > 7) {
    const cut = Math.ceil(t.length * 0.5);
    col1 = t.slice(0, cut);
    col2 = t.slice(cut);
  }
  const split = col2.length > 0;
  let size1, pitch1, size2, pitch2, y2;
  if (!split) {
    size1 = narrow ? min(35, 255 / max(1, col1.length)) : min(54, 345 / max(1, col1.length));
    pitch1 = size1 * 1.25;
  } else if (hasDot) {
    const eff = max(col1.length, col2.length * 0.82 + 0.75);
    size1 = narrow ? min(29, 240 / eff) : min(40, 316 / eff);
    pitch1 = size1 * 1.24;
    size2 = size1 * 0.82;
    pitch2 = size2 * 1.22;
    y2 = ty + pitch1 * 0.65;
  } else {
    const eff = max(col1.length, col2.length + 0.6);
    size1 = size2 = narrow ? min(28, 240 / eff) : min(39, 316 / eff);
    pitch1 = pitch2 = size1 * 1.24;
    y2 = ty + pitch1 * 0.57;
  }
  const gap = size1 * 1.12;
  const spanH = split ? max(pitch1 * col1.length, y2 - ty + pitch2 * col2.length) : pitch1 * col1.length;
  const hot = localSite(
    f,
    tx - (split ? gap * 0.48 : 0),
    ty + spanH * 0.5 - pitch1 * 0.4,
    size1 * (split ? 2.15 : 1.18),
    spanH,
    'heading',
    a,
    readSpace,
  );
  column(col1, tx, ty, size1, pitch1, hot ? 1 : 0.98, KAI, 600);
  if (split) column(col2, tx - gap, y2, size2, pitch2, hot ? 0.98 : 0.92, KAI, 600);

  const u = narrow ? (split ? 96 : 112) : split ? 372 : 394,
    era = a.p.era || '唐',
    text = a.p.n,
    step = narrow ? (text.length > 3 ? 20.5 : 23.5) : text.length > 3 ? 28.5 : 32.5,
    oy = narrow ? -136 : -104;
  const near = localSite(
    f,
    u,
    oy + (text.length - 1.5) * step * 0.5,
    narrow ? 34 : 52,
    (text.length + 3.1) * step,
    'signature',
    a.p,
    () => enterNode(a.p),
  );
  if (era.length === 1) {
    txt(era, u, oy - 1.78 * step, step * 0.57, near ? 1 : 0.66);
  } else {
    const es = step * (era.length > 2 ? 0.44 : 0.5),
      ep = es * 1.16;
    column(era, u, oy - 1.24 * step - (era.length - 0.5) * ep, es, ep, near ? 1 : 0.68);
  }
  rectLine(u, oy - step * 1.2, u, oy - step * 0.78, near ? 0.98 : 0.58, 0.8);
  column(text, u, oy, step * 0.76, step, near ? 1 : 0.9, SONG, 500);
  seal(u, oy + (text.length + 0.54) * step, narrow ? 23.5 : 32.5);
  if (!narrow) finial(556, -104, 131);
}
function reveal(f, i) {
  const m = 1n << BigInt(f.a.k[i].unit);
  if (f.mask) f.mask &= ~m;
  f.selected=f.selected===i&&!f.mask?-1:i;scheduleSave();
  updateBar();
  scheduleSave();
}
function computeFolds(poem,narrow) {
  const key=narrow?'slimLayout':'wideLayout';
  if(poem[key])return poem[key];
  const total=poem.k.length,sp=poem.split,cap=narrow?14:30;
  const folds=[]; let tabs=false;
  if(total<=cap)folds.push([0,total]);
  else if(sp>0&&sp<=cap&&total-sp<=cap){folds.push([0,sp],[sp,total]);tabs=true;}
  else{
    let start=0;const goal=total/Math.ceil(total/cap);
    for(let i=0;i<poem.units.length;i++){
      const u=poem.units[i],next=poem.units[i+1];
      if(!next||next.end+1-start>cap||(total-start>cap&&u.end+1-start>=goal)){
       folds.push([start,u.end+1]);start=u.end+1;
      }
    }
  }
  return poem[key]={folds,stanzaTabs:tabs}
}
function stepFold(dir) {
  const f=topScene();if(!f)return false;
  if(deep.pair&&(W<740||W<H*.93)){
    const count=Math.ceil(f.a.units.length/4);
    if(count<2)return false;
    f.segment=mod((f.segment||0)+dir,count);f.fold=-1;f.selected=f.a.units[f.segment*4].begin;scheduleSave();return true;
  }
  const narrow=deep.pair?W<1690:deep.box?deep.box.narrow:W<785||H>W*1.04;
  if (f.a.l === 2) {
    const pages = Math.ceil(f.a.k.length / 10);
    if (pages <= 1) return false;
    f.shelf=mod((f.shelf||0)+dir,pages);scheduleSave();
    return true;
  }
  const { folds } = computeFolds(f.a, narrow);
  if (folds.length <= 1) return false;
  const cur = f.fold >= 0 && f.fold < folds.length ? f.fold : 0;
  f.fold = mod(cur + dir, folds.length);scheduleSave();
  f.over = -1;
  return true;
}
function verseColumn(f, i, x, y, size, pitch, punc, w) {
  const a = f.a.k[i],
    len = a.n.length,
    total = f.a.k.length,
    masked = Boolean(f.mask & (1n << BigInt(a.unit))),
    h = pitch * (len + 0.48);
  const hot = localSite(f, x, y + pitch * (len - 1) * 0.5, w, h, 'line', a, () => reveal(f, i));
  if (hot) f.over = i;
  const emph = f.over >= 0 ? f.over : f.selected;
  const alpha = emph < 0 ? 0.93 : f.a.k[emph]?.unit === a.unit ? 1 : 0.61;
  if (masked) {
    const rDot = max(1.8, min(3.4, size * 0.088));
    for (let j = 0; j < len; j++) {
      stroke(hot ? 0.9 : 0.37, 1);
      disc(x, y + pitch * j, hot ? rDot * 1.25 : rDot, false);
    }
  } else {
    column(a.n, x, y, size, pitch, alpha, SONG, 500);
  }
  if (punc) {
    const dy = y + pitch * (len - 0.54),
      px = x + size * 0.47;
    const isStop = '。！？；'.includes(a.end);
    if(a.end==='？'||a.end==='！'){
      txt(a.end,px,dy+size*.04,size*.48,alpha*.8,SONG,500);return;
    }
    if (isStop) {
      stroke(0.67 * alpha, max(0.72, size / 31));
      disc(px, dy, max(1.6, size * 0.078), false);
    } else
      onPaper(px, dy, size / 53, () => {
        ctx.globalAlpha *= 0.67 * alpha;
        ink('M-2 7Q1 3 0 2Q-4 1 -3 -2Q-2 -6 2 -4Q7 -1 -1 7Z', 0.83, 0.5, SS);
      });
  }
  return hot;
}
function coupletMark(x, y, h, bright) {
  ctx.save();
  ctx.globalAlpha *= bright ? 1 : 0.62;
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, 'rgba(232,231,228,0)');
  g.addColorStop(0.24, 'rgba(232,231,228,.58)');
  g.addColorStop(0.75, 'rgba(232,231,228,.35)');
  g.addColorStop(1, 'rgba(232,231,228,0)');
  ctx.strokeStyle = g;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  line(x, y, x, y + h);
  ctx.stroke();
  ctx.restore();
}
function drawFoldTabs(f, folds, stanzaTabs, narrow, yTab) {
  const n = folds.length;
  if(narrow&&n>4){
    for(const j of [-1,1]){
      const x=j*106;
      const hot=localSite(f,x,yTab,88,46,'button',f.a,()=>{f.fold=mod(f.fold+j,n);f.over=-1;scheduleSave()});
      txt(j<0?'‹  前叠':'后叠  ›',x,yTab,16,hot?1:.82,SONG);
    }
    txt(cnNum(f.fold+1)+' / '+cnNum(n),0,yTab,14,.78,SONG);return
  }
  const step = narrow ? 68 : 76,
    xStart = (narrow ? -12 : 22) - ((n - 1) * step) * 0.5;
  for (let idx = 0; idx < n; idx++) {
    const x = xStart + idx * step,
      active = f.fold === idx,
      label = stanzaTabs ? (idx === 0 ? '上阕' : '下阕') : cnNum(idx + 1) + '叠';
    const hot = localSite(f, x, yTab, step - 4, narrow?43:34, 'button', f.a, () => {
      f.fold = idx;scheduleSave();
      f.over = -1;
    });
    txt(label, x, yTab, narrow ? 15 : 14.5, active ? 1 : hot ? 0.88 : 0.52, SONG, active ? 600 : 400);
    if (active) rectLine(x - 13, yTab + 10, x + 13, yTab + 10, 0.85, 1.1);
  }
}
function verseLines(f, narrow) {
  f.over=-1;
  if(f.wasNarrow!=null&&f.wasNarrow!==narrow) {
    const previous=computeFolds(f.a,f.wasNarrow).folds[f.fold];
    const row=previous&&f.selected>=previous[0]&&f.selected<previous[1]?f.selected:previous?.[0]??0;
    f.fold=computeFolds(f.a,narrow).folds.findIndex(([s,e])=>row>=s&&row<e)
  }
  f.wasNarrow=narrow;
  const items = f.a.k,
    { folds, stanzaTabs } = computeFolds(f.a, narrow);
  if (f.fold < 0 || f.fold >= folds.length) {
    f.fold = f.selected >= 0 ? max(0, folds.findIndex(([s, e]) => f.selected >= s && f.selected < e)) : 0;
  }
  const [start, end] = folds[f.fold],
    M = end - start,
    slice = items.slice(start, end),
    Lmax = max(...slice.map((k) => k.n.length)),
    uniform = slice.every((k) => k.n.length === slice[0].n.length);

  const cols = [];
  let size, pitch, colW;

  if (!narrow) {
    if (M <= 8 && uniform && M % 2 === 0 && !f.a.split && folds.length === 1) {
      const L = slice[0].n.length,
        pairs = M >> 1;
      size = L <= 5 ? 36.2 : L === 6 ? 33 : L === 7 ? 30.2 : min(27, 236 / L);
      pitch = L <= 5 ? 57 : L === 6 ? 49 : L === 7 ? 43.2 : min(38, 308 / (L - 0.2));
      const x0 = pairs <= 2 ? 242 : 286,
        dx = pairs <= 2 ? 176 : 142,
        inGap = pairs <= 2 ? 72 : 60,
        y0 = -((L - 1) * pitch) * 0.5 - 14;
      colW = pairs <= 2 ? 66 : 58;
      for (let k = 0; k < M; k++) {
        cols.push({
          i: start + k,
          x: x0 - (k >> 1) * dx - (k % 2 ? inGap : 0),
          y: y0,
          len: L,
        });
      }
    } else if (M <= 12) {
      const hasSplit = folds.length === 1 && f.a.split > start && f.a.split < end;
      const totalSteps = max(1, M - 1 + (hasSplit ? 0.72 : 0));
      const stepX = min(62, 548 / totalSteps);
      const spanW = (M > 1 ? totalSteps : 0) * stepX;
      const x0 = min(296, 18 + spanW * 0.5);
      pitch = min(48, 322 / max(4.6, Lmax - 0.2));
      size = min(33, pitch * 0.72);
      const y0 = -max(110, min(176, ((Lmax - 1) * pitch) * 0.5 + 14));
      colW = min(56, stepX * 0.92);
      let curX = x0;
      for (let k = 0; k < M; k++) {
        const idx = start + k;
        if (k > 0) curX -= stepX * (hasSplit && idx === f.a.split ? 1.72 : 1);
        cols.push({ i: idx, x: curX, y: y0, len: items[idx].n.length });
      }
    } else {
      const mid =
        folds.length === 1 && f.a.split >= 4 && M - f.a.split >= 4 ? f.a.split : Math.ceil(M / 4) * 2;
      const upperMax = max(...slice.slice(0, mid).map((k) => k.n.length)),
        lowerMax = max(...slice.slice(mid).map((k) => k.n.length)),
        colsMax = max(mid, M - mid);
      const gap = 36,
        availSpan = (folds.length > 1 ? 354 : 374) - gap;
      pitch = min(27.5, availSpan / max(8.2, upperMax + lowerMax - 1.4));
      size = min(22.5, pitch * 0.81);
      const stepX = min(52, 558 / max(1, colsMax - 1));
      const spanW = (colsMax - 1) * stepX;
      const x0 = min(298, 16 + spanW * 0.5);
      const yTop1 = -208,
        yBot1 = yTop1 + (upperMax - 0.45) * pitch,
        yTop2 = yBot1 + gap,
        yDiv = (yBot1 + (yTop2 - pitch * 0.54)) * 0.5;
      colW = min(48, stepX * 0.92);
      rectLine(x0 - spanW - 14, yDiv, x0 + 14, yDiv, 0.16, 0.65);
      for (let k = 0; k < M; k++) {
        const idx = start + k,
          upper = k < mid,
          colIdx = upper ? k : k - mid;
        cols.push({
          i: idx,
          x: x0 - colIdx * stepX,
          y: upper ? yTop1 : yTop2,
          len: items[idx].n.length,
        });
      }
    }
  } else {
    if (M <= 6) {
      const stepX = min(46, 224 / max(1, M - 1));
      const x0 = min(54, -64 + ((M - 1) * stepX) * 0.5);
      pitch = min(35, 360 / max(5, Lmax));
      size = min(26, pitch * 0.77);
      const y0 = -((Lmax - 1) * pitch) * 0.5 - 16;
      colW = min(44, stepX * 0.92);
      for (let k = 0; k < M; k++) {
        const idx = start + k;
        cols.push({ i: idx, x: x0 - k * stepX, y: y0, len: items[idx].n.length });
      }
    } else if (M === 8 && uniform && !f.a.split && folds.length === 1 && Lmax <= 7) {
      const x0 = 45,
        dx = 59;
      pitch = Lmax <= 5 ? 32.3 : 25.2;
      size = Lmax <= 5 ? 25 : 20.2;
      const y0 = -246,
        tierStep = pitch * (Lmax + 0.62);
      colW = 54;
      for (let k = 0; k < 8; k++) {
        cols.push({
          i: start + k,
          x: x0 - (k >> 1) * dx,
          y: y0 + (k % 2 ? tierStep : 0),
          len: Lmax,
        });
      }
    } else {
      const mid =
        folds.length === 1 && f.a.split >= 3 && M - f.a.split >= 3 ? f.a.split : Math.ceil(M / 4) * 2;
      const upperMax = max(...slice.slice(0, mid).map((k) => k.n.length)),
        lowerMax = max(...slice.slice(mid).map((k) => k.n.length)),
        colsMax = max(mid, M - mid);
      const stepX = min(44, 226 / max(1, colsMax - 1)),
        spanW = (colsMax - 1) * stepX;
      const x0 = min(55, -62 + spanW * 0.5);
      const gap = 32,
        availSpan = (folds.length > 1 ? 430 : 454) - gap;
      pitch = min(26, availSpan / max(8.2, upperMax + lowerMax - 1.4));
      size = min(21, pitch * 0.8);
      const yTop1 = -246,
        yBot1 = yTop1 + (upperMax - 0.45) * pitch,
        yTop2 = yBot1 + gap,
        yDiv = (yBot1 + (yTop2 - pitch * 0.54)) * 0.5;
      colW = min(40, stepX * 0.92);
      rectLine(x0 - spanW - 10, yDiv, x0 + 10, yDiv, 0.16, 0.65);
      for (let k = 0; k < M; k++) {
        const idx = start + k,
          upper = k < mid,
          colIdx = upper ? k : k - mid;
        cols.push({ i: idx, x: x0 - colIdx * stepX, y: upper ? yTop1 : yTop2, len: items[idx].n.length });
      }
    }
  }

  for (const c of cols) {
    const midY = c.y + pitch * (c.len - 1) * 0.5;
    if (abs(f.cx - c.x) < colW * 0.5 && abs(f.cy - midY) < pitch * (c.len + 0.5) * 0.5) f.over = c.i;
  }
  for (const c of cols) {
    verseColumn(f, c.i, c.x, c.y, size, pitch, !narrow || cols.length <= 8, colW);
  }
  const hi = f.over >= 0 ? f.over : f.selected;
  if (hi >= start && hi < end) {
    const targetCol = cols.find((c) => c.i === f.a.units[f.a.k[hi].unit].begin) || cols.find((c) => c.i === hi);
    if (targetCol) {
      coupletMark(
        targetCol.x + size * 0.76,
        targetCol.y - pitch * 0.48,
        pitch * (targetCol.len + 0.45),
        f.over >= 0,
      );
    }
  }
  if (folds.length > 1) drawFoldTabs(f, folds, stanzaTabs, narrow, narrow ? 254 : 202);
}
function prevNext(f, y, compact = false, author = false) {
  const a = f.a,
    offset = compact ? 113 : 194,
    x0 = compact ? 0 : 50;
  const siblings = author ? domains : a.p.k,
    curIdx = author ? a.d : siblings.indexOf(a),
    len = siblings.length;
  for (let s of [-1, 1]) {
    if (len <= 1) continue;
    let b = siblings[mod(curIdx + s, len)];
    if (!author && b === deep.pair?.a) b = siblings[mod(siblings.indexOf(b) + s, len)];
    if (b === a) continue;
    const x = x0 + s * offset;
    const hot = localSite(f, x, y, compact ? 155 : 263, compact ? 54 : 47, 'turn', b, () => enterNode(b));
    const size = compact ? min(15.5, 118 / max(1, b.n.length)) : min(18, 205 / max(1, b.n.length));
    txt(b.n, x, y, size, hot ? 1 : 0.7, SONG);
    ctx.save();
    ctx.translate(x + s * ((compact ? 16 : 21) + size * b.n.length * 0.5), y);
    ctx.scale(s, 1);
    ink('M-4 -7L3 0L-4 7', hot ? 1 : 0.66, 1.34);
    ctx.restore();
  }
  const hot = localSite(f, x0, y, compact ? 54 : 58, 50, 'button', a, () => mark(a));
  onPaper(x0, y, hot ? 1.4 : 1.18, () => star(0, 0, marked.has(a.id)));
}
function riverFoot(f, x, y, u) {
  const t = clock * 0.48,
    id = f.a.volume || f.a.d;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(u, u);
  for (let i = 0; i < 6; i++) {
    const phi = 0.29 * i,
      xx = sin(t + 2.35 * i) * 19,
      stretch = (i % 2 ? 1 : -1) * 53 + 44 * cos(i * 2 + id);
    const at = (k) => [
      k * (716 + stretch) + xx,
      -2 * phi +
        (0.13 + 0.87 * sin(k * PI)) *
          ((13 - i) * sin(9 * k + phi + t * 0.46 + id) + 6 * cos(23 * k - phi + t * 0.3)) +
        i * 2 -
        10 * k,
    ];
    pathN(71, at, 0.1 + 0.04 * cos(phi + i * 0.73), 0.69);
    const v = mod(t * 0.13 + i * 0.138, 1);
    printDot(...at(v), 1.34, 0.64 * sin(PI * v));
  }
  ctx.restore();
}
function fullPoem(f, narrow, left) {
  if (narrow) {
    landscapeAt(f.a, -196, 101, 0.287, 0.84);
    riverFoot(f, -72, 226, 0.37);
  } else {
    const off=deep.box.bias*(left?0:1);
    const wide=f.a.k.length>12;
    landscapeAt(f.a, -745-72*off, -222+108*off, (wide?.86:.98)-off*.022,.96);
    readingCurrent(f,off);
    riverFoot(f, -346, 177, 1.13);
  }
  signPoem(f, narrow);
  verseLines(f, narrow);
  if (!left) prevNext(f, narrow ? 298 : 239, narrow);
}
function bookshelf(f, narrow) {
  const a = f.a,
    total = a.k.length,
    era = a.era || '唐',
    countText = '选' + cnNum(total) + '篇',
    ax = narrow ? 148 : 469,
    ay = narrow ? -226 : -187,
    size = narrow ? (a.n.length > 3 ? 29 : 35) : a.n.length > 3 ? 47 : 58;
  if (narrow) landscapeAt(a, -20, 112, 0.247, 0.74);
  else landscapeAt(a,-752-60*deep.box.bias,-226+95*deep.box.bias,.934);
  column(a.n, ax, ay, size, size * 1.28, 0.99, KAI, 600);
  const end = ay + size * 1.28 * a.n.length;
  seal(ax, end + 6, narrow ? 27 : 38);
  if (!narrow) {
    column(era, ax - 75, ay + 34, 22, 28, 0.72);
    column(countText, ax - 75, ay + 34 + (era.length + 0.75) * 28, 18.5, 29, 0.79);
    finial(551, -69, 151);
  } else {
    column(era + '·' + countText, ax, end + 50, 14.5, 20, 0.72);
  }

  const perPage = 10,
    pages = Math.ceil(total / perPage);
  if (f.shelf == null || f.shelf >= pages) f.shelf = 0;
  const pStart = f.shelf * perPage,
    pEnd = min(total, pStart + perPage),
    pCount = pEnd - pStart;

  if (!narrow) {
    const singleCol = pCount <= 5,
      w = 276,
      rowStep = 76,
      rowsInCol = singleCol ? pCount : 5,
      yStart = -((rowsInCol - 1) * rowStep) * 0.5 - (pages > 1 ? 14 : 4);
    for (let k = 0; k < pCount; k++) {
      const idx = pStart + k,
        b = a.k[idx],
        j = k % 5,
        x = singleCol ? 118 : k < 5 ? 205 : -90,
        y = yStart + j * rowStep,
        start = x - 112,
        numStr = cnNum(idx + 1);
      const hot = localSite(f, x, y, w - 10, 73, 'title', b, () => enterNode(b));
      txt(numStr, start, y - 4, numStr.length > 1 ? 11.5 : 13, hot ? 1 : 0.53, SONG);
      txt(b.n, start + 29, y - 6, min(24.5, 204 / max(1, b.n.length)), hot ? 1 : 0.94, SONG, hot ? 600 : 500, 'left');
      const passage=b.k.find(z=>z.size>15.8)?.q||b.q;
      const preview=passage.length<=19?passage:passage.split(/[，。？！、；]/).filter(Boolean).slice(0,2).join('，')+'…';
      txt(preview, start + 29, y + 23, min(14.5, 204 / max(1, preview.length)), hot ? 0.96 : 0.57, SONG, 400, 'left');
      if (hot) coupletMark(start - 21, y - 24, 66, true);
    }
  } else {
    const rowStep = pCount <= 8 ? 46 : 41,
      yStart = -248;
    for (let k = 0; k < pCount; k++) {
      const idx = pStart + k,
        b = a.k[idx],
        x = -68,
        y = yStart + k * rowStep,
        start = x - 93,
        numStr = cnNum(idx + 1);
      const hot = localSite(f, x + 38, y, 292, rowStep - 1, 'title', b, () => enterNode(b));
      txt(numStr, start - 5, y, numStr.length > 1 ? 12 : 13.5, hot ? 1 : 0.54);
      txt(b.n, start + 23, y, min(20.5, 212 / max(1, b.n.length)), hot ? 1 : 0.91, SONG, 500, 'left');
      if (hot) coupletMark(start - 20, y - 18, rowStep - 4, true);
    }
  }

  if (pages > 1) {
    const yTab = narrow ? 252 : 202,
      step = 66,
      xBase = (narrow ? -52 : 58) - ((pages - 1) * step) * 0.5;
    for (let pg = 0; pg < pages; pg++) {
      const x = xBase + pg * step,
        active = f.shelf === pg;
      const hot = localSite(f, x, yTab, 60, 30, 'button', a, () => {
        f.shelf = pg;scheduleSave();
      });
      txt(cnNum(pg + 1) + '卷', x, yTab, 13.5, active ? 1 : hot ? 0.88 : 0.52, SONG, active ? 600 : 400);
      if (active) rectLine(x - 13, yTab + 10, x + 13, yTab + 10, 0.85, 1.1);
    }
  }
  prevNext(f, narrow ? 298 : 245, narrow, true);
}
function smallPair(f,left){
 const a=f.a,k=a.units,n=k.length;
 if(f.segment==null){
  const range=computeFolds(a,f.wasNarrow??true).folds[f.fold];
  const line=range&&!(f.selected>=range[0]&&f.selected<range[1])?range[0]:f.selected;
  f.segment=Math.floor((a.k[line]?.unit??0)/4)
 }
 const count=Math.ceil(n/4),start=f.segment*4;
 txt(a.n,-152,-107,min(21,208/a.n.length),1,KAI,600,'left');
 txt(a.p.era+'·'+a.p.n,156,-105,14,.8,SONG,500,'right');
 for(let i=start;i<min(start+4,n);i++){
   const u=k[i],y=-61+(i-start)*32;
   const hot=localSite(f,0,y,327,31,'line',a.k[u.begin],()=>reveal(f,u.begin));
   const masked=f.mask&(1n<<BigInt(i));
   const s=masked?'·　·　·　·　·　·　·　·':u.q;
   txt(s,0,y,min(19,326/s.length),hot||a.k[f.selected]?.unit===i?1:.8,SONG);
 }
 if(count>1){
  for(let dir of [-1,1]){
   const x=dir*81,hot=localSite(f,x,71,74,38,'button',a,()=>{f.segment=mod(f.segment+dir,count);f.fold=-1;f.selected=k[f.segment*4].begin;scheduleSave()});
   txt(dir===1?'›':'‹',x,69,25,hot?1:.72,UI)
  }
  txt((f.segment+1)+' / '+count,0,71,13,.85,UI);
 }
 if(!left)prevNext(f,117,true);else if(count===1)riverFoot(f,-136,90,.406)
}

function spreadFolio(f, x, y, u, alpha, narrow, left, mini = false) {
  if (!f || alpha < 0.001) return;
  const before = transitFont,
    scale = paused ? 1 : ease((now - f.created) / 258);
  u *= 0.935 + 0.065 * scale;
  f.pose = { x, y, u };
  f.ready = alpha > 0.42 && scale > 0.38;
  f.spots.length = 0;
  f.cx = (mx - x) / u;
  f.cy = (my - y) / u;
  ctx.save();
  ctx.globalAlpha *= alpha * (0.38 + 0.62 * scale);
  ctx.translate(x, y);
  ctx.scale(u, u);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (scale < 1 || abs(deep.resting - (deep.clean ? 1 : 0)) > 0.003 || (deep.spread > 0 && deep.spread < 1))
    transitFont = DPR * u;
  try {
    if (f.a.l === 2) bookshelf(f, narrow);
    else if (mini) smallPair(f, left);
    else fullPoem(f, narrow, left);
  } finally {
    ctx.restore();
    transitFont = before;
  }
}
function renderSpace() {
  const d = deep,
    b = d.box,
    f = topScene();
  if (!f || !b) return;
  d.active = f;
  const { x, y, narrow, open } = b,
    s = ease(d.spread);
  if (open < 0.002 || abs(x - W / 2) > W + b.bx || abs(y - vY) > H + b.by) return;
  darkSpot(x, y, b.bx * 1.66, b.by * 1.63, open * 0.99);
  const mini = W < 740 || W < H * 0.93,
    slim = W < 1690;
  const pairSize = mini
    ? min((W - 30) / 372, (H - 116) / 573)
    : slim
      ? min((W - 84) / 899, (H - 125) / 669)
      : min(W / 2664, (H - 126) / 660);
  const u = mix(b.u, pairSize, s),
    dx = mini ? 0 : W * 0.236,
    dy = mini ? (H - 108) * 0.233 : 0;
  const narrowMode = s > 0.45 ? slim : narrow;
  if (d.pair) spreadFolio(d.pair, x - dx, y - dy, pairSize, open * s, slim, true, mini);
  spreadFolio(f, x + dx * s, y + dy * s, u, open, narrowMode, false, mini && s > 0.45);
}

// Broader opening on a large display. Keep type larger on a laptop or phone.
const homeScale = () => 1 - .10 * ease((min(innerWidth,innerHeight*1.82)-1640)/680);
