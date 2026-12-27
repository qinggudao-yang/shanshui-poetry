#version 300 es
 precision highp float;
 in vec2 tex;in vec2 alpha;in vec3 local;
 in vec3 aura;in float lamp;uniform vec4 silk;
 uniform sampler2D u;uniform vec3 inkCol,headCol;
 uniform bool reserve;
 out vec4 frag;
 void main(){
  if(reserve){
    // The coarser mip level follows the ink. For hand-lettered or enlarged
    // tiles the atlas differs from the final face, so guard the centre too.
    float density=texture(u,tex,.86).CHANNEL;
    float d=dot(local.xy,local.xy);
    float shoulder=1.-smoothstep(.28,1.22,d);
    float body=smoothstep(.018,.27,density);
    float proxy=alpha.y>.5?.88:(silk.x>.5?.73:.25);
    float mask=max(body*(1.-smoothstep(.66,1.,max(abs(local.x),abs(local.y)))),proxy*shoulder);
    if(mask*alpha.x < .004) discard;
    float weight=smoothstep(4.,15.,local.z)*.84+.15;
    if(silk.x>.5)weight=max(weight,.60);
    frag=vec4(1.,0.,0.,1.)*(weight*mask*min(1.,alpha.x*(silk.x>.5?2.35:1.44)));
  }else{
    float a=min(1.,texture(u,tex,-.25).CHANNEL*1.14)*alpha.x;
    if(a<.004) discard;
    vec3 base=alpha.y==.25?headCol:inkCol;
    if(silk.x>.5){
      float title=step(.4,alpha.y);
      float tint=smoothstep(.27,.93,aura.x);
      if(silk.x<1.5){
        vec3 bank=mix(vec3(.61,.87,.91),vec3(1.,.805,.48),tint);
        vec3 paper=mix(vec3(.715,.804,.888),vec3(.924,.89,.814),tint);
        base=mix(paper,bank,aura.y*.86);
        base=mix(base,vec3(1.,.927,.782),title*.57);
        base=mix(base,vec3(1.,.79,.43),aura.z*.74);
      }else if(silk.x<2.5){
        // 飞雪 (light snow paper): crisp pine-soot ink catching cold slate mist & lone plum crimson.
        base=mix(base,mix(vec3(.13,.26,.38),vec3(.24,.34,.44),tint),.76*aura.y);
        base=mix(base,vec3(.72,.17,.14),aura.z*.90);
      }else{
        base=mix(base,mix(vec3(.074,.243,.263),vec3(.335,.212,.109),tint),.81*aura.y);
        base=mix(base,vec3(.72,.12,.051),aura.z*.90);
      }
      if(alpha.y==.25)base=headCol;
      base=mix(base,silk.x<1.5?vec3(1.,.727,.24):silk.x<2.5?vec3(.72,.17,.14):vec3(.761,.12,.042),lamp);
      a=min(1.,a*(1.+.21*aura.z)+min(.44*lamp,.97)*a);
    }
    frag=vec4(base*a,a);
  }
 }
