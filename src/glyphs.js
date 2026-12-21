async function typeset(){
  const encoded=/*ALPHA*/;
  let mask;
  if(encoded&&typeof DecompressionStream!=='undefined'&&scene.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'high-performance'})){
    try{
      const raw=atob(encoded),data=new Uint8Array(raw.length);
      for(let i=0;i<data.length;i++)data[i]=raw.charCodeAt(i);
      mask=new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer().catch(()=>null);
    }catch(e){}
  }
  const cv = document.createElement('canvas');
  let maxTex = 4096;
  try {
    const probe = scene.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'high-performance'});
    if (probe) maxTex = probe.getParameter(probe.MAX_TEXTURE_SIZE) || 4096;
  } catch (e) {}
  cv.width = maxTex >= 8192 ? 6144 : 4096;
  let x = 4,
    y = 4,
    lineH = 0;
  const table = new Map();
  // Institutional labels use the same glyph pool as the poems. A glyph is rasterized once per weight.
  for (let tier of [2, 1, 0])
    for (let a of N)
      if (a.l === tier) {
        const f = maxTex<6144?(tier===2?82:tier===1?34:29):(tier===2?98:tier===1?42:35),
          pad = Math.ceil(f * 0.132),
          cell = f + 2 * pad;
        a.box = [
          0,
          0,
          0,
          0,
          tier === 2
            ? max(88, Math.floor(a.size * 1.82))
            : tier === 1
              ? max(42, a.size * 2.15)
              : max(34, a.size * 2.75),
        ];
        a.gly = [];
        for (const letter of a.n) {
          let key = (tier === 2 ? 'b' : tier === 1 ? 's' : 't') + letter;
          let g = table.get(key);
          if (!g) {
            if (x + cell + 3 > cv.width) {
              x = 3;
              y += lineH + 4;
              lineH = 0;
            }
            g = { x, y, letter, tier, cell, sz: f, ratio: cell / f };
            table.set(key, g);
            x += cell + 3;
            lineH = max(cell, lineH);
          }
          a.gly.push(g);
        }
      }
  cv.height = y + lineH + 4;
  // Pack glyphs with identical metrics into rows before making the texture.
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillStyle = '#fff';
  function writeRow(row) {
    if (!row.length) return;
    const a = row[0],
      x = a.x + (a.cell - a.sz) / 2,
      y = a.y + a.cell / 2;
    g.font = (a.tier === 2 ? '600 ' : a.tier ? '500 ' : '400 ') + a.sz + 'px ' + SONG;
    const step = a.cell + 3;
    if ('letterSpacing' in g && row.every((b) => /^[一-鿿]$/.test(b.letter))) {
      const line = row.map((v) => v.letter).join('');
      g.letterSpacing = step - a.sz + 'px';
      if (Math.abs(g.measureText(line).width - step * line.length) < 0.48) {
        g.fillText(line, x, y);
        return;
      }
    }
    g.letterSpacing = '0px';
    g.textAlign = 'center';
    for (const b of row) g.fillText(b.letter, b.x + b.cell * 0.5, b.y + b.cell * 0.5);
    g.textAlign = 'left';
  }
  if(mask&&cv.width===6144){
    const pixels=await mask;
    if(pixels&&pixels.byteLength===cv.width*cv.height){
      for(const b of table.values())b.uv=[b.x/cv.width,b.y/cv.height,b.cell/cv.width,b.cell/cv.height];
      checks.glyphs=table.size;checks.atlas=[cv.width,cv.height];checks.prepress=true;
      return {width:cv.width,height:cv.height,mask:new Uint8Array(pixels)}
    }
  }
  let row = [];
  for (const b of table.values()) {
    b.uv = [b.x / cv.width, b.y / cv.height, b.cell / cv.width, b.cell / cv.height];
    if (row.length && (b.y !== row[0].y || b.tier !== row[0].tier)) {
      writeRow(row);
      row = [];
    }
    row.push(b);
  }
  writeRow(row);

  checks.glyphs = table.size;
  checks.atlas = [cv.width, cv.height];
  return cv;
}

