 precision highp float;
 layout(location=0) in vec4 wPos;
 layout(location=1) in vec4 wStyle;
 layout(location=2) in vec4 wMeta;
 layout(location=3) in uvec2 wTile;
 uniform vec2 view, atlas, worldSize, worldInv;
 uniform vec4 cam, scale, lensInfo, envParams, weights;
 uniform vec4 silk, fp, light;
 layout(location=4) in vec4 baked;
 uniform sampler2D accents;
 uniform vec2 focusInfo;
 uniform sampler2D relief;
 out vec2 tex;out vec2 alpha;out vec3 local;
 out vec3 aura;out float lamp;
 const vec2 OWNERS[13]=vec2[13](
   vec2(0.,0.),vec2(1.,0.),vec2(2.,0.),vec2(0.,-2.),vec2(-1.,1.),vec2(0.,1.),vec2(1.,1.),
   vec2(-1.,-1.),vec2(0.,-1.),vec2(1.,-1.),vec2(0.,2.),vec2(-2.,0.),vec2(-1.,0.)
 );
 void main(){
  uint kind=(wTile.y>>16)&7u;
  uint rank=(wTile.y>>20)&3u;
  float wgt=rank==0u?weights.x:rank==1u?weights.y:rank==2u?weights.z:weights.w;
  if(wgt<1e-4){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec2 dv=wPos.xy-cam.xy;
  float ii=floor(dv.x*worldInv.x+.5);
  float jj=floor(dv.y*worldInv.y+.5);
  float reg=ii+5.*jj;
  int cls=int(reg-13.*floor(reg/13.));
  vec2 own=OWNERS[cls];
  vec2 baseP=vec2(view.x*.5+(dv.x+(own.x-ii)*worldSize.x)*scale.x,
                  cam.w+(dv.y+(own.y-jj)*worldSize.y)*scale.y);
  float pad=scale.z*max(wPos.w*6.,86.);
  if(baseP.x<-pad||baseP.x>view.x+pad||baseP.y<-pad||baseP.y>view.y+pad){
    gl_Position=vec4(2.,2.,2.,1.);return;
  }
  vec2 ldv=baseP-lensInfo.xy;
  float dist2=dot(ldv,ldv);
  float rr=1.-min(1.,dist2*lensInfo.w);
  float bend=lensInfo.z*rr*rr;
  vec2 nodeP=baseP+ldv*bend;
  int id=int(wMeta.z)>>1;
  vec4 state=texelFetch(accents,ivec2(id&255,id>>8),0);
  float hot=state.r, selected=step(.75,state.b), marked=state.a;
  float plain=1.-max(selected,marked);
  float fs=scale.z*wPos.w*(1.+bend*.56+(.064+.064*selected)*hot);
  float val=min(1.,wStyle.y+min(.22,(cam.z-1.)*.13)+(.09+.14*selected)*rr*scale.w+.64*hot+.25*marked);
  float inkMul=kind==0u?(1.-plain*envParams.x*(wMeta.w>.5?.29:1.)):1.;
  float soft=state.b>.25?(kind==0u?.41:0.):1.;
  float dimmer=1.-plain*soft*focusInfo.x*(1.-smoothstep(0.,1.,dist2*focusInfo.y));
  float aVal=clamp(val*inkMul*dimmer*(1.-plain*envParams.y*wMeta.x*max(0.,1.-hot*2.1)),0.,1.);
  float far=envParams.z;
  float haze=far*(1.-marked)*max(0.,1.-1.65*hot);
  if(haze>0.){
    if(kind==0u) aVal*=1.-.74*haze*(wStyle.z-(wMeta.w>.5?.115:0.));
    else if(kind==2u) aVal*=1.-(.44-.43*wStyle.w)*haze;
  }
  if(silk.x>.5){
    if(silk.x>1.5&&((wTile.y>>19)&1u)!=0u) aVal=min(1.,aVal*1.41);
    aVal=min(1.,aVal*(kind==1u?1.11:kind==0u?(1.13+.21*far):1.08));
  }
  if(kind==0u&&envParams.w>0.) aVal+=envParams.w*(1.-aVal);
  aVal*=wgt;
  if(aVal<.018){gl_Position=vec4(2.,2.,2.,1.);return;}
  float rot=wStyle.x*(1.-hot)*max(.2,1.-.18*(cam.z-1.));
#ifdef MASK_PASS
  float cs=1.-.5*rot*rot, sn=rot*(1.-rot*rot/6.);
#else
  float cs=cos(rot), sn=sin(rot);
#endif
  vec2 stepDir=(int(wMeta.z)&1)!=0?vec2(-sn,cs):vec2(cs,sn);
  vec2 gCenter=nodeP+stepDir*(wPos.z*fs);
  float dim=wMeta.y*fs;
  if(gCenter.x+dim<-8.||gCenter.x-dim>view.x+8.||gCenter.y+dim<-8.||gCenter.y-dim>view.y+8.){
    gl_Position=vec4(2.,2.,2.,1.);return;
  }
  vec2 corner=vec2(gl_VertexID&1,gl_VertexID>>1);
  vec2 v=(corner-.5)*dim;
  vec2 p=gCenter+mat2(cs,sn,-sn,cs)*v;
  gl_Position=vec4((p/view*2.-1.)*vec2(1.,-1.),0.,1.);
  vec2 origin=vec2(wTile.x&65535u,wTile.x>>16);
  float cell=float(wTile.y&65535u);
  tex=origin/atlas+corner*(vec2(cell)/atlas);
  alpha=vec2(aVal,float(kind)*.25);
  local=vec3(corner*2.-1.,dim);
#ifndef MASK_PASS
  lamp=max(state.g,silk.x>1.5?float((wTile.y>>19)&1u)*.91:0.);
  aura=vec3(0.);
  if(silk.x<.5) return;
  vec3 terrain=baked.rgb;
  if(bend>0. || hot>0.){
    vec2 wp=fp.xy+gCenter*fp.zw;
    vec2 q=vec2(wp.x*3.+2.*wp.y,wp.y*3.-wp.x*2.)/13.;
    vec2 uv=6.2831853*q;
    vec4 bed=textureLod(relief,q,1.);
    float bank=textureLod(relief,q,3.25).r;
    vec3 moved=vec3(smoothstep(.018,.52,.48*bed.r+bank+.32*bed.a),
      smoothstep(.08,.72,bed.b),.5+.5*cos(3.*uv.y+uv.x+1.6*sin(3.*uv.x-uv.y+.7)+.46*cos(7.*uv.x+uv.y)));
    terrain=mix(terrain,moved,smoothstep(0.,.045,bend+hot*.1));
  }
  float water=terrain.r, shade=terrain.g, mark=terrain.b;
  float f=(p.x+.47*p.y)/view.x;
  float beam=exp(-pow(abs((f-.66+silk.w*.13)*6.7),2.));
  float rb=1.-smoothstep(27.,181.,distance(light.xy,p));
  float mid=smoothstep(.46,1.18,silk.z);
  float map=(1.-smoothstep(1.32,2.85,silk.z))*(1.-lamp);

  float weight=alpha.y>.4?mix(.71+.21*water,1.24,mid):mix(.72-.13*shade+.49*water,.91+.20*water,mid);
  if(alpha.y!=.25) alpha.x=min(1.,alpha.x*mix(1.,weight,map));
  aura=vec3(mark,water*map,clamp(beam*silk.y*.34+rb*light.z,0.,1.));
#endif
 }
