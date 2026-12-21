'use strict';
const catalogID=/*CATALOG*/;
const $=s=>document.getElementById(s),front=$('front'),scene=$('scene'); let ctx=front.getContext('2d');
const PI=Math.PI,TAU=2*PI,{sin,cos,sqrt,hypot,exp,max,min,abs,atan2,pow}=Math;
const clamp=(x,a,b)=>max(a,min(b,x)),mix=(a,b,t)=>a+(b-a)*t,ease=t=>(t=clamp(t,0,1),t*t*(3-2*t));
const SONG='"Noto Serif SC","Source Han Serif SC","STZhongsong","Songti SC","SimSun",serif',UI='"Microsoft YaHei UI","PingFang SC","Noto Sans SC",sans-serif';
function rng(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}
const portrait = innerWidth < innerHeight * 0.84,
  MW = portrait ? 1380 : 2640,
  MH = portrait ? 2640 : 1360,
  N = [],
  lookup = new Map(),
  domains = [],
  chapters = [],
  rawEdges = [],
  checks = {};
function create(n, l, p, q = '') {
  const a = {
    id: N.length,
    n,
    l,
    p,
    q,
    d: p ? p.d : domains.length,
    k: [],
    rel: [],
    x: 0,
    y: 0,
    size: 12,
    ang: 0,
    op: 1,
    px: 0,
    py: 0,
    z: 1,
    sw: 1,
    sh: 1,
    hot: 0,
  };
  if (p) p.k.push(a);
  N.push(a);
  if (!lookup.has(n)) lookup.set(n, a);
  return a;
}
const lineage = (a) => (a ? (a.l === 2 ? a.n : a.l === 1 ? a.p.n : a.p.p.n + '  /  ' + a.p.n) : '');
const near = (a) => Array.from(new Set([...a.rel, ...a.k, ...(a.p ? [a.p] : [])]));
const cue = (a) => a.why || a.q || a.p.q;
function coupletPeer(a) {
 if(!a||a.l!==0)return null;
 const {begin,end}=a.p.units[a.unit];
 return begin===end?null:a.p.k[a.row===begin?begin+1:begin];
}
// The two periods are (3, 2) and (-2, 3) in units of one region.
// Each move along either axis visits all 13 classes before returning.
const mod = (n, p) => n - p * Math.floor(n / p);
const classOf = (i, j) => mod(i + 5 * j, 13);
const offsets = [
  [1, 0],
  [-1, 0],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 1],
  [-1, -1],
  [-1, 1],
  [2, 0],
  [-2, 0],
  [0, -2],
  [0, 2],
];
const owners = [];
for (const [i, [x, y]] of [[0, 0], ...offsets].entries()) owners[classOf(x, y)] = { x, y, i };
if (new Set(owners.map((v) => v?.i)).size !== 13) throw Error('地图分区不完整');
const textsInWorld = [];
function closestPoint(x, y, target = {}) {
  const u = (x - cam.x) / MW,
    v = (y - cam.y) / MH;
  const i = Math.floor(u + 0.5),
    j = Math.floor(v + 0.5),
    near = owners[classOf(i, j)];
  target.x = x + (near.x - i) * MW;
  target.y = y + (near.y - j) * MH;
  return target;
}
function projectPosition(x, y, out) {
  const dx = x - cam.x,
    dy = y - cam.y;
  const i = Math.floor(dx / MW + 0.5),
    j = Math.floor(dy / MH + 0.5),
    near = owners[classOf(i, j)];
  out.px = W * 0.5 + (dx + (near.x - i) * MW) * sx * cam.z;
  out.py = vY + (dy + (near.y - j) * MH) * sy * cam.z;
  return out;
}

