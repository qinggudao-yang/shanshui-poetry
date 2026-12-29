import { winterDust } from '../theme/registry.js';
import { motion, pointerState, viewState, preferences, MW, MH, drift } from '../app/session.js';
import { min, hypot, max, exp, clamp, abs, ease, rng, sin, mix } from '../shared/math.js';
import { reachQueue, createRunSubmitter } from '../render/reaches.js';
import { deep, mounted } from '../app/depth-state.js';
import { T } from '../art/paint.js';
import { currents } from '../edition/currents.js';
import { winterForks } from './branches.js';
import { atlasState } from '../press/atlas.js';
import { createProgramLoader } from '../render/program.js';
import { createSnowPass } from './snow.js';
import { letter } from './letter.js';
import env from './ground.frag';
import stock from './stock.frag';
import jetVertex from './jet.vert';
import jetFragment from './jet.frag';
export { silkTone, stir, tintVerse, pulseInk, night, winterPass };
// Ink and light share one spatial reference. Anchors stay in the stock map.
const night = {
  open: /** @type {Unfold|null} */ (null),
  cx: 0,
  cy: 0,
  flush: 0,
  rest: 0,
  known: false,
  energy: 0,
  curve: 0,
  spread: 0,
  px: -999,
  py: -999,
};
function pulseInk() {
  const s = night,
    cam = motion.cam,
    d = motion.delta,
    dt = min(0.06, d),
    ptr = pointerState;
  const held = ptr.hover || ptr.mode || pointerState.drag || ptr.inkMode || deep.box;
  if (!s.known) {
    s.cx = cam.x;
    s.cy = cam.y;
    s.known = true;
  }
  let vx = (cam.x - s.cx) * viewState.sx * cam.z,
    vy = (cam.y - s.cy) * viewState.sy * cam.z;
  s.cx = cam.x;
  s.cy = cam.y;
  let sw = hypot(vx, vy) / max(0.003, d),
    x = ptr.mx,
    y = ptr.my;
  let pen = s.px > 0 && x > 0 ? Math.min(1, hypot(x - s.px, y - s.py) / max(1, d * 850)) : 0;
  s.px = x;
  s.py = y;
  if (preferences.paused) {
    s.energy = s.flush = s.curve = 0;
    s.rest = 1;
    return;
  }
  s.energy += (min(1, sw * 0.0016) - s.energy) * (1 - exp(-dt * (sw > 10 ? 9 : 3.2)));
  s.curve += (clamp((vx + 0.4 * vy) / max(1, d * 480), -1, 1) - s.curve) * (1 - exp(-dt * 6.2));
  if (mounted()) s.flush = 0;
  else s.flush += (pen - s.flush) * (1 - exp(-dt * (pen > 0.12 ? 18 : 4.8)));
  s.rest += ((held ? 1 : 0) - s.rest) * (1 - exp(-dt * (held ? 6.3 : 14)));
  s.spread = motion.clock;
}
function silkTone() {
  return T?.winterKind || 0;
}
/** @param {WorldNode} a @param {string} shade */
function tintVerse(a, shade) {
  const ink = T?.winter;
  if (!ink) return shade;
  if (a.carmine && ink.carmine) return ink.carmine;
  return a.l === 2 ? ink.author : a.l === 1 ? ink.title : shade;
}
// A single sweep along real kinship in the poem, with no edges or persistent dimming.
/** @param {WorldNode} a @param {WorldNode|null} focus @param {number} t @param {number} x @param {number} y */
function stir(a, focus, t, x, y) {
  if (!focus || t < 40 || preferences.paused) return 0;
  const poem = focus.l === 2 ? null : focus.l === 1 ? focus : focus.p;
  const author = poem ? poem.p : focus;
  let dt = 0,
    level = 1,
    hold = 0;
  if (focus === a) {
    level = 0.77;
    hold = 0.18;
  } else if (a === author) dt = focus.l ? 240 : 393;
  else if (a === poem) dt = 190;
  else if (focus === author && a.p === author) {
    dt = min(600, 115 + hypot(x - pointerState.fx, y - pointerState.fy) * 1.51);
    level = 0.92;
    hold = 0.13;
  } else if (a.l === 0 && a.p === poem) {
    const gap = abs(a.row - (focus.l ? 0 : focus.row));
    dt = 97 + min(gap, 14) * 33;
    level = (focus.l === 0 && a.unit === focus.unit) || a.keyline ? 0.9 : 0.52;
  } else return 0;
  const n = t - dt - 40;
  return Math.round(255 * level * ease(n / 185) * (1 - (1 - hold) * ease((n - 251) / 438)));
}
/** @param {GL} gl @param {Backdrop} backdrop */
function winterPass(gl, backdrop) {
  /** @param {GL} gl @param {WebGLProgram} p */
  function uniforms(gl, p) {
    const u = /** @type {Uniforms} */ ({ program: p });
    for (const k of [
      'velvet', 'sheet', 'view', 'glove', 'eye', 'tint', 'inkMap', 'paperTex', 'deform', 'margin', 'reserve', 'plate',
      'relief', 'grain', 'gradation', 'bakeLayer', 'tileSize', 'bakedNear', 'bakedFar', 'bakedSilk',
    ])
      u[k] = gl.getUniformLocation(p, k);
    gl.useProgram(p);
    gl.uniform1i(u.inkMap, 1);
    gl.uniform1i(u.relief, 2);
    gl.uniform1i(u.grain, 3);
    gl.uniform1i(u.gradation, 4);
    gl.uniform1i(u.paperTex, 6);
    gl.uniform1i(u.bakedNear, 7);
    gl.uniform1i(u.bakedFar, 8);
    gl.uniform1i(u.bakedSilk, 9);
    return u;
  }

  const link = createProgramLoader(gl);
  const prefix = '#version 300 es\nprecision highp float;\n';
  /** @param {string} v @param {string} f */
  const program = (v, f) => link(prefix + v, prefix + f, uniforms);
  const triangle = 'void main(){vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(2.*q-1.,0,1);}';
  const paperProgram = program(triangle, stock), sampleProgram = program(triangle, env);
  const jets = ['', '#define LIGHT_PAPER\n'].map((flags) => ({
    thread: program(jetVertex, flags + jetFragment),
    glint: program('#define FLECK\n' + jetVertex, flags + '#define FLECK\n' + jetFragment),
  }));
  const snowDraw = createSnowPass(gl);
  const roll = rng(472166);
  let noise = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < noise.length; i++) noise[i] = Math.floor(roll() * 256);
  const grain = gl.createTexture();
  gl.activeTexture(gl.TEXTURE6);
  gl.bindTexture(gl.TEXTURE_2D, grain);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noise);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.activeTexture(gl.TEXTURE0);
  // Stock proofs use the same grain and terrain for all three inks.
  // Only the tint changes. Camera, clock and mask affect the display pass.
  /** @param {Uniforms} p @param {number} kind @returns {BakePainter} */
  function proof(p, kind) {
    return (layer, size) => {
      gl.useProgram(p.program);
      gl.uniform1f(p.tint, kind);
      gl.uniform1i(p.bakeLayer, layer);
      gl.uniform1f(p.tileSize, size);
    };
  }
  backdrop.warm.primeWinter = (kind, count) => {
    const paper = paperProgram();
    if (paper) backdrop.periodic.prime(-kind, proof(paper, kind), count);
    return paper !== undefined;
  };
  /** @type {(Span & {path:WinterPath,j:number,to:number})[]} */
  const spans = [],
    main = { ribbonCount: 0, dustCount: 0, spanCount: 0 },
    all = { ribbonCount: 0, dustCount: 0, spanCount: 0 };
  /** @type {WebGLVertexArrayObject} */
  let ribbon;
  /** @type {WebGLVertexArrayObject} */
  let shower;
  /** @type {ReturnType<typeof reachQueue>} */
  let visible;
  /** @param {Float32Array} array */
  function emit(array) {
    const vao = gl.createVertexArray(),
      buf = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, array, gl.STATIC_DRAW);
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, 16 * i);
    }
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    return vao;
  }
  function generate() {
    const paths = [...currents.filter((c) => c.kind !== 3), ...winterForks()].map(({ p, idx, kind, len }) => {
      const seed = idx * 1.447 + 2.14;
      return {
        p, len, seed, firstDust: 0,
        density: winterDust.density[kind] ?? 0.56,
        branch: kind === 2 || kind === 4 ? 2 : 0,
        polarity: sin(seed + 0.52) < 0 ? -1 : 1,
      };
    });
    const { widthThreshold, wideCount, fineCount } = winterDust;
    /** @param {RiverPoint} v @param {number} density */
    const specks = (v, density) => Math.ceil((v.w > widthThreshold ? wideCount : fineCount) * density);
    const ordered = paths.slice().sort((a, b) => a.branch - b.branch);
    // Ribbon, dust and bounds all share the main-river prefix. Include both
    // endpoints of each span so a segment crossing its boundary cannot vanish.
    for (const path of ordered) {
      const { p, density } = path;
      path.firstDust = all.dustCount;
      for (let j = 0; j < p.length - 1; j += 76) {
        const to = min(p.length - 1, j + 76), firstDust = all.dustCount;
        const firstRibbon = all.ribbonCount;
        // Both banks include the shared endpoint. Each has two degenerate caps.
        const ribbonCount = 4 * (to - j + 2);
        all.ribbonCount += ribbonCount;
        let lo = Infinity, hi = -Infinity, top = Infinity, bot = -Infinity, width = 0;
        for (let k = j; k <= to; k++) {
          const v = p[k];
          if (k < to) all.dustCount += specks(v, density);
          lo = min(lo, v.x);
          hi = max(hi, v.x);
          top = min(top, v.y);
          bot = max(bot, v.y);
          width = max(width, v.w);
        }
        // jet.vert bounds both banks and the outermost fleck (|offset| <= 3.94).
        spans.push({ lo, hi, top, bot, pad: 4.6 * width + 8, firstRibbon,
          ribbonCount, firstDust, dustCount: all.dustCount - firstDust, path, j, to });
      }
      all.spanCount = spans.length;
      if (!path.branch) Object.assign(main, all);
    }
    const ink = new Float32Array(12 * all.ribbonCount),
      dust = new Float32Array(12 * all.dustCount);
    let e = 0;
    for (const { path, j, to } of spans) {
      const { p, seed, branch, density, polarity } = path;
      for (let bank = 0; bank < 2; bank++) {
        const first = e;
        e += 12;
        for (let k = j; k <= to; k++) {
          const n = p[k];
          for (let i = -1; i < 2; i += 2) {
            ink[e++] = n.x;
            ink[e++] = n.y;
            ink[e++] = n.nx;
            ink[e++] = n.ny;
            ink[e++] = n.w;
            ink[e++] = n.s;
            ink[e++] = n.t;
            ink[e++] = i;
            ink[e++] = seed;
            ink[e++] = branch + bank;
            ink[e++] = density;
            ink[e++] = polarity;
          }
        }
        ink.copyWithin(first, first + 12, first + 24);
        ink[first + 10] = 0;
        ink.copyWithin(e, e - 12, e);
        ink[e + 10] = 0;
        e += 12;
      }
    }
    visible = reachQueue(spans, MW, MH);
    // Sample in the original source order to preserve each fleck's seed,
    // writing into its preassigned place in the main/tributary buffer.
    for (const { p, len, seed, branch, density, polarity, firstDust } of paths) {
      let w = firstDust * 12;
      for (let k = 0; k < p.length - 1; k++) {
        const v = p[k],
          r = p[k + 1],
          s0 = v.s,
          l = r.s - s0;
        const copies = specks(v, density);
        for (let j1 = 0; j1 < copies; j1++) {
          const f = roll(),
            s = s0 + l * f,
            nx = mix(v.nx, r.nx, f),
            ny = mix(v.ny, r.ny, f);
          let id = roll(),
            offset = roll() * 2 - 1,
            spark = roll();
          let nudge = roll() < 0.5 ? 0 : 1;
          if (roll() < 0.41) offset = Math.round(offset * 5) / 5 + (roll() - 0.5) * 0.072;
          if (id > 0.848) offset *= 1 + roll() ** 1.6 * 2.8;
          dust[w++] = mix(v.x, r.x, f);
          dust[w++] = mix(v.y, r.y, f);
          dust[w++] = nx;
          dust[w++] = ny;
          dust[w++] = mix(v.w, r.w, f);
          dust[w++] = s;
          dust[w++] = s / len;
          dust[w++] = offset;
          dust[w++] = seed;
          dust[w++] = branch + nudge;
          dust[w++] = density;
          dust[w++] = polarity * (0.1 + spark * 0.9);
        }
      }
    }
    ribbon = emit(ink);
    shower = emit(dust);
  }
  const submitRuns = createRunSubmitter(gl);
  /** @param {Uniforms} program @param {WebGLVertexArrayObject} vao @param {ReachRun[]} runs @param {boolean} dust */
  function submit(program, vao, runs, dust) {
    gl.bindVertexArray(vao);
    submitRuns(
      program.velvet,
      dust ? gl.POINTS : gl.TRIANGLE_STRIP,
      runs,
      dust ? 'firstDust' : 'firstRibbon',
      dust ? 'dustCount' : 'ribbonCount',
    );
  }
  /** @param {boolean} mask @param {number} kind */
  function pass(mask, kind) {
    if (!ribbon) generate();
    const v = viewState,
      m = motion,
      cam = m.cam,
      z = cam.z,
      h = night;
    gl.activeTexture(gl.TEXTURE6);
    gl.bindTexture(gl.TEXTURE_2D, grain);
    gl.activeTexture(gl.TEXTURE0);
    const w = v.W,
      y = v.H,
      sx = v.sx * z,
      sy = v.sy * z;
    let sx0 = cam.x - (w * 0.5) / sx,
      sy0 = cam.y - v.vY / sy,
      t0 = m.clock;
    const gain = deep.resting >= 0.99 ? 0 : atlasState.flow * drift.intensity * motion.ground * (1 - 0.985 * deep.resting);
    const pen = pointerState;
    /** @param {Uniforms} p */
    function setup(p) {
      gl.useProgram(p.program);
      gl.uniform4f(p.sheet, sx0, sy0, 1 / sx, 1 / sy);
      gl.uniform4f(p.view, w, y, v.DPR, z);
      if (letter.run) gl.uniform4f(p.glove, letter.run.x, letter.run.y, 0, letter.run.power * 1.67);
      else gl.uniform4f(p.glove, pen.fx, pen.fy, (1 - h.rest * 0.69) * pen.force, h.flush);
      gl.uniform4f(p.eye, t0, h.energy, h.curve, gain);
      gl.uniform4f(p.deform, mask ? 1 / gl.drawingBufferWidth : 0, 1 / gl.drawingBufferHeight, MW, MH);
      gl.uniform1f(p.tint, kind);
      if (p.bakeLayer) gl.uniform1i(p.bakeLayer, 0);
      if (deep.box && p.reserve) {
        gl.uniform4fv(p.reserve, deep.box.reserve);
        gl.uniform4fv(p.plate, deep.box.plate);
      }
      if (p.margin) gl.uniform2f(p.margin, deep.box?.open ?? 0, deep.box?.margin ?? 1);
    }
    const paper = preferences.atmosphere && paperProgram();
    if (paper) {
      const sample = sampleProgram();
      if (sample === undefined) backdrop.warm.wake();
      const open = deep.box?.open ?? 0;
      const baked = !!(sample && backdrop.bake(-kind, open > 0.001 ? 3 : 2, proof(paper, kind)));
      backdrop.draw(() => {
        setup(baked ? sample : paper);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }, open, gain, baked);
    } else if (preferences.atmosphere) {
      if (paper === undefined) backdrop.warm.wake();
      gl.clearColor(T.bgGl[0], T.bgGl[1], T.bgGl[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    if (gain >= 0.002) {
      if (!T.winter) return;
      const variant = jets[T.winter.jet];
      const threads = variant.thread(), glints = variant.glint();
      if (threads && glints) {
        const width = (1 - .59 * ease((z - .47) / .89)) * (1 - .5 * ease((z - .95) / 1.92));
        const runs = visible(sx0 - 24/sx, sy0 - 24/sy, sx0 + (w+24)/sx, sy0 + (y+24)/sy,
          (z >= 1.18 ? main : all).spanCount, width);
        if (runs.length) {
          setup(threads);
          submit(threads, ribbon, runs, false);
          setup(glints);
          submit(glints, shower, runs, true);
          gl.bindVertexArray(null);
        }
      }
    }
    // 飞雪 (kind === 2): single-draw-call GPU falling snow across both map and poem views.
    if (T.snowCount && preferences.atmosphere && deep.resting < 0.99) {
      snowDraw(w, y, v.DPR, z, t0, deep.box, T.snowCount);
    }
  }
  return pass;
}