let atlas, render;
// 纹理与实例属性只在启动或 WebGL 上下文恢复时创建。
function bootRenderer() {
  const gl = scene.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
  });
  if (!gl) return software();
  const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096;
  if (Math.max(atlas.height, atlas.width) > maxTex) return software();
  const prog = gl.createProgram();
  function shader(kind, src) {
    let p = gl.createShader(kind);
    gl.shaderSource(p,atlas.mask?src.replace('-.49).a','-.49).r'):src);
    gl.compileShader(p);
    if (!gl.getShaderParameter(p, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(p));
    gl.attachShader(prog, p);
  }
  shader(
    gl.VERTEX_SHADER,
    `#version 300 es
 precision highp float;
 layout(location=0) in vec4 shape;
 layout(location=1) in vec4 uvbox;
 layout(location=2) in vec4 turn;
 uniform vec2 view;
 out vec2 tex;out vec2 alpha;
 void main(){
  vec2 q=vec2(gl_VertexID & 1,gl_VertexID >> 1);
  vec2 v=(q-.5)*shape.zw;
  vec2 p=shape.xy+mat2(turn.x,turn.y,-turn.y,turn.x)*v;
  gl_Position=vec4((p/view*2.-1.)*vec2(1,-1),0.,1.);
  tex=uvbox.xy+q*uvbox.zw;alpha=turn.zw;
 }`,
  );
  shader(
    gl.FRAGMENT_SHADER,
    `#version 300 es
 precision highp float;
 in vec2 tex;in vec2 alpha;
 uniform sampler2D u;
 out vec4 frag;
 void main(){if(alpha.y>.5){
  vec2 edge = smoothstep(vec2(.53),vec2(1.),abs(2.*tex-1.));
  float mask = alpha.x*(1.-edge.x)*(1.-edge.y);
  frag=vec4(vec3(.023,.023,.027)*mask,mask);
 }
 else{float a=min(1.,texture(u,tex,-.49).a*1.14)*alpha.x;frag=vec4(vec3(a),a);} }`,
  );
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  let screen = gl.getUniformLocation(prog, 'view');
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0.023, 0.023, 0.027, 1);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  const v = new Float32Array((N.reduce((i, a) => i + a.gly.length, 0) + 16) * 12);
  gl.bufferData(gl.ARRAY_BUFFER, v.byteLength, gl.DYNAMIC_DRAW);
  for (let i = 0; i < 3; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16);
    gl.vertexAttribDivisor(i, 1);
  }
  function tex(img) {
    let t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    if(img.mask)gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,img.width,img.height,0,gl.RED,gl.UNSIGNED_BYTE,img.mask);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  }
  const type = tex(atlas),
    waterPass = tideRenderer(gl);
  function draw(t, n) {
    if (n === 0) return;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, v, 0, n * 12);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
  }
  // Composite a premultiplied transparent ink layer over live water. When
