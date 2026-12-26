#version 300 es
precision highp float;
in vec2 tex,alpha;
in vec3 local;
uniform vec4 silk;
uniform sampler2D u;
out vec4 frag;
void main(){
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
}
