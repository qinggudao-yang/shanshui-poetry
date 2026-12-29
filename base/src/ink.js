// 纸墨山河：一个 WebGL2 全屏通道。山河是底稿，水纹、烟岚与飘雪由时间驱动。
// 纹理与着色器只在启动时准备一次，之后每帧只更新相机、时辰与纸墨。

const PAPER_VERTEX = `#version 300 es
out vec2 uv;
void main(){
  vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  uv=vec2(p.x,1.-p.y);
  gl_Position=vec4(2.*p-1.,0.,1.);
}`;

const PAPER_FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv;
uniform vec4 field;
uniform sampler2D relief, grain;
uniform float clock, ripple, curl, energy, open, zoom, flow;
uniform vec3 paper, ink, stone, water, rim, glazeA, glazeB;
uniform vec2 glazeOp;
uniform float glazeDrift, glazeGain;
out vec4 frag;

float tooth(vec2 t){return texture(grain,t).r-.5;}

void main(){
  vec2 w=field.xy+uv*field.zw;
  vec2 p=vec2(3.*w.x+2.*w.y,3.*w.y-2.*w.x)/13.;
  vec4 bed=texture(relief,p);
  float brook=bed.r, bank=bed.b;
  float fibre=texture(grain,p*3.6).g-.5;
  float fleck=texture(grain,p*21.).b-.5;
  float cloud=tooth(p*1.9+vec2(.13,.31));

  vec3 c=paper;
  c+=vec3(fibre*.0080+fleck*.0052+cloud*.0060);

  // 烟岚：两团极淡的光气，随纸墨缓慢漂移。
  vec2 da=uv-(vec2(.24,.27)+vec2(sin(clock*.043),cos(clock*.037))*(glazeDrift*.004));
  vec2 db=uv-(vec2(.76,.19)+vec2(cos(clock*.031),sin(clock*.05))*(glazeDrift*.003));
  float ga=exp(-dot(da,da)*8.5)*glazeOp.x*glazeGain;
  float gb=exp(-dot(db,db)*13.)*glazeOp.y*glazeGain;
  c=mix(c,glazeA,ga);
  c=mix(c,glazeB,gb);

  // 只留一层极淡的岸色，避免大片墨气盖住纸。
  c=mix(c,stone,smoothstep(.15,.85,bank)*.05);

  // 河湖：水色压进纸里，流光随时间移动；漫游越快，水光越亮。
  float wet=smoothstep(.006,.18,brook+cloud*.015)*flow;
  wet*=1.-.3*smoothstep(2.,6.,zoom);
  float speed=.7*ripple;
  float shimmer=sin((p.x*26.+p.y*18.)*6.283*curl-clock*speed+sin(p.y*47.+.4)*.65);
  float glint=pow(max(0.,shimmer*.5+.5),16.);
  float gain=.72+1.05*energy;
  vec3 wetInk=mix(water,ink,.30);
  wetInk=mix(wetInk,rim,min(1.,(.12+.32*glint)*gain));
  c=mix(c,wetInk,wet*(.52+min(.34,.12*glint*gain)));
  float bankLine=exp2(-abs(wet-.6)*26.)*smoothstep(.3,.55,brook)*.08;
  c=mix(c,ink,bankLine);

  c*=1.-.72*open;
  // 开卷处让出一片净纸，替代原版「拨开字海」。
  float q=length((uv-.5)*vec2(1.25,1.));
  float ap=open*(1.-smoothstep(.16,.58,q));
  c=mix(c,paper,ap*.82);

  float vig=distance(uv,vec2(.5))*1.3;
  c*=1.-.05*smoothstep(.42,1.05,vig);
  frag=vec4(c,1.);
}`;

const HILL_VERTEX = `#version 300 es
precision highp float;
layout(location=0) in vec4 bounds;
uniform vec4 field;
out vec2 local, plane, sp;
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
  sp=pos;
  gl_Position=vec4(2.*pos.x-1.,1.-2.*pos.y,0.,1.);
}`;

const HILL_FRAGMENT = `#version 300 es
precision highp float;
in vec2 local, plane, sp;
flat in float id;
uniform float zoom, open, hillGain;
uniform sampler2D relief, grain;
uniform vec3 hillTop, hillShade, hillLine;
out vec4 frag;

float sat(float a){return clamp(a,0.,1.);}
float hair(float d,float width){
  float span=max(width,fwidth(d)*.89);
  return (1.-smoothstep(0.,span,abs(d)))*min(1.,width/span);
}

