uniform vec4 view,sheet,eye,deform;
uniform float tint;
uniform vec2 margin;
uniform highp sampler2D bakedNear,bakedFar,bakedSilk,paperTex;
out vec4 col;

vec3 silk(vec2 q,vec2 tooth){
 return texture(bakedSilk,q).rgb+dot(tooth,vec2(.018,.013));
}
void main(){
 vec2 st=vec2(gl_FragCoord.x,view.y*view.z-gl_FragCoord.y)/view.z;
 vec2 uv=(sheet.xy+st*sheet.zw)/deform.zw;
 vec2 q=vec2(3.*uv.x+2.*uv.y,3.*uv.y-2.*uv.x)/13.;
 vec2 edge=min(st,view.xy-st)/view.xy;
 float feather=1.-smoothstep(.0,.22,min(edge.x,edge.y));
 vec2 tooth=texture(paperTex,gl_FragCoord.xy/256.).zw-.5;
 if(margin.x>=.999){
   col=vec4(silk(q,tooth)*(1.-.08*feather),1.);
   return;
 }
 vec4 a=texture(bakedNear,q), b=texture(bakedFar,q);
 float distant=1.-smoothstep(.61,2.45,view.w);
 vec3 base=mix(a.rgb,b.rgb,distant);
 float waterMask=1.33*a.a;
 if(waterMask>.002){
   vec2 phase=q*6.283185307;
   float tide=.5+.28*cos(phase.x*5.-phase.y+eye.x*.19)
                +.22*sin(phase.y*6.+phase.x*2.-eye.x*.13);
   float reflected=waterMask*(.46+.54*tide)*(.32+.68*distant)*min(1.,eye.w);
   if(tint<1.5)
     base+=mix(vec3(13.,36.,45.),vec3(42.,29.,13.),b.a)*(reflected/255.);
   else if(tint<2.5)
     base-=vec3(28.,18.,10.)*(.84*.84/255.)*mix(reflected,b.a*(.62+.38*tide),.52);
   else
     base-=vec3(23.,10.,6.)*(.885/255.)*mix(reflected,b.a*(.63+.37*tide),.47);
 }
 base+=tooth.x*(3.7/255.);
 float cover=margin.x*(1.-.25*feather);
 if(cover>0.) base=mix(base,silk(q,tooth),cover);
 col=vec4(base,1.);
}
