import vertex from './stream.vert';
import fans from './fans.vert';
import swimmers from './swimmers.vert';
import { streamMesh } from './stream-mesh.js';
import { reachQueue, createRunSubmitter } from './reaches.js';
import { createProgramLoader } from './program.js';
import { mod } from '../engine/space.ts';

// Water owns the draw closure. The compositor takes its matching preparation
// job once per boot, including when WebGL restores the same context object.
/** @type {WeakMap<GL, (currents: Current[]) => Generator<boolean | void>>} */
const pending = new WeakMap();
/** @param {GL} gl */
export function takeStreamWarmup(gl) {
  const warm = pending.get(gl);
  pending.delete(gl);
  return warm;
}

// streamMesh orders all ribbons before all points. Split only at reach
// boundaries, then relocate both ranges into the original single VBO.
/** @param {GL} gl @param {Current[]} currents @param {WebGLVertexArrayObject} vao */
function* upload(gl, currents, vao) {
  const parts = [];
  /** @type {Span[]} */
  const spans = [];
  let ribbons = 0, points = 0;
  for (const river of currents) {
    if (!river.chunks.length && !river.groups.length) continue;
    // A groups-only river still needs the first batch of brush strokes.
    for (let i = 0; i < Math.max(1, river.chunks.length); i += 3) {
      const { vertices, spans: ranges } = streamMesh([{
        ...river, groups: i ? [] : river.groups, chunks: river.chunks.slice(i, i + 3),
      }]);
      const split = ranges[0].firstDust;
      parts.push({ vertices, split, ribbons, points });
      for (const range of ranges) {
        range.firstRibbon += ribbons;
        range.firstDust += points - split;
        spans.push(range);
      }
      ribbons += split;
      points += vertices.length / 20 - split;
      yield true;
    }
  }
  for (const span of spans) span.firstDust += ribbons;
  const buffer = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, (ribbons + points) * 80, gl.STATIC_DRAW);
  for (let i = 0; i < 5; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 80, 16*i);
  }
  gl.bindVertexArray(null);
  yield;
  for (const part of parts) {
    const { vertices, split } = part;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    if (split) gl.bufferSubData(gl.ARRAY_BUFFER, part.ribbons * 80, vertices, 0, split * 20);
    if (vertices.length > split * 20)
      gl.bufferSubData(gl.ARRAY_BUFFER, (ribbons + part.points) * 80, vertices, split * 20);
    yield true;
  }
  return spans;
}

