precision highp float;
layout(location=0) in vec4 stem;
layout(location=1) in vec4 wave;
layout(location=2) in vec4 pulse;
layout(location=3) in vec4 axis;
layout(location=4) in vec4 slope;
uniform vec3 viewport;
uniform vec4 projection, page, plate, reserve, hand, impulse, timing;
uniform vec2 copyOffset, periods, wash, margin;
uniform highp int mode;
out float density,dist,radius;
out vec2 world;
float gapTo(vec4 box,vec2 p){
  vec2 d=max(box.xy-p,p-box.zw);
  return max(d.x,d.y);
}
// Page aperture, hand, travelling impulse, then the reading margin.
// All geometry, including single-pixel glints, follows this same warp.
vec2 warp(vec2 p,inout float a){
  if(margin.x>0.){
    vec2 d=p-page.xy, uv=d/page.zw;
    float r=sqrt(sqrt(dot(uv*uv,uv*uv)));
    p+=d*(.32*margin.x*(1.-smoothstep(.4,1.78,r))/max(.25,r));
  }
  if(hand.w>0.){
    vec2 d=p-hand.xy;
    float k=max(0.,1.-dot(d,d)*hand.z);
    float f=k*k*hand.w;
    p+=d*f;
    a*=1.+1.4*f;
  }
  if(impulse.w>0.){
    vec2 d=p-impulse.xy;
    float r=length(d), f=(r-impulse.z)/47.;
    float t=max(0.,1.-f*f);
    float push=impulse.w*t*t/max(7.,r);
    p+=d*push;
    a+=.31*push;
  }
  if(margin.x>0.){
    vec2 rim=min(p,viewport.xy-p)/(viewport.xy*vec2(.24,.269));
    float edge=1.-smoothstep(0.,1.,min(rim.x,rim.y));
    float outside=smoothstep(0.,margin.y,min(gapTo(reserve,p),gapTo(plate,p)));
    a*=1.-margin.x*(1.-.29*edge*outside);
  }
  return p;
}
void submitVertex(vec2 p,vec2 tangent,float side,float width,float a,float strength){
  float dpr=viewport.z;
  // Keep the differential of the warp on the normal, including at shared caps.
  if(mode==0 && (margin.x>0. || hand.w>0. || impulse.w>0.)){
    float unusedAlpha=0.;
    vec2 stepDir=tangent*inversesqrt(max(1e-8,dot(tangent,tangent)));
    vec2 next=warp(p+stepDir,unusedAlpha);
    p=warp(p,a);
    tangent=next-p;
  }else p=warp(p,a);
  if(mode==0){
    float r=max(1./dpr,.5*width+.5/dpr);
    vec2 normal=vec2(-tangent.y,tangent.x)*inversesqrt(max(1e-8,dot(tangent,tangent)));
    p+=normal*(side*r);
    dist=side*r*dpr;
    radius=r*dpr;
    a*=min(1.,width*dpr);
  }else{
    radius=width*dpr+.5;
    dist=radius;
  }
  gl_PointSize=mode==1?max(2.,radius*2.):1.;
  density=clamp(a*strength*timing.z,0.,1.);
  world=(projection.xy+p/projection.zw)/periods;
  gl_Position=vec4((p/viewport.xy*2.-1.)*vec2(1.,-1.),0.,1.);
}
#ifndef DETAIL_PASS
void main(){
  float time=timing.x, far=timing.y, kind=axis.w;
  float unit=sqrt(projection.z*projection.w);
  vec2 pos=stem.xy, tangent=axis.xy;
  float a=stem.w, width=stem.z;
  if(kind<3.5){
    float rate=abs(mode==0?axis.z:stem.z);
    vec2 phase=vec2(cos(time*rate),-sin(time*rate));
    float oscillate=dot(wave.zw,phase);
    pos+=wave.xy*oscillate;
    tangent+=slope.xy*phase.x+slope.zw*phase.y;
    float tau=mod(pulse.x-time*pulse.y+.5*pulse.z,pulse.z)-.5*pulse.z;
    float accent=max(0.,1.-abs(tau)/pulse.w);
    float tone=kind>2.5?.43+.49*far:1.-(kind==1.?.025:.17)*far;
    if(mode==1 && stem.z>=0.){
      if(stem.z==0. || tau>0. || tau+slope.z<=0.){
        gl_Position=vec4(2.,2.,0.,1.); gl_PointSize=1.; return;
      }
      float f=-tau/slope.z;
      float delta=.007*slope.z;
      float flutter=oscillate*cos(delta)+(wave.w*phase.x-wave.z*phase.y)*sin(delta);
      pos=mix(pos,axis.xy+slope.xy*flutter,f);
      a=mix(a,axis.z,f)*tone;
      width=(1.28+min(.91,a))*(1.-.23*far);
      a*=2.24;
    }else{
      a*=tone*(.92+.17*oscillate+1.14*accent*accent);
      if(mode==1){
        a*=.91-.36*far;
        width=.84+a*2.;
        a*=1.43;
      }else width*= (.91+.09*min(2.,unit))*(.95+.16*oscillate+.17*accent);
    }
  }else{
    bool spark=kind==4., fold=kind==5.;
    float t=time*pulse.y, clock=t*(spark?1.12:.73);
    vec2 phase=vec2(cos(clock),-sin(clock));
    float f=dot(wave.xy,phase);
    float light=.5+.5*cos(pulse.x+t*(spark?1.8:.93));
    float power=(spark?1.63*wash.x:fold?1.13*wash.y:1.51)*
      (1.-(spark?.54:.34)*far)*(1.-.38*smoothstep(1.44,4.19,unit))*
      (spark?light*light:.64+.36*light);
    float v=pulse.x+clock, amp=pulse.z*(fold?.105:spark?.042:.087);
    vec2 n=vec2(-wave.w,wave.z);
    pos+=wave.zw*(pulse.z*sin(v)*(spark?.24:fold?.035:.19))+
         n*(pulse.z*cos(v)*(spark?.038:.026)+amp*f);
    tangent+=n*(amp*dot(slope.xy,phase));
    width*=.94+.24*f;
    a*=power*(spark?.81+.23*f:.82+.57*pow(max(0.,f),3.));
  }
  submitVertex((pos+copyOffset-projection.xy)*projection.zw,tangent*projection.zw,
    sign(axis.z),width,a,.84+.16*far);
}
#endif
