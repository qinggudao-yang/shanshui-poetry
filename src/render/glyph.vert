#version 300 es
 precision highp float;
 layout(location=0) in vec4 shape;
 layout(location=1) in vec2 turn;
 layout(location=2) in uvec2 tile;
 uniform vec2 view, atlas;
 out vec2 tex;out vec2 alpha;out vec3 local;
 out vec3 aura;out float lamp;
 uniform vec4 silk,fp,light;
 uniform bool reserve;
 uniform sampler2D relief;
 void main(){
  vec2 corner=vec2(gl_VertexID & 1,gl_VertexID >> 1);
  vec2 v=(corner-.5)*shape.z;
  vec2 origin=vec2(tile.x&65535u,tile.x>>16);
  float cell=float(tile.y&65535u);
  vec2 p=shape.xy+mat2(turn.x,turn.y,-turn.y,turn.x)*v;
  gl_Position=vec4((p/view*2.-1.)*vec2(1,-1),0.,1.);
  tex=origin/atlas+corner*(vec2(cell)/atlas);
  alpha=vec2(shape.w,float((tile.y>>16)&7u)*.25);
  local=vec3(corner*2.-1.,shape.z);
  lamp=max(float(tile.y>>20)/255.,silk.x>1.5?float((tile.y>>19)&1u)*.91:0.);
  aura=vec3(0.);
  if(reserve || silk.x<.5) return;
  // Register each glyph by its centre. A counter and its enclosing stroke
  // must catch the same light, even when they straddle a steep bank.
  vec2 wp=fp.xy+shape.xy*fp.zw;
  vec2 q=vec2(wp.x*3.+2.*wp.y,wp.y*3.-wp.x*2.)/13.;
  vec2 uv=6.2831853*q;
  vec4 bed=textureLod(relief,q,1.);
  float bank=textureLod(relief,q,3.25).r;
  float water=smoothstep(.018,.52,.48*bed.r+bank+.32*bed.a);
  float mark=.5+.5*cos(3.*uv.y+uv.x+1.6*sin(3.*uv.x-uv.y+.7)+.46*cos(7.*uv.x+uv.y));
  float f=(p.x+.47*p.y)/view.x;
  float beam=exp(-pow(abs((f-.66+silk.w*.13)*6.7),2.));
  float rb=1.-smoothstep(27.,181.,distance(light.xy,p));
  float mid=smoothstep(.46,1.18,silk.z);
  float map=(1.-smoothstep(1.32,2.85,silk.z))*(1.-lamp);
  float shade=smoothstep(.08,.72,bed.b);
  float weight=alpha.y>.4 ? mix(.71+.21*water,1.24,mid)
                           : mix(.72-.13*shade+.49*water,.91+.20*water,mid);
  if(alpha.y!=.25) alpha.x=min(1.,alpha.x*mix(1.,weight,map));
  aura=vec3(mark,water*map,clamp(beam*silk.y*.34+rb*light.z,0.,1.));
 }
