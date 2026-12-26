// One instance per visible fan. The four curve families share the same
// time and ink equations as the software strokes.
uniform vec4 cells[192];
uniform int steps;
vec4 cell,spin,shape,params;
float p,t,aspect,tilt,handed,q,h,a,evolve;
int kind;
mat2 turn;
vec2 curve(float f){
  float v=2.*f-1., x,y;
  if(kind==0){
    float angle=handed*(f*5.58+.6*evolve-.74*q+tilt);
    float r=(.12+.76*(.29*q+.71*h))*(.55+.38*f+.067*sin(angle*3.+a*.43));
    x=.88*r*cos(angle)+.24*v*v+.12*f*evolve;
    y=.82*aspect*r*sin(angle)+.13*v*v*tilt;
  }else if(kind==1){
    float e=v+.12*evolve;
    x=1.19*e-.37*q*e*e+.24*h;
    y=aspect*handed*(.21*cos(e*3.7+a*.33)+(.13+.58*h)*sin(e*2.34+.6+tilt*.55+t*.43)+.22*q+.27*e*e);
  }else if(kind==2){
    x=1.35*v+.16*sin(q*2.+t*.62);
    y=handed*aspect*((h-.28)*(.62+.47*cos(v*3.13+p+t))+
      .28*sin(2.84*v+.54*q+t*.74)+.16*sin(4.7*v+p-.31*t));
  }else{
    x=1.14*v+.48*q*(1.-f)*(1.-f)-.6*sin(2.9*f)*h;
    y=handed*aspect*((.62+q*.69)*cos(f*2.3+.6*sin(a*.86))+.59*q*f*f+.1*h*sin(f*4.21+a));
  }
  return turn*vec2(x,y);
}
void skipVertex(){gl_Position=vec4(2.,2.,0.,1.); gl_PointSize=1.;}
void main(){
  int base=4*gl_InstanceID;
  cell=cells[base]; spin=cells[base+1]; shape=cells[base+2]; params=cells[base+3];
  p=spin.x; t=spin.y*timing.x; handed=spin.w; aspect=shape.x; tilt=shape.y;
  kind=int(shape.z);
  float angle=spin.z+.13*sin(p+t);
  turn=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
  int count=int(params.x)+(kind==0?3:0);
  int id=gl_VertexID, n=steps+1;
  int block=2*n+2, j=id/block, i=clamp((id%block-1)/2,0,steps);
  float side=(id%block==0 || id%block==block-1)?(id%block==0?1.:-1.):((id&1)==1?1.:-1.);
  bool cap=id%block==0 || id%block==block-1;
  float strength=1.-.88*timing.y;
  if((mode==1 && id>=3*n) || (mode==0 && j>=14)){
    int index=mode==1?id-3*n:(id-14*block)/6*6;
    if(index>=(params.y==0.?20:12)){skipVertex();return;}
    float m=float(index), age=fract(shape.w*29.+m*.61803+t*.109), v=2.*age-1.;
    vec2 pos=cell.xy+cell.z*turn*vec2(v*(1.23+.27*sin(m)),
      aspect*(.18*cos(v*3.11+t)+.44*sin(37.*m+p)+.28*tilt*v*v));
    float l=cos(p+2.43*m+t*2.8);
    float light=cell.w*(.76+1.16*l*l)*sin(3.141593*age);
    float width=.61+(index%5==0?.88:.31);
    if(mode==0){
      int k=(id-14*block)%6;
      if(k<3) pos-=turn[0]*9.;
      width=k<3?.72:.94;
      side=k==0 || k==1 || k==3?1.:-1.;
      if(k<3 || k==5 || light<=.065) light=0.;
    }
    submitVertex(pos,turn[0],side,width,light,strength);
    return;
  }
  if(mode==1){
    j=id/n==0?1:id/n==1?count-3:3;
    i=id%n;
    if(id/n==2?(shape.w>=.44 || i%3!=0):i%2!=0){skipVertex();return;}
  }
  if(j>=count || (mode==0 && j==3 && shape.w<.44)){skipVertex();return;}
  float m=float(j), u=float(i)/float(steps);
  q=m/float(count-1); h=q*q; a=t+p+q*1.85; evolve=cos(.67*a+q*1.33);
  float weight=j>1 && j%2==0?smoothstep(.54,.94,timing.w):1.;
  float ink=cell.w*weight*(j==1?1.28:j==count-3?1.07:.69+.31*cos(1.68*m+t*.73));
  float start=clamp(.05+.18*sin(m*3.89+p)+q*.1,0.,.34);
  float end=1.-.25*(.5+.5*cos(3.31*m+q*2.+t*.81+p));
  float f=mix(start,end,u);
  vec2 center=curve(f), pos=cell.xy+cell.z*center;
  float edge=min(1.,min(u*5.,(1.-u)*4.6));
  float crest=max(0.,cos(u*6.81-t*2.9+q*1.6+p));
  float light=ink*edge*(.61+.31*crest+.51*pow(crest,8.));
  float width=(j==1?1.36:j%3==0?1.05:.88)*min(1.,.52+edge);
  vec2 tangent=turn[0];
  if(mode==0){
    tangent=curve(f+.001)-center;
    if(cap) light=0.;
  }else if(id/n==2){
    width=.84; light*=1.9;
  }else{
    float dust=cos(float(i)*41.+p+m*17.);
    pos+=turn[1]*(4.+4.*evolve+13.*dust);
    width=.53+.77*dust*dust;
    light*=1.28*max(0.,.29+.71*cos(u*9.-p-t*1.7+m));
  }
  submitVertex(pos,tangent,side,width,light,strength);
}
