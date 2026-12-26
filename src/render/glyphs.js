import { required } from '../shared/required.js';
import { detailScale } from '../shared/geometry.js';
import glyphVertex from './glyph.vert';
import fragSrc from './glyph.frag';
import { atlasContext, softwareAtlas, typesetAtlas, uploadAtlas } from './glyph-atlas.js';
import { createSoftwareRenderer } from './glyph-software.js';
import { createRevision } from '../shared/revision.js';
import { createGroundTextures, createPaperPass } from './atmosphere.js';
import { createBackdrop } from './backdrop.js';
import { reliefSampler, createAccents } from './relief.js';
import worldVertex from './world.vert';
import reserveFragment from './reserve.frag';
import { createReserve } from './reserve.js';
import { createSurface } from '../engine/renderer.ts';
import { cos, max, sin } from '../shared/math.js';

/** @param {RenderConfig} options */
export function createTextRenderer({
  preferences,
  winterPass,
  silkTone,
  night,
  pointerState,
  MW,
  MH,
  paint,
  nodes,
  ground,
  face,
  encoded,
  live,
  viewState,
  display,
  motion,
  checks,
  drift,
  resting,
  paintTide,
  tideRenderer,
  readOpen,
}) {
  const typeset = () => typesetAtlas({ display, nodes, face, encoded, checks });

  // 纹理与实例属性只在启动或 WebGL 上下文恢复时创建。
  function fallbackRenderer() {
    display.gpuDirect = display.supportsWorldProjection = false;
    const atlas = required(display.atlas, 'glyph atlas');
    display.scene = createSurface(display.scene, 0, atlas);
    display.atlas = softwareAtlas(atlas);
    return createSoftwareRenderer({
      display, checks, ground, nodes, paint, viewState, preferences, motion, MW, MH, drift, paintTide, live,
    });
  }
  function bootRenderer() {
    display.gpuDirect = display.supportsWorldProjection = false;
    const atlas = required(display.atlas, 'glyph atlas');
    const context = atlasContext(display);
    if (!context) return fallbackRenderer();
    const gl = context;
    const prog = gl.createProgram();
    /** @param {WebGLProgram} target @param {number} kind @param {string} src */
    function shader(target, kind, src) {
      const p = gl.createShader(kind);
      if (!p) throw Error('WebGL shader allocation failed');
      gl.shaderSource(p, src.replaceAll('CHANNEL', atlas.mask ? 'r' : 'a'));
      gl.compileShader(p);
      if (!gl.getShaderParameter(p, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(p) ?? 'WebGL compilation failed');
      gl.attachShader(target, p);
      gl.deleteShader(p);
    }
    shader(prog, gl.VERTEX_SHADER, glyphVertex);
    shader(prog, gl.FRAGMENT_SHADER, fragSrc);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog) ?? 'WebGL compilation failed');
    gl.useProgram(prog);
    gl.uniform1i(gl.getUniformLocation(prog, 'relief'), 2);
    let screen = gl.getUniformLocation(prog, 'view'),
      uReserve = gl.getUniformLocation(prog, 'reserve'),
      uInk = gl.getUniformLocation(prog, 'inkCol'),
      uHead = gl.getUniformLocation(prog, 'headCol');

    // Static world-space program: projects all glyphs directly on the GPU
    // during pan/zoom with zero CPU staging and zero bufferSubData traffic.
    const worldProg = gl.createProgram();
    const reserveProg = gl.createProgram();
    for (const program of [worldProg, reserveProg]) {
      const mask = program === reserveProg;
      shader(program, gl.VERTEX_SHADER, '#version 300 es\n' +
        (mask ? '#define MASK_PASS\n' : '') + worldVertex);
      shader(program, gl.FRAGMENT_SHADER, mask ? reserveFragment : fragSrc);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program) ?? 'WebGL compilation failed');
    }
    /** @param {WebGLProgram} program */
    function worldLocations(program) {
      /** @param {string} name */
      const loc = name => gl.getUniformLocation(program, name);
      gl.useProgram(program);
      gl.uniform1i(loc('relief'), 2);
      gl.uniform1i(loc('accents'), 10);
      gl.uniform2f(loc('atlas'), atlas.width, atlas.height);
      gl.uniform2f(loc('worldSize'), MW, MH);
      gl.uniform2f(loc('worldInv'), 1 / MW, 1 / MH);
      const names = ['view','cam','scale','lensInfo','envParams','weights','silk','fp','light',
        'inkCol','headCol','focusInfo'];
      return Object.fromEntries(names.map(name => [name, loc(name)]));
    }
    const worldLoc = worldLocations(worldProg), reserveLoc = worldLocations(reserveProg);
    const syncAccents = createAccents(gl, nodes.length);
    const worldVao = gl.createVertexArray();
    const worldBuf = gl.createBuffer();
    /** @type {ImageSheet|undefined} */
    let worldBuilt;
    let worldCount = 0;
    function syncWorldBuffer() {
      const ver = backdrop.terrain;
      if (worldBuilt === ver && worldCount > 0) return;
      worldBuilt = ver;
      const wStride = 15;
      const bake = reliefSampler(ver, MW, MH);
      const data = new Float32Array(addresses.length * wStride);
      const u32 = new Uint32Array(data.buffer), bytes = new Uint8Array(data.buffer);
      let k = 0;
      for (let idx = 0; idx < nodes.length; idx++) {
        const a = nodes[idx];
        const kind = a.tier === 2 ? 1 : a.tier === 1 ? 2 : 0;
        const half = (a.gly.length - 1) * 0.5;
        const metaPacked =
          a.atlasSide | (kind << 16) | (a.carmine ? 1 << 19 : 0) | ((a.rank || 0) << 20);
        const vert = a.vertical ? 1 : 0;
        const keyl = a.keyline ? 1 : 0;
        const pres = a.pressure || 0;
        const angle = a.ang || 0;
        const dx = (vert ? -sin(angle) : cos(angle)) * a.size;
        const dy = (vert ? cos(angle) : sin(angle)) * a.size;
        const end = a.atlasOffset + a.gly.length;
        for (let j = a.atlasOffset, ch = 0; j < end; j++, ch++) {
          data[k] = a.x;
          data[k + 1] = a.y;
          data[k + 2] = ch - half;
          data[k + 3] = a.size;
          data[k + 4] = a.ang || 0;
          data[k + 5] = a.op || 0;
          data[k + 6] = a.wave || 0;
          data[k + 7] = a.lit || 0;
          data[k + 8] = pres;
          data[k + 9] = a.atlasRatio;
          data[k + 10] = a.id * 2 + vert;
          data[k + 11] = keyl;
          u32[k + 12] = addresses[j];
          u32[k + 13] = metaPacked;
          bake(a.x + dx * (ch - half), a.y + dy * (ch - half), bytes, 4 * (k + 14));
          k += wStride;
        }
      }
      worldCount = k / wStride;
      gl.bindVertexArray(worldVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, worldBuf);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 60, 0);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 60, 16);
      gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 60, 32);
      gl.vertexAttribIPointer(3, 2, gl.UNSIGNED_INT, 60, 48);
      gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, 60, 56);
      for (let i = 0; i < 5; i++) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribDivisor(i, 1);
      }
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    }
    /** @param {ThemeSpec} color @param {boolean} isReserve */
    function bindWorldUniforms(color, isReserve) {
      const gf = required(display.gpuFrame, 'projection frame');
      const { cam } = motion;
      const fx = 1 / (MW * cam.z * viewState.sx),
        fy = 1 / (MH * cam.z * viewState.sy);
      const wLoc = isReserve ? reserveLoc : worldLoc;
      gl.useProgram(isReserve ? reserveProg : worldProg);
      gl.uniform2f(wLoc.focusInfo, gf.focusStrength, gf.farLimit);
      gl.bindVertexArray(worldVao);
      gl.uniform2f(wLoc.view, viewState.W, viewState.H);
      gl.uniform4f(wLoc.cam, cam.x, cam.y, cam.z, viewState.vY);
      gl.uniform4f(wLoc.scale, viewState.sx * cam.z, viewState.sy * cam.z, viewState.sc * cam.z, gf.force);
      gl.uniform4f(wLoc.lensInfo, gf.fx, gf.fy, gf.lens, gf.inv);
      gl.uniform4f(wLoc.envParams, gf.fineInk, gf.relief, gf.far, gf.raise);
      gl.uniform4f(wLoc.weights, gf.w0, gf.w1, gf.w2, gf.w3);
      gl.uniform4f(wLoc.silk, silkTone(), isReserve ? 0 : night.energy, cam.z, isReserve ? 0 : night.curve);
      gl.bindTexture(gl.TEXTURE_2D, type);
      if (isReserve) return;
      gl.uniform4f(wLoc.fp, cam.x / MW - viewState.W * 0.5 * fx, cam.y / MH - viewState.vY * fy, fx, fy);
      gl.uniform4f(wLoc.light, pointerState.fx, pointerState.fy, isReserve ? 0 : night.flush * pointerState.force, 0);
      gl.uniform3fv(wLoc.inkCol, color.inkGl);
      gl.uniform3fv(wLoc.headCol, color.headGl);
    }
    gl.useProgram(prog);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const [red, green, blue] = paint.current.bgGl;
    gl.clearColor(red, green, blue, 1);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    // Cell positions in the atlas are integers. Store them once in source
    // order, then copy one packed pair per letter instead of following a
    // chain of glyph and UV objects every frame. No position quantization.
    gl.uniform2f(gl.getUniformLocation(prog, 'atlas'), atlas.width, atlas.height);
    const stride = 8;
    const addresses = new Uint32Array(nodes.reduce((n, a) => n + a.gly.length, 0));
    let offset = 0;
    for (const a of nodes) {
      a.atlasOffset = offset;
      a.atlasRatio = a.gly[0]?.ratio || 1;
      a.atlasSide = a.gly[0]?.cell || 0;
      for (const letter of a.gly) addresses[offset++] = letter.x | (letter.y << 16);
    }
    const v = new Float32Array(addresses.length * stride);
    const staged = new Int32Array(nodes.length);
    const tiles = new Uint32Array(v.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, v.byteLength, gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 32, 16);
    gl.vertexAttribIPointer(2, 2, gl.UNSIGNED_INT, 32, 24);
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribDivisor(i, 1);
    }
    const type = uploadAtlas(gl, display),
      waterPass = tideRenderer(gl);
    const reserve = createReserve(gl);
    // Stage atlas text first. Large cached text joins this buffer only
    // for its water reserve. Upload once, draw the two ranges separately.
    /** @param {WorldNode} a @param {number} i @param {number} size @param {number} kind */
    function append(a, i, size, kind) {
      if (a._rot !== a.rot) {
        a._rot = a.rot;
        a._cos = a.rot ? cos(a.rot) : 1;
        a._sin = a.rot ? sin(a.rot) : 0;
      }
      const c = a._cos, s = a._sin;
      const dx = (a.vertical ? -s : c) * size,
        dy = (a.vertical ? c : s) * size;
      let x = a.px - dx * (a.gly.length - 1) * 0.5,
        y = a.py - dy * (a.gly.length - 1) * 0.5;
      const dim = a.atlasRatio * size,
        // 0..15 cell, 16..18 kind, 19 vermilion, 20..27 relay level.
        packed = a.atlasSide | (kind << 16) | ((a.relay || 0) << 20) | (a.carmine ? 1 << 19 : 0),
        alpha = a.alpha;
      const end = a.atlasOffset + a.gly.length;
      for (let j = a.atlasOffset; j < end; j++) {
        v[i] = x;
        v[i + 1] = y;
        v[i + 2] = dim;
        v[i + 3] = alpha;
        v[i + 4] = c;
        v[i + 5] = s;
        tiles[i + 6] = addresses[j];
        tiles[i + 7] = packed;
        i += stride;
        x += dx;
        y += dy;
      }
      return i;
    }
    let reserved = false,
      inkCount = 0,
      total = 0;
    /** @param {boolean} includeOutlines */
    function stageInk(includeOutlines) {
      let i = 0;
      staged.fill(-1);
      for (let index = 0; index < live.length; index++) {
        const a = live[index];
        if (a.vector || a.alpha < 0.018) continue;
        staged[a.id] = i;
        i = append(a, i, a.fs, a.tier === 2 ? 1 : a.tier === 1 ? 2 : 0);
      }
      inkCount = i / stride;
      if (includeOutlines) {
        for (let index = 0; index < live.length; index++) {
          const a = live[index];
          if (!a.vector || a.alpha < 0.06) continue;
          const size = detailScale(a.fs, a.detail, a.tier);
          i = append(a, i, size, 4);
        }
      }
      total = i / stride;
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      if (i) gl.bufferSubData(gl.ARRAY_BUFFER, 0, v, 0, i);
    }
    function updateLights() {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      let lo = -1, hi = 0;
      const flush = () => { if (lo >= 0) gl.bufferSubData(gl.ARRAY_BUFFER, lo * 4, v, lo, hi - lo); };
      for (const a of display.relights.sort((a, b) => staged[a.id] - staged[b.id])) {
        const start = staged[a.id];
        if (start < 0) continue;
        const count = a.gly.length * stride;
        for (let i = start + 7; i < start + count; i += stride)
          tiles[i] = (tiles[i] & 0xfffff) | (a.relay << 20);
        if (lo < 0 || start > hi) {
          flush();
          lo = start;
        }
        hi = max(hi, start + count);
      }
      flush();
      display.lastInk = -1;
    }
    function drawReserve() {
      gl.useProgram(prog);
      gl.uniform2f(screen, viewState.W, viewState.H);
      gl.uniform4f(silker, silkTone(), 0, 0, 0);
      gl.uniform1i(uReserve, 1);
      gl.bindTexture(gl.TEXTURE_2D, type);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, total);
    }
    // Composite a premultiplied transparent ink layer over live water. When
    // the camera or pointer moves the first new frame bypasses the cache.
    /** @type {WebGLTexture|null} */
    let pageTex = null;
    /** @type {WebGLFramebuffer|null} */
    let pageFbo = null;
    let tw = 0,
      th = 0,
      valid = false;
    const program = gl.createProgram();
    /** @param {number} type @param {string} source */
    function stage(type, source) {
      const shader = gl.createShader(type);
      if (!shader) throw Error('WebGL shader allocation failed');
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    stage(
      gl.VERTEX_SHADER,
      '#version 300 es\nout vec2 q;void main(){q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(q*2.-1.,0.,1.);}',
    );
    stage(
      gl.FRAGMENT_SHADER,
      '#version 300 es\nprecision highp float;in vec2 q;uniform sampler2D ink;out vec4 frag;void main(){frag=texture(ink,q);}',
    );
    gl.linkProgram(program);
    function pageStart() {
      const w = display.scene.width,
        h = display.scene.height;
      if (!pageTex || tw !== w || th !== h) {
        if (pageTex) gl.deleteTexture(pageTex);
        pageTex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, pageTex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
        if (!pageFbo) pageFbo = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, pageFbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, pageTex, 0);
        valid =
          gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE &&
          gl.getProgramParameter(program, gl.LINK_STATUS);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        tw = w;
        th = h;
      }
      if (!valid) return false;
      gl.bindFramebuffer(gl.FRAMEBUFFER, pageFbo);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const [red, green, blue] = paint.current.bgGl;
    gl.clearColor(red, green, blue, 1);
      return true;
    }
    function pageShow() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.useProgram(program);
      gl.bindTexture(gl.TEXTURE_2D, pageTex);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    const reserveRevision = createRevision(), pageRevision = createRevision();
    let reserveKey = -1;
    const prepareGround = createGroundTextures(gl, ground);
    const backdrop = createBackdrop(gl);
    const paperPass = createPaperPass(gl, ground, backdrop);
    const winterDraw = winterPass(gl, backdrop);
    const silker = gl.getUniformLocation(prog, 'silk'),
      fpaper = gl.getUniformLocation(prog, 'fp'),
      liftAt = gl.getUniformLocation(prog, 'light');
    checks.tech = 'WebGL2';
    display.supportsWorldProjection = true;
    return function () {
      const color = paint.current;
      backdrop.begin(motion, viewState, color, preferences.atmosphere, prepareGround());
      const directGpu = !!display.gpuDirect;
      const fixed = display.idleFrames >= 2;
      let geometry = 0, accents = 0;
      const settledReading = resting() >= 0.99;
      const overlayVisible = preferences.atmosphere && !silkTone() &&
        (readOpen ? readOpen() < 0.999 : true) &&
        ground.overlay?.visible(ground.material(color), motion.cam.z);
      const reserveWanted = !settledReading && (drift.intensity > 0 || overlayVisible);
      if (directGpu) {
        syncWorldBuffer();
        const f = required(display.gpuFrame, 'projection frame'), c = motion.cam;
        const revision = syncAccents(f);
        geometry = reserveRevision(display.worldVersion, revision.geometry, silkTone(),
          c.x, c.y, c.z, viewState.W, viewState.H, viewState.vY, viewState.sx, viewState.sy,
          f.force ? f.fx : 0, f.force ? f.fy : 0, f.force, f.focusStrength);
        accents = revision.ink;
        if (!reserveWanted || !worldCount) reserved = false;
        else if (!reserved || geometry !== reserveKey) {
          reserved = reserve(viewState, () => {
            bindWorldUniforms(color, true);
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, worldCount);
            gl.bindVertexArray(null);
          });
          reserveKey = geometry;
        }
      } else if (!fixed) {
        reserveKey = -1;
        const mask = reserveWanted;
        stageInk(mask);
        reserved = mask && total > 0 && reserve(viewState, drawReserve);
      } else if (display.relights.length) updateLights();
      const lit = silkTone() && night.flush + night.energy >= 0.01;
      const inkKey = fixed ? pageRevision(display.cacheStamp, geometry, accents) : -1;
      const reuse = fixed && !lit && valid && display.lastInk === inkKey;
      gl.viewport(0, 0, display.scene.width, display.scene.height);
      const opaqueBackground = !!preferences.atmosphere;
      if (!opaqueBackground) {
        gl.disable(gl.BLEND);
        gl.clearColor(color.bgGl[0], color.bgGl[1], color.bgGl[2], 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      }
      if (silkTone()) winterDraw(reserved, silkTone());
      else if (preferences.atmosphere) paperPass(color, motion, viewState, MW, MH, reserved, readOpen ? readOpen() : 0);
      waterPass(reserved);
      gl.bindVertexArray(null);
      if (reuse) {
        pageShow();
        return;
      }
      const bake = fixed && !lit && !display.relights.length && pageStart();
      if (directGpu) {
        if (worldCount) {
          bindWorldUniforms(color, false);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, worldCount);
          gl.bindVertexArray(null);
        }
        if (bake) {
          pageShow();
          display.lastInk = inkKey;
        }
        return;
      }
      gl.useProgram(prog);
      gl.uniform2f(screen, viewState.W, viewState.H);
      gl.uniform3fv(uInk, color.inkGl);
      const { cam } = motion,
        fx = 1 / (MW * cam.z * viewState.sx),
        fy = 1 / (MH * cam.z * viewState.sy);
      gl.uniform4f(fpaper, cam.x / MW - viewState.W * 0.5 * fx, cam.y / MH - viewState.vY * fy, fx, fy);
      gl.uniform4f(silker, silkTone(), night.energy, cam.z, night.curve);
      gl.uniform4f(liftAt, pointerState.fx, pointerState.fy, night.flush * pointerState.force, 0);
      gl.uniform3fv(uHead, color.headGl);
      gl.uniform1i(uReserve, 0);
      gl.bindTexture(gl.TEXTURE_2D, type);
      if (inkCount) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, inkCount);
      if (bake) {
        pageShow();
        display.lastInk = inkKey;
      }
    };
  }
  return { bootRenderer, fallbackRenderer, typeset };
}
