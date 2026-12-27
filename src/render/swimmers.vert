// Each visible swimmer is anchored by arc length, with a moving fin, two
// eyes, seven filaments and a short train of glints.
uniform vec4 cells[192];
float beat;
vec2 spine(float u,float v){
  return vec2(16.-36.*u,u*u*(1.34+15.*max(0.,u-.7))*sin(6.4*u-beat)+v);
}
void main(){
  int offset=gl_InstanceID*4;
  vec4 pose=cells[offset], light=cells[offset+1];
  beat=timing.x*3.78+light.x;
  mat2 turn=mat2(cos(pose.z),sin(pose.z),-sin(pose.z),cos(pose.z));
  int id=gl_VertexID;
  float side=1., width=1., glow=light.y*(1.-timing.y)*.88;
  vec2 local=vec2(0.), tangent=turn[0];
  if(mode==1){
    if(id<2){
      local=vec2(11.,id==0?-1.3:1.3);
      width=min(pose.w*.72+.31,1.7);
      glow*=.94;
    }else if(id<9){
      float m=float(id-2), age=fract(beat*.12+m/7.);
      local=vec2(16.-36.*(1.04+.64*age),4.*sin(age*6.+beat*.84+m*.17));
      width=.76+.51*(1.-age);
      glow*=.71*(1.-age);
    }else{
      width=1.48;
      glow=light.z*1.46;
    }
  }else if(id<8){
    int i=clamp((id-1)/2,0,2);
    side=id==0?1.:id==7?-1.:(id&1)==1?1.:-1.;
    local.x=float(i-1)*8./pose.w;
    width=i==1?1.3:.72;
    glow=i==1?light.z:0.;
  }else{
    id-=8;
    bool body=id<7*88;
    int block=body?88:28;
    if(!body) id-=7*88;
    int j=id/block, k=id%block;
    side=k==0?1.:k==block-1?-1.:(k&1)==1?1.:-1.;
    float u=float(clamp((k-1)/2,0,block/2-2))/float(block/2-2);
    float v;
    if(body){
      float q=float(j-3)/3., fin=max(0.,(u-.738)/.262);
      float edge=4.65*sqrt(max(0.,sin(3.141593*min(1.,u*1.4))))*(1.-.71*u)+.39*sin(3.141593*u)+fin*4.95;
      v=edge*q*(1.+.17*sin(beat)*fin);
      u-=.1*fin*(1.-q*q);
      width=abs(j-3)==3?1.14:.76;
      glow*=(abs(j-3)==3?.86:.39)*(1.-.27*fin);
    }else{
      float q=float(j%4)/3.;
      v=(j<4?-1.:1.)*(2.96+u*(3.73+sin(beat*.83))*(1.-q*.64)+2.1*sin(3.141593*u));
      width=.91;
      glow*=.76*(1.-.73*q)*(1.-.47*u);
      if(pose.w<=1.7 && j%4!=0 && j%4!=3) glow=0.;
      u=.275+.31*u+.054*sin(u*3.141593)*q;
    }
    local=spine(u,v);
    tangent=turn*(spine(u+.001,v)-local);
    if(k==0 || k==block-1) glow=0.;
  }
  submitVertex(pose.xy+pose.w*(turn*local),tangent,side,width,glow,.84+.16*timing.y);
}
