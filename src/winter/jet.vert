layout(location=0) in vec4 stem;
layout(location=1) in vec4 line;
layout(location=2) in vec4 ink;
uniform vec2 velvet;
uniform vec4 view,sheet,glove,eye,deform;
uniform float tint;
uniform sampler2D relief;
#ifndef FLECK
out vec4 contours;
#endif
out vec4 path;out vec4 matter;out vec2 coord;out float grain;
void main(){
 float s=line.y,k=ink.x,braid=mod(ink.y,2.),dir=sign(ink.w),time=eye.x;
 float branch=step(2.,ink.y);
 float mid=smoothstep(.47,1.36,view.w);
 float closeUp=smoothstep(.95,2.87,view.w);
 float retreat=1.-branch*smoothstep(.45,1.18,view.w);
 float width=(1.-.59*mid)*(1.-.50*closeUp);
 float w=line.x*width;
#ifdef FLECK
 // Cull individual centres inside a visible reach beyond even the
 // widest oscillation, pointer displacement and point radius before shading.
 float pad=1.87*w+(.60*w+1.55)*(1.07*abs(line.w)+.17);
 vec2 centre=stem.xy+velvet-sheet.xy;
 vec2 outside=max(-centre,centre-sheet.zw*view.xy);
 if(any(greaterThan(outside,vec2(pad)+24.*sheet.zw))){
   gl_Position=vec4(2.,2.,0.,1.);
   gl_PointSize=1.;
   return;
 }
#endif
 float phase=s*.0094+3.78*k+1.68*sin(s*.0026+k*.61);
 float turn=phase-braid*2.33+sin(time*.16+1.7*k)*.24;
 float a=sin(s*.0059-time*.139*dir+k*4.1);
 float b=cos(turn-.37*a);
 float f=sin(phase*.67+dir*time*.13+braid);
 float reach=(braid>.5?.285:.51)*(.84+.32*f);
 float spread=w*reach+1.55*width;
 float offset=w*(.37*a+.21*b+.156*sin(phase*1.58-.37*time*dir)+braid*(.86*cos(phase*.6-1.04)+.27*f));
 float taper=smoothstep(0.,.096,min(line.z,1.-line.z));
 float dens=ink.z*taper*(.93-braid*.29)*retreat;
 // A dense gorge catches a stronger, slower, diffuse reflection. Read the
 // same optical-density channel as the glyph and ground passes.
 vec2 uv=stem.xy/deform.zw;
 vec2 q=vec2(3.*uv.x+2.*uv.y,3.*uv.y-2.*uv.x)/13.;
 float gorge=smoothstep(.018,.22,textureLod(relief,q,2.15).g);
 float breath=.5+.5*cos(s*.0034+k*2.15-time*.31*dir);
 dens*=.86+.27*gorge+(.12+.17*gorge)*breath;
 float u=line.w;
 float power=glove.z;
#ifdef FLECK
 float seed=abs(ink.w);
 float h=(seed*seed*.88+.20);
 float dither=sin(154.7*seed+s*1.7+time*.24);
 offset+=spread*(u*(.9+.17*b)+.1*sin(u*3.3+turn)+.065*dither);
 float burst=fract(271.42*seed);
 float race=sin(s*.008+k*7.-time*.61*dir);
 float radius=(.33+.86*pow(seed,3.4)+.6*smoothstep(.978,1.,seed))*(.93+.24*smoothstep(-.4,1.,dither));
 radius*=.65+.16*mid;
 grain=radius*view.z;
 gl_PointSize=max(1.,grain*2.06*1.12);
 dens*=h*(.59+.4*burst)*(.82+.18*dither)*(.76+.24*race);
#else
 offset+=u*spread*3.0;
 // These offsets are constant across the width of a bank.
 float away=dir*time*.273;
 contours=vec4(.47*cos(turn*.72-.05*time),
   .54*cos(.56*turn+.81)+.24*sin(1.31*turn+away*.38),
   .81*cos(.34*turn+1.03+braid*4.)+.25*sin(1.16*turn+time*.08),
   smoothstep(.3,1.,sin(turn*.41+1.)*.5+.5));
 grain=0.;
 gl_PointSize=1.;
#endif
 vec2 pos=(stem.xy+velvet+offset*stem.zw-sheet.xy)/sheet.zw;
 vec2 delta=pos-glove.xy;
 float press=exp(-dot(delta,delta)*.000042)*power;
 pos+=delta*press*.268;
 float distanceScale=(1.-.30*mid)*(1.-.55*closeUp)*(1.-.76*smoothstep(2.2,5.5,view.w));
 dens*=eye.w*distanceScale*(1.-press*.84);
 coord=pos;
 path=vec4(u*3.,s,k,braid);
 matter=vec4(dens,turn,dir,gorge);
 gl_Position=vec4((pos/view.xy*2.-1.)*vec2(1.,-1.),.0,1.);
}
