import { required } from '../shared/required.js';
import { createProgramLoader } from './program.js';

// One full-screen triangle and sparse, instanced silhouettes. Both shaders come from
// the edition. Unit 0 is reserved for type, unit 1 for the water mask.
const vertex = `#version 300 es
out vec2 uv;
void main(){
  vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  uv=vec2(p.x,1.-p.y);
  gl_Position=vec4(2.*p-1.,0.,1.);
}`;

/** @param {GL} gl @param {number} unit */
function repeatingTexture(gl, unit) {
  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.bindTexture(gl.TEXTURE_2D, null);
  gl.activeTexture(gl.TEXTURE0);
  /** @type {ImageSheet} */
  let last;
  return /** @param {ImageSheet} sheet */ (sheet) => {
    if (sheet === last) return;
    last = sheet;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA8,
      sheet.size,
      sheet.size,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      sheet.bytes,
    );
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.activeTexture(gl.TEXTURE0);
  };
}

// A shape is described once in world units. The vertex shader replicates
// it about the nearest lattice point, including when the view crosses a seam.
const instanceVertex = `#version 300 es
precision highp float;
layout(location=0) in vec4 bounds;
uniform vec4 field;
out vec2 local, plane;
flat out float id;
void main(){
  local=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  vec2 d=field.xy+.5*field.zw-bounds.xy;
  vec2 k=round(vec2(3.*d.x+2.*d.y,3.*d.y-2.*d.x)/13.);
  k+=vec2(gl_InstanceID%3-1,gl_InstanceID/3%3-1);
  vec2 w=bounds.xy+vec2(3.*k.x-2.*k.y,2.*k.x+3.*k.y)+local*bounds.zw;
  plane=vec2(3.*w.x+2.*w.y,3.*w.y-2.*w.x)/13.;
  id=float(gl_InstanceID/9)+1.;
  vec2 pos=(w-field.xy)/field.zw;
  gl_Position=vec4(2.*pos.x-1.,1.-2.*pos.y,0.,1.);
}`;

/** @param {GL} gl @param {WebGLProgram} prog */
function paintProgram(gl, prog) {
  /** @param {string} name */
  const loc = (name) => gl.getUniformLocation(prog, name);
  gl.useProgram(prog);
  gl.uniform1i(loc('relief'), 2);
  gl.uniform1i(loc('grain'), 3);
  gl.uniform1i(loc('gradation'), 4);
  gl.uniform1i(loc('lettering'), 1);
  gl.uniform1i(loc('bakedNear'), 7);
  gl.uniform1i(loc('bakedFar'), 8);
  const bakeLayer = loc('bakeLayer'), tileSize = loc('tileSize');
  const area = loc('area'),
    reading = loc('reading');
  const field = loc('field'),
    clock = loc('clock'),
    material = loc('material'),
    zoom = loc('zoom');
  return /** @param {number} x @param {number} y @param {number} w @param {number} h @param {number} t @param {number} z @param {number} m @param {boolean} mask */ (x, y, w, h, t, z, m, mask, open = 0, layer = 0, size = 0) => {
    gl.useProgram(prog);
    gl.uniform4f(field, x, y, w, h);
    gl.uniform1f(clock, t);
    gl.uniform1f(zoom, z);
    gl.uniform1i(material, m);
    if (bakeLayer) {
      gl.uniform1i(bakeLayer, layer);
      gl.uniform1f(tileSize, size);
    }
    if (area) gl.uniform2f(area, mask ? 1 / gl.drawingBufferWidth : 0, 1 / gl.drawingBufferHeight);
    if (reading) gl.uniform3f(reading, open, 1 / Math.max(1, gl.drawingBufferWidth), 1 / Math.max(1, gl.drawingBufferHeight));
  };
}

// Units 2–4 describe the same sheet for the paper, silk, water and type
// passes. Keep them ready even when atmospheric paint is switched off.
/** @param {GL} gl @param {Ground} ground */
export function createGroundTextures(gl, ground) {
  const upload = repeatingTexture(gl, 2);
  repeatingTexture(gl, 3)(ground.tooth());
  const gradation = repeatingTexture(gl, 4);
  return () => {
    const sheet = ground.sheet();
    upload(sheet);
    gradation(ground.gradation());
    return sheet;
  };
}

