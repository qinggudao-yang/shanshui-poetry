uniform vec4 view,sheet,eye,glove,deform;
uniform float tint;uniform sampler2D paperTex;
uniform vec2 margin;
uniform sampler2D relief,grain,gradation;
out vec4 col;
uniform int bakeLayer;
uniform float tileSize;
float maskValue;
vec2 noise2(vec2 p){vec2 f=fract(p);f=f*f*(3.-2.*f);return textureLod(paperTex,(floor(p)+f+.5)/256.,0.).rg-.5;}
vec2 weft(vec2 p){return p+noise2(p*.57)*1.14+noise2(p*2.)*.3+noise2(p*5.)*.12;}

// Reading stock keeps the same fibres and coordinates as the landscape.
vec3 readingSilk(vec2 q){
 float tm=bakeLayer==0 ? eye.x : 0.;
 vec2 n;
  vec2 wq=vec2(sin(q.x*6.2831853),cos(q.y*6.2831853));
  n=vec2(cos(6.2831853*q.x)+.23*wq.y,sin(6.2831853*q.y)+.23*wq.x)*2.29+26.2;
  n=weft(n);
 vec2 coarse=noise2(n), r=noise2(n*2.);
 vec2 wash=coarse+.51*r+.35*noise2(n*4.)+.20*noise2(n*16.)+.10*noise2(n*31.)+.05*noise2(q*436.);
 vec2 modq=q*6.2831853;
 float b=sin(modq.x*4.+modq.y+wash.x*2.3+1.74)+.47*sin(modq.y*4.-modq.x+wash.y)+.24*cos(modq.x*3.-modq.y*5.);
 float c=cos(modq.y*3.+modq.x-1.27+wash.y*1.35)+.6*cos(modq.y*5.+modq.x*3.+wash.x+.03*sin(tm*.24));
 vec3 base;
 float veil=smoothstep(-1.26,1.65,b),drift=smoothstep(-1.75,1.52,c);
 float grain=texture(paperTex,q*38.).x-.5;
 vec2 tooth=bakeLayer!=0 ? vec2(0.) : texture(paperTex,gl_FragCoord.xy/256.).zw-.5;
 float toothy=grain*.026+tooth.x*.018+tooth.y*.013;
 if(tint<1.5) {
   base=mix(vec3(.011,.023,.050),vec3(.064,.132,.232),veil*.94);
   base+=vec3(.022,.046,.058)*drift;
   base+=vec3(.024,.027,.039)*wash.y;
   base+=vec3(.048,.021,.012)*smoothstep(.02,.98,drift-veil*.32);
 }else if(tint<2.5){
   // 飞雪 · 白茫茫真干净: crisp cold porcelain-snow Xuan paper with faint glacial mist.
   base=vec3(.962,.975,.988)-vec3(.058,.044,.024)*veil-vec3(.016,.012,.006)*drift;
   base+=vec3(.012,.018,.024)*wash.y;
   toothy+=.028*(texture(paperTex,q*vec2(11.,50.)).x-.5);
 }else{
   base=vec3(.976,.972,.954)-vec3(.076,.061,.028)*veil-vec3(.006,.008,.012)*drift;
   base+=vec3(.018,.024,.025)*wash.y;
   toothy+=.036*(texture(paperTex,q*vec2(11.,50.)).x-.5);
 }
 return base+toothy;
}