const phrasing = /*PUNCT*/;
const verseSlots = /*verseSlots*/;
function addVerseRegions() {
  const groups = wordsBeyond.flat(),
    coords = verseSlots[portrait ? 1 : 0],
    roll = rng(8326);
  for (const [m, [name, poems, era]] of groups.entries()) {
    const slots = coords[m];
    let k = 0;
    function placeVerse(a) {
      const [x, y, f, ang, ix, iw] = slots[k++];
      Object.assign(a, {
        region: m + 1,
        x,
        y,
        size: f,
        ang,
        op: a.l === 2 ? 0.99 : a.l === 1 ? 0.91 + 0.08 * roll() : 0.48 + 0.31 * roll(),
      });
      if (a.l === 2) Object.assign(a, { cx: x, cy: y, ix, iy: y, iw, ih: iw * 0.49 });
      return a;
    }
    const d = placeVerse(
      create(
        name,
        2,
        null,
        poems
          .slice(0, 4)
          .map((p) => p[0])
          .join('　·　'),
      ),
    );
    d.era = era || '唐';
    const icons = {
      李白: 4,
      王维: 0,
      杜牧: 10,
      杜甫: 8,
      白居易: 7,
      苏轼: 4,
      辛弃疾: 8,
      诗经: 5,
      屈原: 6,
      陶渊明: 0,
      李商隐: 10,
      李清照: 5,
      纳兰性德: 1,
    };
    d.art = 'verse' + (icons[name] ?? [1, 0, 4, 5, 6, 7, 8, 10, 3][(m * 17 + Math.floor(m / 9)) % 9]);
    domains.push(d);
    for (const [title, items, famous, split] of poems) {
      const poem = placeVerse(create(title, 1, d));
      poem.volume = textsInWorld.length;
      poem.famous = new Set(famous || []);
      poem.split = split || 0;
      const [marks,ends]=phrasing[poem.volume];
      poem.units=[];let begin=0;
      for(const end of ends){
        const q=items.slice(begin,end+1).map((n,k)=>n+marks[begin+k]).join('');
        poem.units.push({begin,end,q});begin=end+1;
      }
      poem.q=poem.units[0].q;let u=0;
      poem.lit = 0.5 + 0.5 * cos(poem.x * 0.014 + 2.4 * sin(poem.y * 0.018) + poem.y * 0.009);
      chapters.push(poem);
      textsInWorld.push(poem);
      for (let j = 0; j < items.length; j++) {
        const v = placeVerse(create(items[j], 0, poem, poem.units[u].q));
        // Use part of the reserved 4.2-unit horizontal gutter for small type.
        if(v.size<11.3)v.size+=min(.43,2.45/v.n.length,(11.3-v.size)*.6);
        v.row=j; v.unit=u; v.end=marks[j];v.keyline=poem.famous.has(j);
        v.op=v.size>15?.985:v.keyline?(v.size>=12.4?.946:.71):.36+v.op*.33;
        v.wave=0.57+0.14*poem.lit+0.16*sin(v.id*77.17);
        if(j===poem.units[u].end)u++;
      }
    }
    if (k !== slots.length) throw Error('诗歌坐标与原文未对齐');
  }
}
// Maximise distance between repeated engravings in the cyclic plane.
function separatePrints() {
  const fixed = new Set('李白 王维 杜牧 杜甫 白居易 苏轼 辛弃疾 诗经 屈原 陶渊明 李商隐 李清照 纳兰性德'.split(' ')),
    given = [];
  for (const d of domains
    .filter((a) => a.iw)
    .sort((a, b) => +fixed.has(b.n) - fixed.has(a.n) || b.size - a.size)) {
    if (!fixed.has(d.n)) {
      let score = -1;
      for (let tag of [1, 0, 4, 5, 6, 7, 8, 10, 3]) {
        let near = 1.7,
          cnt = 0;
        const k = 'verse' + tag;
        for (const v of given)
          if (v.art === k) {
            cnt++;
            const p = closestPointTo(v.ix, v.iy, d.ix, d.iy);
            near = min(near, hypot((d.ix - p.x) / MW, (d.iy - p.y) / MH));
          }
        const weight = near - 0.026 * cnt + 0.02 * cos(tag * 37 + d.d);
        if (weight > score) {
          score = weight;
          d.art = k;
        }
      }
    }
    given.push(d);
  }
}
