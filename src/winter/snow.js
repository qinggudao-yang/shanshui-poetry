import { createProgramLoader } from '../render/program.js';

// Single instanced draw call for drifting winter snowfall ("落了片白茫茫大地真干净").
// Zero per-frame CPU loop and zero buffer uploads: all 440 multi-depth flakes
// evolve procedurally on the GPU from gl_InstanceID + clock, gently softening
// over the poem text column while staying crystalline over snow paper and woodcuts.
const snowVert = `#version 300 es
precision highp float;
uniform vec4 view, eye, reserve, plate;
uniform vec2 margin;
out vec2 local;
out vec4 flake; // x=alpha, y=depth, z=phase/rot, w=layerKind
float hash(float n){ return fract(sin(n * 127.1 + 311.7) * 43758.5453123); }
float gapTo(vec4 area, vec2 p){
  vec2 d = max(area.xy - p, p - area.zw);
  return max(d.x, d.y);
}
void main(){
  float id = float(gl_InstanceID);
  float r0 = hash(id * 1.13 + 0.17);
  float r1 = hash(id * 2.37 + 1.41);
  float r2 = hash(id * 3.91 + 2.83);
  float r3 = hash(id * 5.17 + 4.19);
  float r4 = hash(id * 7.43 + 6.07);
  // Three depth bands: 50% distant mist, 36% mid drifting crystals, 14% soft near flakes.
  float depth = r2 < 0.50 ? mix(0.10, 0.44, r2 / 0.50)
              : r2 < 0.86 ? mix(0.46, 0.82, (r2 - 0.50) / 0.36)
              :             mix(0.84, 1.00, (r2 - 0.86) / 0.14);
  float t = eye.x;
  float fallSpeed = mix(15.0, 50.0, depth) * (0.82 + 0.36 * r3);
  float windDrift = mix(7.0, 26.0, depth) * (0.65 + 0.70 * r4);
  float swayAmp = mix(10.0, 36.0, depth);
  float swayFreq = mix(0.32, 0.78, r3);
  float pad = 46.0;
  float spanX = view.x + pad * 2.0;
  float spanY = view.y + pad * 2.0;
  float x = mod(r0 * spanX + t * windDrift + sin(t * swayFreq + r1 * 6.2831853) * swayAmp, spanX) - pad;
  float y = mod(r1 * spanY + t * fallSpeed, spanY) - pad;
  float radius = mix(2.5, 7.4, depth) + (depth > 0.82 ? (depth - 0.82) * 32.0 : 0.0);
  radius *= 0.88 + 0.32 * r4;
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  vec2 pos = vec2(x, y) + corner * radius;
  gl_Position = vec4((pos / view.xy * 2.0 - 1.0) * vec2(1.0, -1.0), 0.0, 1.0);
  local = corner;
  float a = mix(0.56, 0.98, depth) * (0.82 + 0.18 * sin(t * 1.15 + id * 0.71));
  if (margin.x > 0.0) {
    float gText = gapTo(reserve, vec2(x, y));
    float inText = 1.0 - smoothstep(-10.0, 34.0, gText);
    a *= mix(1.0, 0.24, inText * margin.x);
  }
  flake = vec4(a, depth, r0 * 6.2831853 + t * (0.28 + 0.45 * r3) * (r4 < 0.5 ? -1.0 : 1.0), r4);
}`;

const snowFrag = `#version 300 es
precision highp float;
in vec2 local;
in vec4 flake;
out vec4 col;
void main(){
  float r = length(local);
  if (r > 1.0) discard;
  float depth = flake.y;
  float ang = atan(local.y, local.x) + flake.z;
  // Gentle 6-fold soft crystal modulation on mid/near flakes; smooth mist dot on far flakes.
  float star = mix(1.0, 0.80 + 0.20 * cos(ang * 6.0), smoothstep(0.36, 0.76, depth));
  float core = 1.0 - smoothstep(0.06, 0.58 * star, r);
  float halo = (1.0 - smoothstep(0.26, 1.0, r)) * (1.0 - core * 0.72);
  // Cool glacial indigo-slate edge rim gives crisp crystal definition on snow-white paper
  // while keeping every flake pure, luminous white — never dirty grey.
  vec3 rimRgb = vec3(0.40, 0.56, 0.72);
  vec3 coreRgb = vec3(1.0, 1.0, 1.0);
  float rimA = halo * mix(0.38, 0.54, depth) * flake.x;
  float coreA = core * mix(0.84, 1.0, depth) * flake.x;
  float a = clamp(rimA + coreA * (1.0 - rimA * 0.35), 0.0, 0.98);
  vec3 rgb = mix(rimRgb, coreRgb, clamp(coreA / max(0.0001, rimA + coreA), 0.0, 1.0));
  col = vec4(rgb * a, a);
}`;

/** @param {GL} gl */
export function createSnowPass(gl) {
  const link = createProgramLoader(gl);
  const prog = link(snowVert, snowFrag, (gl, program) => ({
    program,
    view: gl.getUniformLocation(program, 'view'),
    eye: gl.getUniformLocation(program, 'eye'),
    margin: gl.getUniformLocation(program, 'margin'),
    reserve: gl.getUniformLocation(program, 'reserve'),
    plate: gl.getUniformLocation(program, 'plate'),
  }));
  return /** @param {number} w @param {number} h @param {number} dpr @param {number} z @param {number} clock @param {ReadingBox|null} box @param {number} count */ (w, h, dpr, z, clock, box, count) => {
    const u = prog();
    if (!u) return;
    gl.useProgram(u.program);
    gl.bindVertexArray(null);
    gl.uniform4f(u.view, w, h, dpr, z);
    gl.uniform4f(u.eye, clock, 0, 0, 1);
    gl.uniform2f(u.margin, box?.open ?? 0, box?.margin ?? 1);
    if (box) {
      gl.uniform4fv(u.reserve, box.reserve);
      gl.uniform4fv(u.plate, box.plate);
    } else {
      gl.uniform4f(u.reserve, -9e4, -9e4, -9e4, -9e4);
      gl.uniform4f(u.plate, -9e4, -9e4, -9e4, -9e4);
    }
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
  };
}