void main(){
  float x=local.x, y=local.y;
  vec4 ground=texture(relief,plane);
  float quiet=smoothstep(.02,.26,ground.g);
  float mist=1.-smoothstep(.34,1.,abs(x));
  float alpha=mist*(1.-smoothstep(.62,1.,abs(y)))*(1.-.75*quiet)*(1.-smoothstep(1.56,5.3,zoom))*.72;
  if(alpha<=.001) discard;
  float far=1.-smoothstep(.43,1.12,zoom);
  vec3 g=texture(grain,vec2(.919*x+.039*y,id*.15+.289*y)).rgb-.5;
  vec3 st=texture(grain,vec2(.503*x+.073*id,.612*id)).rgb-.5;
  vec3 peak=texture(grain,vec2(.716*x+.457*id,.917*id)).rgb-.5;
  float a=.264*sin(4.1*id), b=.315*cos(2.9*id);
  float wall=exp2(-abs(x-a)*(3.2+sin(2.73*id)));
  float hill=exp2(-abs(x-b+.23)*3.13);
  float foothill=exp2(-abs(x+.21*sin(id*2.81)-.135)*4.6);
  float broken=.232*st.r+.085*st.g+.023*st.b;
  float d=y+(.38*wall+.21*hill+.125+.46*broken+.244*peak.r+.038*peak.g)*mist;
  float n=y+(.16*wall+.312*foothill+.055+broken)*mist;
  float foot=y+.016*g.r;
  float rear=smoothstep(-.04,.024,d);
  float front=smoothstep(-.036,.02,n)*smoothstep(-.9,-.02,y);
  float dry=sat(.54+g.r*.72+g.g*.43+g.b*.71);
  float band=hair(d,.014)+hair(n,.010)*.71;
  float face=sat(.43+st.r*.9+.88*g.g+.19*g.b);
  float pool=1.-smoothstep(-.18,.153,foot+.076*g.r);
  float bank=max(rear,front)*pool;
  float grit=texture(grain,vec2(x*4.1+id*.83,y*.48+x*.41)).b;
  float fleck=smoothstep(.54,.9,grit*.68+dry*.52);
  float nick=abs(g.r*.27+.19*g.g+n);
  float scratch=exp2(-nick*18.)*fleck;
  float bevel=exp2(-abs(d)*5.6);
  float shade=(.7+.31*cos(id+2.3*x))*(.45+.48*face+.23*grit);
  float holes=(band*(.31+.77*fleck)+scratch*.56)*shade;
  float k=bank*.62;
  vec3 rgb=mix(hillTop,hillShade,clamp(.16+.84*front,0.,1.))*(.64+.36*face);
  float edge=band*.78+bevel*.075*dry;
  rgb=mix(rgb,hillLine,clamp(edge,0.,1.)*.88);
  rgb+=hillLine*(holes*.10+bevel*.04*dry)*.62;
  // 开卷时山影向四周退让。
  float q=length((sp-.5)*vec2(1.25,1.));
  alpha*=1.-.92*open*(1.-smoothstep(.16,.58,q));
  alpha*=hillGain*(1.-.78*open);
  frag=vec4(rgb,k)*alpha*(1.-.23*far);
}
`;

// 飞雪：单次实例化绘制，所有雪花在 GPU 上按时间演化。
const SNOW_VERTEX = `#version 300 es
precision highp float;
uniform vec4 view;
uniform float clock, open;
out vec2 local;
out vec4 flake;
float hash(float n){return fract(sin(n*127.1+311.7)*43758.5453123);}
void main(){
  float id=float(gl_InstanceID);
  float r0=hash(id*1.13+.17), r1=hash(id*2.37+1.41), r2=hash(id*3.91+2.83);
  float r3=hash(id*5.17+4.19), r4=hash(id*7.43+6.07);
  float depth=r2<.50?mix(.10,.44,r2/.50):r2<.86?mix(.46,.82,(r2-.50)/.36):mix(.84,1.,(r2-.86)/.14);
  float t=clock;
  float fall=mix(15.,50.,depth)*(.82+.36*r3);
  float wind=mix(7.,26.,depth)*(.65+.70*r4);
  float sway=mix(10.,36.,depth);
  float freq=mix(.32,.78,r3);
  float pad=46., spanX=view.x+pad*2., spanY=view.y+pad*2.;
  float x=mod(r0*spanX+t*wind+sin(t*freq+r1*6.2831853)*sway,spanX)-pad;
  float y=mod(r1*spanY+t*fall,spanY)-pad;
  float radius=mix(2.5,7.4,depth)+(depth>.82?(depth-.82)*32.:0.);
  radius*=.88+.32*r4;
  vec2 corner=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  vec2 pos=vec2(x,y)+corner*radius;
  gl_Position=vec4((pos/view.xy*2.-1.)*vec2(1.,-1.),0.,1.);
  local=corner;
  float a=mix(.56,.98,depth)*(.82+.18*sin(t*1.15+id*.71));
  float q=length((pos/view.xy-.5)*vec2(1.25,1.));
  a*=1.-open*(1.-smoothstep(.16,.58,q));
  a*=1.-.62*open;
  flake=vec4(a,depth,r0*6.2831853+t*(.28+.45*r3)*(r4<.5?-1.:1.),r4);
}`;

const SNOW_FRAGMENT = `#version 300 es
precision highp float;
in vec2 local;
in vec4 flake;
out vec4 col;
void main(){
  float r=length(local);
  if(r>1.) discard;
  float depth=flake.y;
  float ang=atan(local.y,local.x)+flake.z;
  float star=mix(1.,.80+.20*cos(ang*6.),smoothstep(.36,.76,depth));
  float core=1.-smoothstep(.06,.58*star,r);
  float halo=(1.-smoothstep(.26,1.,r))*(1.-core*.72);
  vec3 rimRgb=vec3(.40,.56,.72);
  vec3 coreRgb=vec3(1.);
  float rimA=halo*mix(.38,.54,depth)*flake.x;
  float coreA=core*mix(.84,1.,depth)*flake.x;
  float a=clamp(rimA+coreA*(1.-rimA*.35),0.,.98);
  vec3 rgb=mix(rimRgb,coreRgb,clamp(coreA/max(.0001,rimA+coreA),0.,1.));
  col=vec4(rgb*a,a);
}`;

// 28 座山的轮廓范围，沿用原项目：每一行是一个山体的中心与半宽半高（舞台比例）。
const HILLS = [
  [0.035, 0.474, 0.271, 0.106], [0.545, 0.428, 0.181, 0.152], [0.839, 0.641, 0.32, 0.215],
  [1.178, 0.306, 0.207, 0.136], [0.354, 0.871, 0.19, 0.104], [0.885, 1.02, 0.13, 0.218],
  [-0.251, 0.097, 0.23, 0.245], [-0.5, 0.307, 0.2, 0.092], [0.183, -0.045, 0.281, 0.13],
  [0.59, -0.5, 0.14, 0.168], [1.081, -0.21, 0.348, 0.193], [1.54, -0.013, 0.263, 0.102],
  [1.408, 0.93, 0.265, 0.175], [1.745, 0.546, 0.247, 0.233], [1.06, 1.383, 0.205, 0.098],
  [0.685, 1.534, 0.286, 0.16], [0.146, 1.359, 0.291, 0.199], [-0.269, 1.17, 0.19, 0.19],
  [-0.621, 0.856, 0.22, 0.184], [-0.968, 0.183, 0.212, 0.19], [-0.872, 1.61, 0.29, 0.119],
  [-0.211, 2.04, 0.23, 0.157], [1.88, 1.24, 0.194, 0.221], [1.71, -0.745, 0.26, 0.119],
  [-0.42, -0.721, 0.234, 0.222], [-1.5, 0.51, 0.175, 0.09], [1.17, 2, 0.155, 0.206], [2.07, -0.102, 0.195, 0.156],
];

function compileProgram(gl, vertex, fragment) {
  const program = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error('着色器编译失败：' + gl.getShaderInfoLog(shader));
    }
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error('着色器链接失败：' + gl.getProgramInfoLog(program));
  }
  return program;
}

/** @param {HTMLCanvasElement} canvas */
function createInk(canvas) {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
  });
  if (!gl) return null;
  const paper = compileProgram(gl, PAPER_VERTEX, PAPER_FRAGMENT);
  const hills = compileProgram(gl, HILL_VERTEX, HILL_FRAGMENT);
  const snow = compileProgram(gl, SNOW_VERTEX, SNOW_FRAGMENT);
  const at = {};
  for (const name of ['field', 'clock', 'ripple', 'curl', 'energy', 'open', 'zoom', 'flow', 'paper', 'ink', 'stone',
    'water', 'rim', 'glazeA', 'glazeB', 'glazeOp', 'glazeDrift', 'glazeGain']) {
    at[name] = gl.getUniformLocation(paper, name);
  }
  gl.useProgram(paper);
  gl.uniform1i(gl.getUniformLocation(paper, 'relief'), 0);
  gl.uniform1i(gl.getUniformLocation(paper, 'grain'), 1);
  const hillAt = {};
  for (const name of ['field', 'zoom', 'open', 'hillGain', 'hillTop', 'hillShade', 'hillLine']) {
    hillAt[name] = gl.getUniformLocation(hills, name);
  }
  gl.useProgram(hills);
  gl.uniform1i(gl.getUniformLocation(hills, 'relief'), 0);
  gl.uniform1i(gl.getUniformLocation(hills, 'grain'), 1);
  const snowAt = {
    view: gl.getUniformLocation(snow, 'view'),
    clock: gl.getUniformLocation(snow, 'clock'),
    open: gl.getUniformLocation(snow, 'open'),
  };

  const hillVao = gl.createVertexArray();
  gl.bindVertexArray(hillVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(HILLS.flat()), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
  gl.vertexAttribDivisor(0, 9);
  const emptyVao = gl.createVertexArray();
  gl.bindVertexArray(null);

  function sheetTexture(unit, sheet) {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, sheet.size, sheet.size, 0,
      gl.RGBA, gl.UNSIGNED_BYTE, sheet.bytes);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.activeTexture(gl.TEXTURE0);
    return texture;
  }

  const state = { ready: false, W: 1, H: 1, DPR: 1 };
  function resize(W, H, DPR) {
    if (W) state.W = W;
    if (H) state.H = H;
    if (DPR) state.DPR = DPR;
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  function upload(relief, grain) {
    sheetTexture(0, relief);
    sheetTexture(1, grain);
    state.ready = true;
  }
  function draw({ field, time, theme, zoom = 1, open = 0, energy = 0, glaze = 1, flow = 1 }) {
    if (!state.ready) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.BLEND);
    gl.useProgram(paper);
    gl.uniform4f(at.field, field[0], field[1], field[2], field[3]);
    gl.uniform1f(at.clock, time);
    gl.uniform1f(at.ripple, theme.ripple);
    gl.uniform1f(at.curl, theme.curl);
    gl.uniform1f(at.energy, energy);
    gl.uniform1f(at.open, open);
    gl.uniform1f(at.zoom, zoom);
    gl.uniform1f(at.flow, flow);
    gl.uniform1f(at.glazeGain, glaze);
    gl.uniform3fv(at.paper, theme.paperRgb);
    gl.uniform3fv(at.ink, theme.inkRgb);
    gl.uniform3fv(at.stone, theme.stoneRgb);
    gl.uniform3fv(at.water, theme.waterRgb);
    gl.uniform3fv(at.rim, theme.rimRgb);
    gl.uniform3fv(at.glazeA, theme.glazeA);
    gl.uniform3fv(at.glazeB, theme.glazeB);
    gl.uniform2f(at.glazeOp, theme.glaze.a[1], theme.glaze.b[1]);
    gl.uniform1f(at.glazeDrift, theme.glaze.a[2] || theme.glaze.b[2] || 0);
    gl.bindVertexArray(null);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(hills);
    gl.uniform4f(hillAt.field, field[0], field[1], field[2], field[3]);
    gl.uniform1f(hillAt.zoom, zoom);
    gl.uniform1f(hillAt.open, open);
    gl.uniform1f(hillAt.hillGain, theme.hillGain);
    gl.uniform3fv(hillAt.hillTop, theme.hillTopRgb);
    gl.uniform3fv(hillAt.hillShade, theme.hillShadeRgb);
    gl.uniform3fv(hillAt.hillLine, theme.hillLineRgb);
    gl.bindVertexArray(hillVao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, HILLS.length * 9);

    if (theme.snow) {
      gl.useProgram(snow);
      gl.uniform4f(snowAt.view, state.W, state.H, state.DPR, 0);
      gl.uniform1f(snowAt.clock, time);
      gl.uniform1f(snowAt.open, open);
      gl.bindVertexArray(emptyVao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, theme.snow);
    }
    gl.bindVertexArray(null);
  }

  return { resize, upload, draw, gl };
}
