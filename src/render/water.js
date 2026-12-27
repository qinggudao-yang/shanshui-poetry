import { required } from '../shared/required.js';
import { detailScale } from '../shared/geometry.js';
import { createStreams } from './streams.js';
import { marginWeight } from '../shared/margin.js';
import { TAU, abs, clamp, ease, max, min, sqrt } from '../shared/math.js';

/** @param {WaterConfig} options */
export function createWater({ paint, live, pointerState, viewState, buildTide, tideFrame, width, height,
  strokes = createStrokes(pointerState, viewState) }) {
  const { tide } = strokes;
  /** @param {GL} gl */
  function tideRenderer(gl) {
    const p = gl.createProgram(),
      vao = gl.createVertexArray(),
      buf = gl.createBuffer();
    /** @param {number} type @param {string} src */
    function compile(type, src) {
      const s = gl.createShader(type);
      if (!s) throw Error('WebGL shader allocation failed');
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s) ?? 'WebGL compilation failed');
      gl.attachShader(p, s);
      gl.deleteShader(s);
    }
    compile(
      gl.VERTEX_SHADER,
      `#version 300 es
      precision highp float;
      layout(location=0) in vec4 vertex;
      uniform vec3 viewport;
      uniform vec4 mapping;
      uniform highp int mode;
      out float density,dist,radius;
      out vec2 world;
      void main(){
        vec2 pos=vertex.xy;
        gl_Position=vec4((pos/viewport.xy*2.-1.)*vec2(1.,-1.),0.,1.);
        radius=abs(vertex.z)*viewport.z;
        dist=vertex.z*viewport.z;
        density=vertex.w;
        world=mapping.xy+pos*mapping.zw;
        gl_PointSize=mode==1?max(2.,radius*2.):1.;
      }`,
    );
    const fragment = `#version 300 es
      precision highp float;
      uniform highp int mode;
      uniform vec3 cDeep,cBright,cRim;
      uniform vec2 area;
      uniform float wGain,rimGain;
      uniform sampler2D lettering;
      in float density,dist,radius;
      in vec2 world;
      out vec4 color;
      void main(){
        float d=mode==1?length(gl_PointCoord-.5)*max(2.,radius*2.):abs(dist);
        float raw=clamp(radius-d,0.,1.);
        float a=clamp(density*wGain*raw,0.,1.);
        if(area.x>0.) a*=1.-texture(lettering,gl_FragCoord.xy*area).r;
        if(a<.004) discard;
        float lift=clamp(.18+density*1.1+(mode==1?.16:0.),0.,1.);
        vec2 p=.483321947*vec2(3.*world.x+2.*world.y,3.*world.y-2.*world.x);
        float beam=.71*cos(4.*p.x+p.y-3.50)+.29*cos(4.*p.y+2.*p.x-.3);
        float gleam=.61*cos(p.x*6.+p.y*2.-4.36)+.39*cos(3.*p.x-4.*p.y-1.18);
        float band=max(smoothstep(.62,.985,beam),.88*smoothstep(.73,.97,gleam))*rimGain;
        vec3 ink=mix(cDeep,cBright,lift);
        ink=mix(ink,cRim*(.76+.24*lift),band);
        color=vec4(ink*a,a);
      }`;
    compile(gl.FRAGMENT_SHADER, fragment);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p) ?? 'WebGL compilation failed');
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
    gl.bindVertexArray(null);
    const viewport = gl.getUniformLocation(p, 'viewport'),
      mode = gl.getUniformLocation(p, 'mode'),
      uDeep = gl.getUniformLocation(p, 'cDeep'),
      uBright = gl.getUniformLocation(p, 'cBright'),
      uGain = gl.getUniformLocation(p, 'wGain'),
      uArea = gl.getUniformLocation(p, 'area'),
      uRim = gl.getUniformLocation(p, 'cRim'),
      uRimGain = gl.getUniformLocation(p, 'rimGain'),
      uMap = gl.getUniformLocation(p, 'mapping');
    gl.useProgram(p);
    gl.uniform1i(gl.getUniformLocation(p, 'lettering'), 1);
    const streams = createStreams(gl, fragment, width, height);
    let capacity = 0;
    return /** @param {boolean} reserved */ function (reserved) {
      const frame = tideFrame();
      if (!frame.gain) return;
      if (!frame.auxiliary) streams(frame, viewState, pointerState, paint.current, reserved);
      if (!tide.end && !tide.specks) return;
      gl.useProgram(p);
      gl.bindVertexArray(vao);
      gl.uniform3f(viewport, viewState.W, viewState.H, viewState.DPR);
      gl.uniform2f(uArea, reserved ? 1 / gl.drawingBufferWidth : 0, 1 / gl.drawingBufferHeight);
      gl.uniform4f(uMap, frame.dx / width, frame.dy / height, 1 / (frame.xs * width), 1 / (frame.ys * height));
      gl.uniform3fv(uRim, paint.current.waterRimGl);
      gl.uniform1f(uRimGain, paint.current.rimGain);
      gl.uniform3fv(uDeep, paint.current.waterDeepGl);
      gl.uniform3fv(uBright, paint.current.waterBrightGl);
      gl.uniform1f(uGain, paint.current.waterGain);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      const size = (tide.end + tide.specks) * 4;
      if (size > capacity) {
        capacity = max(16384, 2 ** Math.ceil(Math.log2(size)));
        gl.bufferData(gl.ARRAY_BUFFER, capacity, gl.DYNAMIC_DRAW);
      }
      if (tide.end) gl.bufferSubData(gl.ARRAY_BUFFER, 0, tide.strip, 0, tide.end);
      if (tide.specks) gl.bufferSubData(gl.ARRAY_BUFFER, tide.end * 4, tide.dots, 0, tide.specks);
      if (tide.end) {
        gl.uniform1i(mode, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, tide.end / 4);
      }
      if (tide.specks) {
        gl.uniform1i(mode, 1);
        gl.drawArrays(gl.POINTS, tide.end / 4, tide.specks / 4);
      }
    };
  }
  /** @type {HTMLCanvasElement} */
  let layer;
  /** @type {HTMLCanvasElement} */
  let guard;
  /** @param {DrawContext} output */
  function paintTide(output) {
    // Draw into a transparent sheet. Punch a soft reserve only into water,
    // leaving the underlying materials intact on the software path too.
    if (!layer) {
      layer = document.createElement('canvas');
      guard = document.createElement('canvas');
      guard.width = guard.height = 48;
      const ctx = required(guard.getContext('2d'), '2D context');
      const ink = ctx.createRadialGradient(24, 24, 9, 24, 24, 24);
      ink.addColorStop(0, 'black');
      ink.addColorStop(0.48, 'rgba(0,0,0,.84)');
      ink.addColorStop(1, 'transparent');
      ctx.fillStyle = ink;
      ctx.fillRect(0, 0, 48, 48);
    }
    const { W, H, DPR } = viewState;
    if (layer.width !== output.canvas.width || layer.height !== output.canvas.height) {
      layer.width = output.canvas.width;
      layer.height = output.canvas.height;
    }
    const g = required(layer.getContext('2d'), '2D context');
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.clearRect(0, 0, W, H);
    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = g.fillStyle = paint.current.waterCss;
    buildTide(g);
    g.globalCompositeOperation = 'destination-out';
    for (const a of live) {
      if (a.fs < 7 || a.alpha < 0.06) continue;
      g.save();
      g.translate(a.px, a.py);
      g.rotate(a.rot);
      const s = detailScale(a.fs, a.detail, a.tier);
      const d = s * 1.5;
      g.globalAlpha = min(1, a.alpha * 1.32);
      for (let i = 0; i < a.gly.length; i++) {
        const u = (i - (a.gly.length - 1) * 0.5) * s;
        g.drawImage(guard, (a.vertical ? 0 : u) - d * 0.5, (a.vertical ? u : 0) - d * 0.5, d, d);
      }
      g.restore();
    }
    g.restore();
    output.drawImage(layer, 0, 0, layer.width / DPR, layer.height / DPR);
  }
  return { ...strokes, paintTide, tideRenderer };
}