// Each crest has a short wet edge, a long dry slope, then unpainted mist.
// The interval at the wrap is blank on both sides.
float slope(float h,float edge,float run){
 float d=fract(h+.5)-.5;
 return smoothstep(-edge,edge,d)*(1.-smoothstep(.016,run,d));
}
float halo(float h,float width){
 float d=abs(fract(h+.5)-.5);
 return exp2(-d/width)*(1.-smoothstep(.30,.49,d));
}
float sat(float f){return clamp(f,0.,1.);}
float stain(vec2 q){return texture(grain,q).r-.5;}
vec3 landscape(vec2 uv,vec2 q){
 // Either basis repeats on the actual oblique world lattice. Use integer
 // winding numbers throughout so all octaves meet at the same boundary.
 vec2 phase=q*6.283185307;
 vec4 bed=texture(relief,q);
 vec2 warp=vec2(stain(q+.21),stain(vec2(-q.y,q.x)+.64));
 float silt=stain(q*4.+warp*.081)+.45*stain(q*11.+warp*.17);
 float dry=texture(grain,7.*q+warp*.17).g-.5;
 vec4 glaze=texture(gradation,q+.014*warp+.003*silt);
 float wide=.5+.27*cos(phase.x*2.+phase.y-.46+warp.x)
              +.21*sin(phase.y*3.-phase.x+warp.y)+.24*warp.x;
 float high=sat(wide+.42*glaze.g-.48*glaze.r+.15*silt);
 float dark=smoothstep(.09,.83,bed.b+.23*silt+.17*glaze.r);
 float quiet=smoothstep(.025,.29,bed.g);
 float distant=bakeLayer==0 ? 1.-smoothstep(.61,2.45,view.w) : float(bakeLayer==2);
 float ink=(.56+.44*distant)*(1.-.42*quiet);

 // Long runs of broken summits. Separate the x profile from the slower
 // cloud drift to keep cliffs stationary as the valleys brighten.
 vec2 run=vec2(uv.x,q.y)+vec2(.033,.047)*warp;
 float peak=stain(run)+.38*stain(3.*run+.043*warp)+.13*stain(9.*run);
 float stone=stain(vec2(uv.x*4.,q.x)+.041*warp+.022*silt);
 float crest=dot(q,vec2(3.,5.))+.38*peak+.26*warp.x+.12*bed.b+.044*silt+.012*dry;
 float fold=dot(q,vec2(2.,4.))+.29*stain(run*2.+.371)+.38*warp.y+.17*silt+.065*stone+.48;
 float ridge=slope(crest,.012+.012*quiet,.37);
 float face=slope(fold,.018,.46);
 float mist=halo(crest+.048,.091)*(.64+.36*high)+.62*halo(fold+.026,.085);
 float lit=halo(crest,.009)*smoothstep(-.26,.38,stone+.6*dry+.25*warp.x);
 float hill=ink*(ridge*(.64+.34*stone)+.67*face+.73*dark);
 float air=ink*(mist+.46*glaze.a+.26*silt+.25*lit);

 // R follows stream centre-lines, G the actual optical mass of the text.
 // Broad penumbra, then a broken reflection along the densely set reaches.
 float tide=.5+.28*cos(phase.x*5.-phase.y+eye.x*.19+1.6*silt)
               +.22*sin(phase.y*6.+phase.x*2.-eye.x*.13);
 float shore=textureLod(relief,q+.003*warp,2.7).r;
 float water=sat(bed.r*.78+.48*shore+.24*bed.a);
 float reflected=water*(.46+.54*tide)*(.68+.65*quiet)*(.32+.68*distant)*min(1.,eye.w);
 float ember=sat(.41+.38*sin(phase.y*3.+phase.x+.87*warp.x)+.31*glaze.b+.26*bed.a);
 // Normalize the full 0..1.33 reflection weight before RGBA8 conversion.
 if(bakeLayer!=0){
   maskValue=bakeLayer==1 ? water*(.68+.65*quiet)/1.33 : (tint<1.5 ? ember : shore);
   reflected=0.;
   shore=0.;
 }
 float slub=texture(grain,uv*vec2(2.,19.)+.061*warp).g-.5;
 float thread=texture(grain,uv*vec2(23.,3.)-.04*warp).g-.5;
 float fleck=texture(grain,19.*q+.057*warp).b-.5;
 float tooth=bakeLayer!=0 ? 0. : texture(paperTex,gl_FragCoord.xy/256.).z-.5;
 float grainy=tooth*3.7+dry*3.3+fleck*5.3+slub*5.8+thread*2.7;
 vec3 base;
 if(tint<1.5){
   base=mix(vec3(5.,12.,23.),vec3(29.,54.,78.),high);
   base+=vec3(8.,15.,20.)*glaze.g+vec3(17.,9.,3.)*glaze.b;
   base+=vec3(17.,29.,31.)*air;
   base=mix(base,vec3(3.,9.,19.)+vec3(3.,5.,9.)*high,sat(.75*hill+.17*quiet));
   base+=mix(vec3(13.,36.,45.),vec3(42.,29.,13.),ember)*reflected;
   base+=vec3(5.,8.,10.)*silt+vec3(4.,5.,6.)*slub*air;
 }else if(tint<2.5){
   // 飞雪远景: 《江行初雪图》冷白雪地、极淡冰靛雪岚与素白山脊，留白真干净。
   base=mix(vec3(246.,250.,254.),vec3(218.,230.,241.),high);
   base+=vec3(11.,13.,15.)*air-vec3(36.,27.,19.)*hill*.82;
   base+=vec3(-10.,-4.,5.)*glaze.g+vec3(-4.,-1.,4.)*glaze.b;
   base=mix(base,vec3(246.,250.,254.),.56*quiet);
   float snowWater=mix(reflected,shore*(.62+.38*tide),.52);
   base-=vec3(28.,18.,10.)*snowWater*.84;
   base=mix(base,vec3(248.,251.,255.),.16);
   grainy+=3.6*slub+2.0*thread+2.8*silt;
 }else{
   base=mix(vec3(248.,245.,233.),vec3(217.,223.,218.),high);
   base+=vec3(9.,11.,13.)*air-vec3(37.,29.,21.)*hill;
   base+=vec3(8.,-1.,-13.)*glaze.b-vec3(16.,7.,4.)*glaze.g;
   base=mix(base,vec3(247.,243.,231.),.49*quiet);
   float tideWash=mix(reflected,shore*(.63+.37*tide),.47);
   base-=vec3(23.,10.,6.)*tideWash;
   base=mix(base,vec3(247.,246.,236.),.115);
   grainy+=5.*slub+2.4*thread+4.*silt;
 }
 return (base+grainy)/255.;
}

void main(){
 if(bakeLayer!=0){
   vec2 q=gl_FragCoord.xy/tileSize;
   vec2 uv=vec2(3.*q.x-2.*q.y,2.*q.x+3.*q.y);
   if(bakeLayer==3) col=vec4(readingSilk(q),1.);
   else {
     vec3 base=landscape(uv,q);
     col=vec4(base,maskValue);
   }
   return;
 }
 vec2 st=vec2(gl_FragCoord.x,view.y*view.z-gl_FragCoord.y)/view.z;
 vec2 uv=(sheet.xy+st*sheet.zw)/deform.zw;
 vec2 q=vec2(3.*uv.x+2.*uv.y,3.*uv.y-2.*uv.x)/13.;
 vec3 base=vec3(0.);
 vec2 edge=min(st,view.xy-st)/view.xy;
 float feather=1.-smoothstep(.0,.22,min(edge.x,edge.y));
 float cover=margin.x*(1.-.25*feather);
 if(margin.x>=.999){
  base=readingSilk(q)*(1.-.08*feather);
 }else{
  if(cover<1.) base=landscape(uv,q);
  if(cover>0.) base=mix(base,readingSilk(q),cover);
 }
 col=vec4(base,1.);
}
