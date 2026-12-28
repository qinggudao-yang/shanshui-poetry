// 纸墨山河：一个 WebGL2 全屏通道。山河是底稿，水纹由时间驱动。
// 纹理与着色器只在启动时准备一次，之后每帧只更新相机与时间。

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
uniform float clock;
uniform vec3 paper, ink, stone, water, rim;
out vec4 frag;

float sat(float v){return clamp(v,0.,1.);}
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
  // 只留一层极淡的岸色，避免大片墨气盖住纸。
  c=mix(c,stone,smoothstep(.15,.85,bank)*.05);

  // 河湖：水色压进纸里，流光随时间移动。
  float wet=smoothstep(.006,.18,brook+cloud*.015);
  float shimmer=sin((p.x*26.+p.y*18.)*6.283-clock*.7+sin(p.y*47.+.4)*.65);
  float glint=pow(max(0.,shimmer*.5+.5),16.);
  vec3 wetInk=mix(water,ink,.30);
  wetInk=mix(wetInk,rim,.12+.32*glint);
  c=mix(c,wetInk,wet*(.52+.12*glint));
  float bankLine=exp2(-abs(wet-.6)*26.)*smoothstep(.3,.55,brook)*.08;
  c=mix(c,ink,bankLine);

  float vig=distance(uv,vec2(.5))*1.3;
  c*=1.-.05*smoothstep(.42,1.05,vig);
  frag=vec4(c,1.);
}`;


const HILL_VERTEX = `#version 300 es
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

const HILL_FRAGMENT = `#version 300 es
precision highp float;
in vec2 local, plane;
flat in float id;
uniform float zoom;
uniform sampler2D relief, grain;
uniform vec3 paper, ink, stone;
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
  float mist=1.-smoothstep(.42,1.,abs(x));
  float alpha=mist*(1.-smoothstep(.62,1.,abs(y)))*(1.-.75*quiet)*(1.-smoothstep(1.56,5.3,zoom));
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
  float k=bank*.85;
  vec3 rgb=mix(stone,ink,front)*k;
  rgb+=stone*(holes*.12+bevel*.05*dry);
  frag=vec4(rgb,k)*alpha*(1.-.23*far);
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
  [-0.42, -0.721, 0.234, 0.222], [-1.5, 0.51, 0.175, 0.09], [1.17, 2, 0.155, 0.206],
  [2.07, -0.102, 0.195, 0.156],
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
  const at = {
    field: gl.getUniformLocation(paper, 'field'),
    clock: gl.getUniformLocation(paper, 'clock'),
    paper: gl.getUniformLocation(paper, 'paper'),
    ink: gl.getUniformLocation(paper, 'ink'),
    stone: gl.getUniformLocation(paper, 'stone'),
    water: gl.getUniformLocation(paper, 'water'),
    rim: gl.getUniformLocation(paper, 'rim'),
  };
  gl.useProgram(paper);
  gl.uniform1i(gl.getUniformLocation(paper, 'relief'), 0);
  gl.uniform1i(gl.getUniformLocation(paper, 'grain'), 1);
  const hillAt = {
    field: gl.getUniformLocation(hills, 'field'),
    zoom: gl.getUniformLocation(hills, 'zoom'),
    paper: gl.getUniformLocation(hills, 'paper'),
    ink: gl.getUniformLocation(hills, 'ink'),
    stone: gl.getUniformLocation(hills, 'stone'),
  };
  gl.useProgram(hills);
  gl.uniform1i(gl.getUniformLocation(hills, 'relief'), 0);
  gl.uniform1i(gl.getUniformLocation(hills, 'grain'), 1);

  const hillVao = gl.createVertexArray();
  gl.bindVertexArray(hillVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(HILLS.flat()), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
  gl.vertexAttribDivisor(0, 9);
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

  const state = { ready: false };
  function resize() {
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  function upload(relief, grain) {
    sheetTexture(0, relief);
    sheetTexture(1, grain);
    state.ready = true;
  }
  function draw({ field, time, theme, zoom = 1 }) {
    if (!state.ready) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.BLEND);
    gl.useProgram(paper);
    gl.uniform4f(at.field, field[0], field[1], field[2], field[3]);
    gl.uniform1f(at.clock, time);
    gl.uniform3fv(at.paper, theme.paper);
    gl.uniform3fv(at.ink, theme.ink);
    gl.uniform3fv(at.stone, theme.stone);
    gl.uniform3fv(at.water, theme.water);
    gl.uniform3fv(at.rim, theme.rim);
    gl.bindVertexArray(null);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(hills);
    gl.uniform4f(hillAt.field, field[0], field[1], field[2], field[3]);
    gl.uniform1f(hillAt.zoom, zoom);
    gl.uniform3fv(hillAt.paper, theme.paper);
    gl.uniform3fv(hillAt.ink, theme.ink);
    gl.uniform3fv(hillAt.stone, theme.stone);
    gl.bindVertexArray(hillVao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, HILLS.length * 9);
    gl.bindVertexArray(null);
  }

  return { resize, upload, draw, gl };
}
