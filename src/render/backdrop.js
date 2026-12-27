import { createPeriodicBake } from './periodic.js';

// Only the opaque paper is cached. Letter masks, animated details and
// flowing ink are composited afterwards at the display cadence.
/** @param {GL} gl */
function copyProgram(gl) {
  const program = gl.createProgram();
  if (!program) return null;
  for (const [type, source] of /** @type {[number,string][]} */ ([
    [gl.VERTEX_SHADER, `#version 300 es
      void main(){
        vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
        gl_Position=vec4(q*2.-1.,0.,1.);
      }`],
    [gl.FRAGMENT_SHADER, `#version 300 es
      precision highp float;
      uniform sampler2D stock;
      out vec4 color;
      void main(){color=texelFetch(stock,ivec2(gl_FragCoord.xy),0);}`],
  ])) {
    const shader = gl.createShader(type);
    if (!shader) {
      gl.deleteProgram(program);
      return null;
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  gl.uniform1i(gl.getUniformLocation(program, 'stock'), 5);
  return program;
}

/** @param {GL} gl */
export function createBackdrop(gl) {
  const copy = copyProgram(gl);
  const periodic = createPeriodicBake(gl);
  /** @type {{wake: Action, paper?: Generator<boolean|void>, primePaper?: (id:number)=>void, primeWinter?: (kind:number,count?:number)=>boolean}} */
  const warm = { wake() {} };
  const limit = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  /** @type {WebGLTexture|null} */
  let texture = null;
  /** @type {WebGLFramebuffer|null} */
  let target = null;
  let failed = false, enabled = false, stable = false;
  let width = 0, height = 0, x = NaN, y = NaN, z = NaN, sx = NaN, sy = NaN, vY = NaN, dpr = NaN;
  /** @type {ThemeSpec} */
  let theme;
  /** @type {ImageSheet} */
  let sheet;
  let now = 0, clock = 0, opening = NaN, gain = NaN, paintedClock = NaN, refreshAt = -Infinity;

  function release() {
    if (target) gl.deleteFramebuffer(target);
    if (texture) gl.deleteTexture(texture);
    target = texture = null;
  }
  function allocate() {
    if (!(width > 0 && height > 0 && width <= limit && height <= limit)) return false;
    target = gl.createFramebuffer();
    texture = gl.createTexture();
    if (!target || !texture) return false;
    // Unit 5 is dedicated to this copy. The paper shaders sample 2–4 and 6.
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, width, height);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    const complete = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return complete;
  }

  /** @param {MotionState} motion @param {View} view @param {ThemeSpec} color @param {boolean} on @param {ImageSheet} terrain */
  function begin(motion, view, color, on, terrain) {
    periodic.begin(terrain);
    const cam = motion.cam, w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    const resized = width !== w || height !== h;
    if (resized) {
      release();
      failed = false;
    }
    stable = on && enabled && !resized && theme === color && sheet === terrain &&
      x === cam.x && y === cam.y && z === cam.z &&
      sx === view.sx && sy === view.sy && vY === view.vY && dpr === view.DPR;
    if (!stable) refreshAt = -Infinity;
    width = w;
    height = h;
    x = cam.x;
    y = cam.y;
    z = cam.z;
    sx = view.sx;
    sy = view.sy;
    vY = view.vY;
    dpr = view.DPR;
    theme = color;
    sheet = terrain;
    enabled = on;
    now = motion.now;
    clock = motion.clock;
  }

  /** @param {Action} paint */
  function draw(paint, open = 0, intensity = 1, direct = false) {
    if (opening !== open || gain !== intensity) {
      opening = open;
      gain = intensity;
      stable = false;
      refreshAt = -Infinity;
    }
    gl.bindVertexArray(null);
    const paintOpaque = () => {
      gl.disable(gl.BLEND);
      paint();
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    };
    if (direct) {
      if (target) release();
      return paintOpaque();
    }
    if (!copy || !stable || failed) return paintOpaque();
    if (!target && !allocate()) {
      release();
      failed = true;
      return paintOpaque();
    }
    if (refreshAt === -Infinity || (now >= refreshAt && clock !== paintedClock)) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      paintOpaque();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      paintedClock = clock;
      refreshAt = opening >= 0.999 ? Infinity : now + 125;
    }
    gl.disable(gl.BLEND);
    gl.useProgram(copy);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  /** @param {number} material @param {number} count @param {BakePainter} paint */
  function bake(material, count, paint) {
    return periodic.bake(material, count, paint, warm.wake);
  }
  return { begin, draw, bake, periodic, warm, get terrain() { return sheet; } };
}