/** @param {GL} gl @param {Ground} ground @param {Backdrop} backdrop */
export function createPaperPass(gl, ground, backdrop) {
  const overlay = ground.overlay;
  /** @typedef {ReturnType<typeof paintProgram>|null|undefined} Painter */
  /** @type {Painter} */
  let base;
  /** @type {Painter} */
  let sample;
  /** @type {Painter} */
  let detail;
  /** @type {WebGLVertexArrayObject} */
  let vao;
  function* prepare() {
    const link = createProgramLoader(gl);
    const baseProgram = link(vertex, ground.fragment, paintProgram);
    yield;
    const sampleProgram = link(vertex, ground.sampleFragment, paintProgram);
    yield;
    const detailProgram = link(instanceVertex, overlay.fragment, paintProgram);
    yield;
    vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, overlay.bounds, gl.STATIC_DRAW);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribDivisor(0, 9);
    while ((base = baseProgram()) === undefined ||
           (sample = sampleProgram()) === undefined ||
           (detail = detailProgram()) === undefined) yield;
    if (base && sample) {
      const paper = base;
      backdrop.warm.primePaper = (m) => backdrop.periodic.prime(m, proof(paper, m));
    }
  }
  /** @param {ReturnType<typeof paintProgram>} paper @param {number} m @returns {BakePainter} */
  function proof(paper, m) {
    return (layer, size) => paper(0, 0, 1, 1, 0, layer === 1 ? 1.6 : 0.4, m, false, 0, layer, size);
  }
  backdrop.warm.paper = prepare();
  return /** @param {ThemeSpec} color @param {MotionState} config @param {View} v @param {number} width @param {number} height @param {boolean} mask */ (color, { cam, clock: t }, v, width, height, mask, open = 0) => {
    // The current palette's clear colour, water and type are already live
    // while the first coat links. Never composite the preceding theme.
    const undercoat = base;
    if (!undercoat) {
      gl.clearColor(color.bgGl[0], color.bgGl[1], color.bgGl[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      return;
    }
    const dx = 1 / (width * v.sx * cam.z),
      dy = 1 / (height * v.sy * cam.z);
    const w = v.W * dx,
      h = v.H * dy,
      x = cam.x / width - w * 0.5,
      y = cam.y / height - v.vY * dy;
    const m = ground.material(color);
    const ready = sample;
    const baked = !!(ready && backdrop.bake(m, 2, proof(undercoat, m)));
    const paint = baked ? ready : undercoat;
    backdrop.draw(() => {
      paint(x, y, w, h, t, cam.z, m, false, open);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }, open, 1, baked);
    if (open < 0.999 && detail && overlay.visible(m, cam.z)) {
      detail(x, y, w, h, t, cam.z, m, mask, open);
      gl.bindVertexArray(vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, (overlay.bounds.length / 4) * 9);
      gl.bindVertexArray(null);
    }
  };
}

// Software devices sample a prepainted tile in the same world coordinates.
// The current transform remains the owner's (DPR, clipping, etc.).
/** @param {DrawContext} ctx @param {Ground} ground */
export function createPaperPattern(ctx, ground) {
   /** @type {CanvasPattern|null} */
  let pattern;
  /** @type {ImageSheet} */
  let stamp;
  /** @type {ThemeSpec} */
  let palette;
  const transform = new DOMMatrix();
  return /** @param {ThemeSpec} color @param {MotionState} config @param {View} v @param {number} width @param {number} height */ (color, { cam }, v, width, height) => {
    const sheet = ground.sheet();
    if (stamp !== sheet || palette !== color) {
      const cv = document.createElement('canvas');
      cv.width = cv.height = sheet.size;
      const g = required(cv.getContext('2d'), '2D context');
      const data = g.createImageData(sheet.size, sheet.size);
      ground.colorize(data.data, sheet, color);
      g.putImageData(data, 0, 0);
      pattern = ctx.createPattern(cv, 'repeat');
      stamp = sheet;
      palette = color;
    }
    const x = v.sx * cam.z,
      y = v.sy * cam.z;
    transform.a = (3 * x * width) / sheet.size;
    transform.b = (2 * y * height) / sheet.size;
    transform.c = (-2 * x * width) / sheet.size;
    transform.d = (3 * y * height) / sheet.size;
    transform.e = v.W * 0.5 - cam.x * x;
    transform.f = v.vY - cam.y * y;
    if (!pattern) return;
    pattern.setTransform(transform);
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, v.W, v.H);
  };
}