// the camera or pointer moves the first new frame bypasses the cache.
let pageTex=null,pageFbo=null,tw=0,th=0,valid=false;
const program=gl.createProgram();
function stage(type,source){
 const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
 gl.attachShader(program,shader);gl.deleteShader(shader);
}
stage(gl.VERTEX_SHADER,'#version 300 es\nout vec2 q;void main(){q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(q*2.-1.,0.,1.);}');
stage(gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;in vec2 q;uniform sampler2D ink;out vec4 frag;void main(){frag=texture(ink,q);}');
gl.linkProgram(program);
function pageStart(){
 const w=scene.width,h=scene.height;
 if(!pageTex||tw!==w||th!==h){
   if(pageTex)gl.deleteTexture(pageTex);
   pageTex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,pageTex);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
   gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,h);
   if(!pageFbo)pageFbo=gl.createFramebuffer();
   gl.bindFramebuffer(gl.FRAMEBUFFER,pageFbo);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,pageTex,0);
   valid=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE&&gl.getProgramParameter(program,gl.LINK_STATUS);
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);tw=w;th=h;
 }
 if(!valid)return false;
 gl.bindFramebuffer(gl.FRAMEBUFFER,pageFbo);
 gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.clearColor(.023,.023,.027,1);
 return true;
}
function pageShow(){
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 gl.useProgram(program);gl.bindTexture(gl.TEXTURE_2D,pageTex);
 gl.drawArrays(gl.TRIANGLES,0,3);
}

  checks.tech='WebGL2';
  return function () {
    gl.viewport(0, 0, scene.width, scene.height);
    gl.useProgram(prog);gl.uniform2f(screen,W,H);
    gl.clear(gl.COLOR_BUFFER_BIT);
    waterPass();
    gl.useProgram(prog);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    if(still8>=3&&valid&&lastInk===cacheStamp){pageShow();return;}
    const bake=still8>=2&&pageStart();
    if (drift.intensity && cam.z > 0.55) {
      let count = 0;
      for (const a of live) {
        if (a.alpha < 0.08 || a.fs < 8.6) continue;
        const angle = a.rot,
          h = a.fs * (1 - a.detail * 0.34);
        const y = a.py - a.fs * 0.19 * a.detail;
        v[count++] = a.px;
        v[count++] = y;
        v[count++] = a.sw * (1.39 - a.detail * (a.region ? 0.61 : 0.12));
        v[count++] = h * 1.76;
        v[count++] = 0;
        v[count++] = 0;
        v[count++] = 1;
        v[count++] = 1;
        v[count++] = cos(angle);
        v[count++] = sin(angle);
        v[count++] = min(0.93, a.alpha * 1.28) * ease((a.fs - 7) / 12);
        v[count++] = 1;
      }
      draw(type, count / 12);
    }
    let i = 0;
    for (let a of live) {
      if (a.vector || a.alpha < 0.018) continue;
      const c = cos(a.rot),
        s = sin(a.rot),
        stepX = c * a.fs,
        stepY = s * a.fs;
      let x = a.px - stepX * (a.gly.length - 1) * 0.5,
        y = a.py - stepY * (a.gly.length - 1) * 0.5;
      for (let g of a.gly) {
        const uv = g.uv;
        v[i++] = x;
        v[i++] = y;
        v[i++] = g.ratio * a.fs;
        v[i++] = g.ratio * a.fs;
        v[i++] = uv[0];
        v[i++] = uv[1];
        v[i++] = uv[2];
        v[i++] = uv[3];
        v[i++] = c;
        v[i++] = s;
        v[i++] = a.alpha;
        v[i++] = 0;
        x += stepX;
        y += stepY;
      }
    }
    draw(type, i / 12);if(bake){pageShow();lastInk=cacheStamp}
  };
}
function software() {
  const g = scene.getContext('2d');
  checks.tech = 'Canvas 2D';
  return function () {
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.fillStyle = '#060607';
    g.fillRect(0, 0, W, H);
    paintTide(g);
    for (let a of live) {
      if (a.vector || a.alpha < 0.018) continue;
      g.save();
      g.globalAlpha = a.alpha;
      g.translate(a.px, a.py);
      g.rotate(a.rot);
      let at = (-a.fs * (a.gly.length - 1)) / 2;
      for (let f of a.gly) {
        let d = a.fs * f.ratio;
        g.drawImage(atlas, f.x, f.y, f.cell, f.cell, at - d / 2, -d / 2, d, d);
        at += a.fs;
      }
      g.restore();
    }

    g.globalAlpha = 1;
  };
}

// At wide zoom several instances of the same engraving may be visible.
// Rasterize each shape once, then stagger refreshes to avoid simultaneous redraws.