/** @param {GL} gl @param {string} fragment @param {number} width @param {number} height */
export function createStreams(gl, fragment, width, height) {
  const link = createProgramLoader(gl);
  const program = (detail = '') => link('#version 300 es\n' +
    (detail ? '#define DETAIL_PASS\n' : '') + vertex + detail, fragment, (gl, program) => {
    const u = /** @type {Uniforms} */ ({ program });
    for (const name of ['mode','viewport','projection','timing','periods','wash','area','lettering',
      'cDeep','cBright','cRim','rimGain','wGain','hand','impulse','page','plate','reserve','margin',
      'copyOffset','cells','steps']) u[name] = gl.getUniformLocation(program, name === 'cells' ? 'cells[0]' : name);
    gl.useProgram(program);
    gl.uniform1i(u.lettering, 1);
    gl.uniform2f(u.periods, width, height);
    return u;
  });
  /** @type {Uniforms|null|undefined} */
  let main;
  /** @type {Uniforms|null|undefined} */
  let wind;
  /** @type {Uniforms|null|undefined} */
  let fish;
  const vao = gl.createVertexArray(), empty = gl.createVertexArray();
  const submitRuns = createRunSubmitter(gl);
  /** @type {ReturnType<typeof reachQueue>} */
  let visible;
  pending.set(gl, function* (currents) {
    const riverProgram = program();
    yield;
    const fanProgram = program(fans);
    yield;
    const fishProgram = program(swimmers);
    yield;
    const spans = yield* upload(gl, currents, vao);
    while ((main = riverProgram()) === undefined ||
           (wind = fanProgram()) === undefined ||
           (fish = fishProgram()) === undefined) yield;
    visible = reachQueue(spans, width, height);
  });
  /** @param {Uniforms} u @param {Tide} m @param {View} view @param {PointerModel} pen @param {ThemeSpec} color @param {boolean} reserved */
  function setup(u, m, view, pen, color, reserved) {
    gl.useProgram(u.program);
    gl.uniform3f(u.viewport, view.W, view.H, view.DPR);
    gl.uniform4f(u.projection, m.dx, m.dy, m.xs, m.ys);
    gl.uniform4f(u.timing, m.clock, m.far, m.gain, m.z);
    gl.uniform2f(u.wash, color.ripple, color.curl);
    gl.uniform2f(u.area, reserved ? 1 / gl.drawingBufferWidth : 0, 1 / gl.drawingBufferHeight);
    gl.uniform3fv(u.cDeep, color.waterDeepGl);
    gl.uniform3fv(u.cBright, color.waterBrightGl);
    gl.uniform3fv(u.cRim, color.waterRimGl);
    gl.uniform1f(u.rimGain, color.rimGain);
    gl.uniform1f(u.wGain, color.waterGain);
    gl.uniform4f(u.hand, pen.fx, pen.fy, m.radius, m.hand);
    if (m.impulse && pen.flash) gl.uniform4f(u.impulse, pen.flash.x, pen.flash.y, m.front, m.energy);
    else gl.uniform4f(u.impulse, 0, 0, 0, 0);
    const b = m.aperture;
    gl.uniform2f(u.margin, b?.open ?? 0, b?.margin ?? 1);
    if (b) {
      gl.uniform4f(u.page, b.x, b.y, b.bx, b.by);
      gl.uniform4fv(u.plate, b.plate);
      gl.uniform4fv(u.reserve, b.reserve);
    }
  }
  // Small uniform batches carry one descriptor per visible fan or fish.
  // All samples, oscillation, highlights and normals are evaluated in vertices.
  const batch = new Float32Array(48 * 16);
  let count = 0;
  /** @param {Uniforms} u @param {number} strips @param {number} dots */
  function flush(u, strips, dots) {
    if (!count) return;
    gl.uniform4fv(u.cells, batch, 0, count*16);
    gl.uniform1i(u.mode, 0);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, strips, count);
    gl.uniform1i(u.mode, 1);
    gl.drawArraysInstanced(gl.POINTS, 0, dots, count);
    count = 0;
  }
  /** @param {Uniforms} u @param {Tide} m */
  function drawFans(u, m) {
    const steps = Math.min(112, Math.max(24, Math.ceil(48*Math.sqrt(m.xs*m.ys))));
    gl.uniform1i(u.steps, steps);
    const draw = () => flush(u, 14*(steps*2+4)+24, 3*(steps+1)+20);
    m.fans((c, x, y, size, opacity, level) => {
      batch.set([x,y,size,opacity, c.phase,c.speed,c.turn,c.hand, c.angle,c.tilt,c.kind,c.seed,
        c.n,level,0,0], count*16);
      if (++count === 48) draw();
    });
    draw();
  }
  /** @param {Uniforms} u @param {Tide} m @param {View} view */
  function drawFish(u, m, view) {
    const draw = () => flush(u, 8+7*88+8*28, 10);
    const size = Math.min(3.22, Math.max(.45, (m.xs*m.ys)**.37));
    for (const { p, speed, idx, kind, len } of m.currents) {
      if (kind > 1) continue;
      // Locate the travelling heads, not every sample of every channel.
      for (let s = mod(m.clock*speed*1.7-idx*152,1307); s < len; s += 1307) {
        let l = 0, r = p.length-1;
        while (r-l > 1) {
          const mid = (l+r)>>1;
          if (p[mid].s < s) l = mid;
          else r = mid;
        }
        const q = p[l], next = p[r];
        if (q.t < .02 || q.t > .98 || q.w < 7) continue;
        const f = (s-q.s)/(next.s-q.s);
        const x = q.x + f*(next.x-q.x), y = q.y + f*(next.y-q.y);
        const du = (m.dx+view.W/(2*m.xs)-x)/width, dv = (m.dy+view.H/(2*m.ys)-y)/height;
        const a = Math.round((3*du+2*dv)/13), b = Math.round((3*dv-2*du)/13);
        const power = Math.min(1,(q.w-7)/23)*Math.min(1,11*q.t,11*(1-q.t));
        const turn = Math.atan2(-q.nx*m.ys,q.ny*m.xs)+(speed>0?0:Math.PI);
        const gleam = m.far*power*(.38+.29*Math.sin(q.s*.0051+idx));
        for (let i=a-1; i<=a+1; i++) for (let j=b-1; j<=b+1; j++) {
          const px = (x+(3*i-2*j)*width-m.dx)*m.xs, py = (y+(2*i+3*j)*height-m.dy)*m.ys;
          if (px < -85 || py < -85 || px > view.W+85 || py > view.H+85) continue;
          batch.set([px,py,turn,size,idx,power,gleam,0], count*16);
          if (++count === 48) draw();
        }
      }
    }
    draw();
  }
  return /** @param {Tide} m @param {View} view @param {PointerModel} pen @param {ThemeSpec} color @param {boolean} reserved */ (m, view, pen, color, reserved) => {
    if (!visible) return;
    if (main) {
      setup(main, m, view, pen, color, reserved);
      gl.bindVertexArray(vao);
      const pad = 10 + (m.hand ? 46 : 0) + (m.impulse ? 20 : 0);
      const runs = visible(m.dx-pad/m.xs, m.dy-pad/m.ys,
        m.dx+(view.W+pad)/m.xs, m.dy+(view.H+pad)/m.ys);
      for (let mode=0; mode<2; mode++) {
        gl.uniform1i(main.mode, mode);
        submitRuns(
          main.copyOffset,
          mode ? gl.POINTS : gl.TRIANGLE_STRIP,
          runs,
          mode ? 'firstDust' : 'firstRibbon',
          mode ? 'dustCount' : 'ribbonCount',
        );
      }
    }
    gl.bindVertexArray(empty);
    if (fish) {
      setup(fish, m, view, pen, color, reserved);
      drawFish(fish, m, view);
    }
    if (wind) {
      setup(wind, m, view, pen, color, reserved);
      drawFans(wind, m);
    }
    gl.bindVertexArray(null);
  };
}
