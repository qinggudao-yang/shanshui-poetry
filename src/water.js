const tide = {
  strip: new Float32Array(4 * 65536),
  dots: new Float32Array(4 * 4096),
  run: new Float32Array(4 * 1024),
  end: 0,
  specks: 0,
  len: 0,
  painter: null,
  maps: [],
  xs: 1,
  ys: 1,
  dx: 0,
  dy: 0,
  depth: 1,
  hand: 0,
  gain: 1,
};
function tideRenderer(gl) {
  const p = gl.createProgram(),
    vao = gl.createVertexArray(),
    buf = gl.createBuffer();
  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
    gl.deleteShader(s);
  }
  compile(
    gl.VERTEX_SHADER,
    '#version 300 es\n' +
      'precision highp float;\n' +
      'layout(location=0) in vec4 vertex;uniform vec3 viewport;uniform highp int mode;\n' +
      'out float density;out float dist;out float radius;\n' +
      'void main(){gl_Position=vec4((vertex.xy/viewport.xy*2.-1.)*vec2(1.,-1.),0.,1.);\n' +
      'radius=abs(vertex.z)*viewport.z;dist=vertex.z*viewport.z;density=vertex.w;\n' +
      'gl_PointSize=mode==1?max(2.,radius*2.):1.;}',
  );
  compile(
    gl.FRAGMENT_SHADER,
    '#version 300 es\n' +
      'precision highp float;uniform highp int mode;\n' +
      'in float density;in float dist;in float radius;out vec4 color;\n' +
      'void main(){float d=mode==1?length(gl_PointCoord-.5)*max(2.,radius*2.):abs(dist);\n' +
      'float a=density*clamp(radius-d,0.,1.);color=vec4(vec3(.965,.976,1.)*a,a);}',
  );
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
  gl.bindVertexArray(null);
  const viewport = gl.getUniformLocation(p, 'viewport'),
    mode = gl.getUniformLocation(p, 'mode');
  let capacity = 0;
  return function () {
    buildTide(null);
    if (!tide.end && !tide.specks) return;
    gl.useProgram(p);
    gl.bindVertexArray(vao);
    gl.uniform3f(viewport, W, H, DPR);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    const size = (tide.end + tide.specks) * 4;
    if (size > capacity) {
      capacity = max(65536, 2 ** Math.ceil(Math.log2(size)));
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
function paintTide(g) {
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = g.fillStyle = '#f4f5fa';
  buildTide(g);
  g.fillStyle = '#060607';
  for (const a of live) {
    if (a.fs < 9 || a.alpha < 0.06) continue;
    g.save();
    g.translate(a.px, a.py - a.detail * 0.18 * a.fs);
    g.rotate(a.rot);
    const w = a.sw * (1 - a.detail * (a.region ? 0.47 : 0.12)),
      h = a.fs * (1 - a.detail * 0.31);
    for (const f of [1.16, 1.04, 1]) {
      g.globalAlpha = 0.43 * a.alpha;
      g.fillRect(-0.5 * w * f, -0.52 * h * f, w * f, h * f * 1.04);
    }
    g.restore();
  }
  g.restore();
}
function doubleTape(v) {
  let n = new Float32Array(v.length * 2);
  n.set(v);
  return n;
}
function draft(x, y, width, alpha) {
  let n = tide.len;
  if (n === tide.run.length) tide.run = doubleTape(tide.run);
  const buf = tide.run;
  if (tide.hand) {
    const u = x - fx,
      v = y - fy,
      d = (u * u + v * v) * tide.radius;
    if (d < 1) {
      const f = (1 - d) ** 2 * tide.hand;
      x += u * f;
      y += v * f;
      alpha *= 1 + f * 1.4;
    }
  }
  if (tide.impulse) {
    const dx = x - flash.x,
      dy = y - flash.y,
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
  buf[n++] = x;
  buf[n++] = y;
  buf[n++] = width;
  buf[n++] = alpha;
  tide.len = n;
}
function bead(x, y, r, a) {
  if (x < -8 || x > W + 8 || y < -8 || y > H + 8 || a < 0.012) return;
  if (tide.hand) {
    const u = x - fx,
      v = y - fy,
      d = (u * u + v * v) * tide.radius;
    if (d < 1) {
      const f = (1 - d) ** 2 * tide.hand;
      x += u * f;
      y += v * f;
      a *= 1 + f;
    }
  }
  if (tide.impulse) {
    const dx = x - flash.x,
      dy = y - flash.y,
      d = dx * dx + dy * dy;
    if (d < 93000) {
      const radius = sqrt(d),
        f = (radius - tide.front) / 47;
      if (abs(f) < 1) {
        const push = (tide.energy * (1 - f * f) ** 2) / max(radius, 7);
        x += dx * push;
        y += dy * push;
        a += 0.31 * push;
      }
    }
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
  b[k++] = r + 0.5 / DPR;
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
      r = max(1 / DPR, 0.5 * w + 0.5 / DPR);
    const scale = r / sqrt(dx * dx + dy * dy + 0.00001),
      nx = -dy * scale,
      ny = dx * scale;
    const a = clamp(d[i + 3] * tide.gain * min(1, w * DPR), 0, 1);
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
// A continuous phase around both map periods avoids a visible restart at a boundary.