/** @param {PointerModel} pointerState @param {View} viewState */
export function createStrokes(pointerState, viewState) {
  const tide = /** @type {Tide} */ ({
    strip: new Float32Array(4 * 65536),
    dots: new Float32Array(4 * 4096),
    run: new Float32Array(4 * 1024),
    end: 0,
    specks: 0,
    len: 0,
    painter: null,
    maps: /** @type {Tide["maps"]} */ ([]),
    xs: 1,
    ys: 1,
    dx: 0,
    dy: 0,
    depth: 1,
    hand: 0,
    gain: 1,
  });
  /** @param {Float32Array} v */
  function doubleTape(v) {
    let n = new Float32Array(v.length * 2);
    n.set(v);
    return n;
  }
  // Points and strips must be displaced by the very same function: a
  // travelling highlight should not leave its line while the field opens.
  // Return the two spare components through the reusable pass object.
  /** @param {number} x @param {number} y @param {number} alpha */
  function displace(x, y, alpha) {
    const field = tide.aperture;
    if (field) {
      const dx = x - field.x,
        dy = y - field.y;
      const u = dx / field.bx,
        v = dy / field.by;
      const d = u * u * u * u + v * v * v * v;
      if (d < 11) {
        const r = sqrt(sqrt(d));
        const t = field.open * (1 - ease((r - 0.4) / 1.38));
        const f = (0.32 * t) / max(0.25, r);
        x += dx * f;
        y += dy * f;

      }
    }
    if (tide.hand) {
      const u = x - pointerState.fx,
        v = y - pointerState.fy,
        d = (u * u + v * v) * tide.radius;
      if (d < 1) {
        const f = (1 - d) ** 2 * tide.hand;
        x += u * f;
        y += v * f;
        alpha *= 1 + f * 1.4;
      }
    }
    if (tide.impulse && pointerState.flash) {
      const dx = x - pointerState.flash.x,
        dy = y - pointerState.flash.y,
        d = dx * dx + dy * dy;
      if (d < 93000) {
        const radius = sqrt(d),
          f = (radius - tide.front) / 47;
        if (abs(f) < 1) {
          const push = (tide.energy * (1 - f * f) ** 2) / max(radius, 7);
          x += dx * push;
          y += dy * push;
          alpha += 0.31 * push;
        }
      }
    }
    // Apply after pointer impulses so a ripple cannot reignite the reading area.
    if (field) alpha *= 1 - field.open * (1 - 0.29 * marginWeight(field, x, y));
    tide.px = x;
    tide.py = y;
    return alpha;
  }
  /** @param {number} x @param {number} y @param {number} width @param {number} alpha */
  function draft(x, y, width, alpha) {
    let n = tide.len;
    if (n === tide.run.length) tide.run = doubleTape(tide.run);
    const buf = tide.run;
    if (tide.hand || tide.impulse || tide.aperture) {
      alpha = displace(x, y, alpha);
      x = tide.px;
      y = tide.py;
    }
    buf[n++] = x;
    buf[n++] = y;
    buf[n++] = width;
    buf[n++] = alpha;
    tide.len = n;
  }
  /** @param {number} x @param {number} y @param {number} r @param {number} a */
  function bead(x, y, r, a) {
    if (x < -8 || x > viewState.W + 8 || y < -8 || y > viewState.H + 8 || a < 0.012) return;
    if (tide.hand || tide.impulse || tide.aperture) {
      a = displace(x, y, a);
      x = tide.px;
      y = tide.py;
    }
    a = min(1, a * tide.gain);
    if (tide.painter) {
      const g = tide.painter;
      g.globalAlpha = a;
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
      return;
    }
    let k = tide.specks;
    if (k === tide.dots.length) tide.dots = doubleTape(tide.dots);
    const b = tide.dots;
    b[k++] = x;
    b[k++] = y;
    b[k++] = r + 0.5 / viewState.DPR;
    b[k++] = a;
    tide.specks = k;
  }
  function commitStroke() {
    const n = tide.len,
      d = tide.run;
    tide.len = 0;
    if (n < 8) return;
    const g = tide.painter;
    if (g) {
      let w = 0,
        a = 0;
      g.beginPath();
      for (let i = 0; i < n; i += 4) {
        g.lineTo(d[i], d[i + 1]);
        w += d[i + 2];
        a += d[i + 3];
      }
      g.lineWidth = (w * 4) / n;
      g.globalAlpha = min(1, (tide.gain * a * 4) / n);
      g.stroke();
      return;
    }
    let f = tide.end;
    while (f + 2 * n + 8 > tide.strip.length) tide.strip = doubleTape(tide.strip);
    const b = tide.strip;
    // Duplicate both end caps to connect otherwise independent strips without a draw per stroke.
    if (f) {
      b[f] = b[f - 4];
      b[f + 1] = b[f - 3];
      b[f + 2] = b[f - 2];
      b[f + 3] = b[f - 1];
      f += 8;
    }
    for (let i = 0; i < n; i += 4) {
      const j = max(i - 4, 0),
        k = min(i + 4, n - 4);
      const dx = d[k] - d[j],
        dy = d[k + 1] - d[j + 1];
      const w = d[i + 2],
        r = max(1 / viewState.DPR, 0.5 * w + 0.5 / viewState.DPR);
      const scale = r / sqrt(dx * dx + dy * dy + 0.00001),
        nx = -dy * scale,
        ny = dx * scale;
      const a = clamp(d[i + 3] * tide.gain * min(1, w * viewState.DPR), 0, 1);
      const x = d[i],
        y = d[i + 1];
      b[f++] = x + nx;
      b[f++] = y + ny;
      b[f++] = r;
      b[f++] = a;
      b[f++] = x - nx;
      b[f++] = y - ny;
      b[f++] = -r;
      b[f++] = a;
    }
    if (tide.end) {
      const j = tide.end + 4;
      b[j] = b[j + 4];
      b[j + 1] = b[j + 5];
      b[j + 2] = b[j + 6];
      b[j + 3] = b[j + 7];
    }
    tide.end = f;
  }
  return { bead, commitStroke, draft, tide };
}
