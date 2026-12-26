uniform vec2 margin;
uniform vec4 reserve,plate;
float gapTo(vec4 area,vec2 p){
 vec2 d=max(area.xy-p,p-area.zw);
 return max(d.x,d.y);
}
uniform vec4 view,sheet,glove,eye,deform;uniform float tint;
uniform sampler2D inkMap,paperTex;
#ifndef FLECK
in vec4 contours;
#endif
in vec4 path;in vec4 matter;in vec2 coord;in float grain;
out vec4 col;
float sq(float x){return x*x;}
void main(){
 float boxMask=1.;
 if(margin.x>0.){
    vec2 p=vec2(gl_FragCoord.x/view.z,view.y-gl_FragCoord.y/view.z);
    vec2 rim=min(p,view.xy-p)/(view.xy*vec2(.196,.246));
    float outside=smoothstep(0.,margin.y,min(gapTo(reserve,p),gapTo(plate,p)));
    boxMask=mix(1.,.30*outside*(1.-smoothstep(0.,1.,min(rim.x,rim.y))),margin.x);
#ifdef FLECK
    if(boxMask<=.004) discard;
#endif
 }
 float u=path.x,s=path.y,k=path.z,r=path.w;
 float phase=matter.y,dir=matter.z;
 float time=eye.x;
 float flow=s*.0099+sin(s*.013+k)*.49+k*3.72;
 float away=dir*time*.273;
 float race=flow-away+.52*r;
 float light=.5+.5*cos(race+.48*cos(phase*.7-r));
 float light2=smoothstep(.33,1.,light);
 float core=smoothstep(.7,1.,light);
 float lamina=.5+.5*sin(s*.0069-k*4.46+2.*cos(phase*.3)-.11*time*dir+2.8*r);
 vec2 gap=coord-glove.xy;
 float touch=exp(-dot(gap,gap)*.000026)*glove.w;
 float move=.27*eye.y+.21*eye.z+.69*touch;
 float fire=smoothstep(.14,.87,lamina+.13*move+.21*core);
 float fade=(.34+.65*light2+.32*core+move*.26)*(.74+.26*cos(s*.004+1.36*k+.42*r+.16*sin(time*.26)))+.12;
 vec3 deep,mid,pale;
#ifndef LIGHT_PAPER
   deep=mix(vec3(.13,.31,.38),vec3(.60,.374,.154),fire);
   mid=mix(vec3(.53,.735,.755),vec3(.925,.705,.395),fire);
   pale=mix(vec3(.82,.90,.88),vec3(1.,.872,.594),fire);
#else
 if(tint<2.5){
   // 飞雪 · 寒江素银: pale snow-veiled glacial slate & silver frost specks.
   deep=mix(vec3(.26,.38,.50),vec3(.48,.61,.72),fire);
   mid=vec3(.34,.48,.60);
   pale=vec3(.90,.95,.98);
 }else{
   deep=mix(vec3(.23,.29,.42),vec3(.65,.52,.38),fire);
   mid=vec3(.105,.17,.26);pale=vec3(.033,.062,.109);
 }
#endif
 float lum=matter.x;
 float alpha;
 vec3 rgb;
#ifdef FLECK
 float h=length(gl_PointCoord-.5)*2.;
 float sliver=1.-smoothstep(.16,1.,h);
 alpha=sliver*lum*(.55+.43*light2+.26*core+touch*.46)*(1.-smoothstep(3.,9.,abs(u))*.82);
 rgb=mix(mid,pale,.15+core*.48+.21*min(1.,grain));
 alpha*=1.18;
#ifdef LIGHT_PAPER
 alpha*=tint>2.5?.31:.38;
#endif
#else
 float wobble=(.17+.3*abs(sin(race*.433+2.)))*sin(phase+2.45*u+.51*sin(u)+.19*sin(phase*1.6));
 float d=u-wobble;
 float lace=d*5.5+.85*sin(phase+d*1.49)+.25*sin(phase*1.6-d*3.11-away);
 float den=max(.001,fwidth(lace));
 float g=abs(fract(lace+.5)-.5);
 float fine=exp(-sq(g/max(.053,.51*den)))*min(1.,.136/den)*(1.-smoothstep(.42,1.,den));
 float sheen=exp(-sq(d*1.01));
 // (1.36/1.01)^2 is 1.81. Approximate this envelope with a quadratic.
 float filament=sheen*(.10+.90*sheen)*(.13+.61*sq(.5+.5*sin(lace*2.4+phase)));
#ifdef LIGHT_PAPER
    float noise=.45*texture(paperTex,vec2(s*.0028,u*.133)).r+.55*texture(paperTex,vec2(s*.026,u*.89)).b;
    float line=u+.4*sin(phase*.7+r)-.14*(noise-.5);
    // Light-paper washes for both 飞雪 (tint~2) and 云笺 (tint~3).
    float spread=.64+.36*noise+.18*light2;
    float blue=.5+.5*sin(phase*.67+1.75*k);
    float pool=exp(-sq(line/spread));
    float fibre=exp(-sq(line/max(.078,fwidth(line)*.95)));
    if(tint<2.5){
      alpha=lum*(.54+.52*noise)*(.125*pool+(.058+.14*light2)*fibre+.085*fine*filament);
      rgb=mix(vec3(.34,.47,.59),vec3(.55,.67,.77),blue);
    }else{
      alpha=lum*(.58+.56*noise)*(.139*pool+(.062+.16*light2)*fibre+.09*fine*filament);
      rgb=mix(vec3(.31,.47,.49),vec3(.44,.56,.55),blue);
    }
#else
 float extra=contours.w;
 float edge=exp(-sq((d+contours.x) /max(.019,fwidth(d)*.76)));
 float veil=exp(-sq(u*.70));
    float spine=fine*filament*(.6+.6*light2)*1.34+edge*(.18+.47*extra)*(.26+.7*light2);
    float haze=veil*.067+sheen*(.091+core*.108);
    // Long narrow specular edges remain when the finer silk becomes subpixel.
    float ridge=d-contours.y;
    float arc=u+contours.z;
    float er=fwidth(ridge),ea=fwidth(arc);
    float seed=exp(-sq(ridge/max(er*.67,.020)))*min(1.,.46/max(.0002,er));
    float stitch=exp(-sq(arc/max(.79*ea,.012)))*min(1.,.37/max(.0002,ea));
    float hot=spine*1.02+seed*(.31+.31*light2)+stitch*(.16+.21*extra);
    // Irregular gaps in the metallic powder expose the quieter colour
    // underneath. The texture follows arc length, including at chunk joins.
    float tooth=texture(paperTex,vec2(s*.00135,u*.149)).g;
    float wash=texture(paperTex,vec2(s*.00012+k*.37,d*.017)).r;
    hot*=.61+.39*tooth+.20*wash;
    haze*=(.95+.39*matter.w)*(.82+.29*wash);
    float glow=hot/(haze+hot+.0001);
    alpha=lum*fade*(haze+hot);
    rgb=mix(deep,mid,glow*.97);
    rgb=mix(rgb,pale,glow*core*.58);
#endif
#endif
 if(deform.x>0.){
    vec2 at=gl_FragCoord.xy*deform.xy;
    float mask=textureLod(inkMap,at,0.).r;
    alpha*=1.-.99*smoothstep(.014,mix(.83,.47,smoothstep(.5,1.35,view.w)),mask);
 }
 alpha*=boxMask;
 if(alpha<.004) discard;
 alpha=clamp(alpha,0.,.88);
 col=vec4(rgb*alpha,alpha);
}
