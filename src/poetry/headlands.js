// Position, half width, half height in fractions of the original opening.
// Leave entire reaches blank. A bank can be very low, or rise as a peak.
// In particular the top of the first bend should lead into empty water.
const reaches = [
  [0.035, 0.474, 0.271, 0.106],
  [0.545, 0.428, 0.181, 0.152],
  [0.839, 0.641, 0.32, 0.215],
  [1.178, 0.306, 0.207, 0.136],
  [0.354, 0.871, 0.19, 0.104],
  [0.885, 1.02, 0.13, 0.218],
  [-0.251, 0.097, 0.23, 0.245],
  [-0.5, 0.307, 0.2, 0.092],
  [0.183, -0.045, 0.281, 0.13],
  [0.59, -0.5, 0.14, 0.168],
  [1.081, -0.21, 0.348, 0.193],
  [1.54, -0.013, 0.263, 0.102],
  [1.408, 0.93, 0.265, 0.175],
  [1.745, 0.546, 0.247, 0.233],
  [1.06, 1.383, 0.205, 0.098],
  [0.685, 1.534, 0.286, 0.16],
  [0.146, 1.359, 0.291, 0.199],
  [-0.269, 1.17, 0.19, 0.19],
  [-0.621, 0.856, 0.22, 0.184],
  [-0.968, 0.183, 0.212, 0.19],
  [-0.872, 1.61, 0.29, 0.119],
  [-0.211, 2.04, 0.23, 0.157],
  [1.88, 1.24, 0.194, 0.221],
  [1.71, -0.745, 0.26, 0.119],
  [-0.42, -0.721, 0.234, 0.222],
  [-1.5, 0.51, 0.175, 0.09],
  [1.17, 2, 0.155, 0.206],
  [2.07, -0.102, 0.195, 0.156],
];

const fragment = `#version 300 es
precision highp float;
in vec2 local, plane;
flat in float id;
uniform int material;
uniform float clock, zoom;
uniform sampler2D relief, grain, lettering;
uniform vec2 area;
uniform vec3 reading;
out vec4 frag;
float sat(float a){return clamp(a,0.,1.);}
float hair(float d,float width){
  float span=max(width,fwidth(d)*.89);
  return (1.-smoothstep(0.,span,abs(d)))*min(1.,width/span);
}
// A warm source, a colder halo and a broken image tapering into the water.
vec3 lightOnWater(vec2 q,float offset,float size,float striation,float t){
  q.x-=offset;
  q.y-=.035*sin(offset*67.+id);
  float dx=q.x*2.55;
  float r=length(vec2(dx,q.y));
  float box=max(abs(dx)*.87,abs(q.y)*.66);
  float aa=max(fwidth(dx)*.48,.011*size);
  float fire=1.-smoothstep(aa*.37,aa*1.73,mix(r,box,.84));
  float spread=.022+.074*sat(q.y);
  float wave=abs(dx+.013*sin(t*1.45+q.y*29.)+.062*q.y*striation);
  float shine=exp2(-wave/spread-4.95*abs(q.y))*smoothstep(.024,.083,q.y);
  shine*=smoothstep(.06,.56,striation+.23*sin(114.*q.y-t*2.7));
  float life=.91+.09*sin(t*1.67+id*9.+offset*35.);
  return life*(vec3(1.,.82,.4)*fire*.95 + vec3(1.,.44,.078)*size*
    (.77*exp2(-r*52.)+.22*exp2(-r*9.)+.99*shine));
}
// Separate petal lobes by the recessed contour. No radial image stamp.
vec3 scroll(vec2 q,float n,float dry){
  float r=length(q),phi=atan(q.y,q.x+.000001);
  float petal=.37+.32*sqrt(.5+.5*cos(phi*n));
  float veining=.66+.19*cos(phi*n+.41);
  float contour=hair(r-petal,.033)+hair(r-.92,.019)+.57*hair(r-.18,.059);
  float bud=1.-smoothstep(petal-.13,petal,r);
  float shell=hair(r-veining,.088)*smoothstep(.4,.76,r);
  float dots=hair(r-.83,.042)*smoothstep(.63,.93,cos(phi*n*2.));
  float wear=smoothstep(.1,.66,dry);
  return vec3(bud*wear,(contour+dots)*wear,shell*wear);
}
void main(){
  float x=local.x, y=local.y;
  vec4 ground=texture(relief,plane);
  float quiet=smoothstep(.018,.267,ground.g);
  float mist=1.-smoothstep(.49,1.,abs(x));
  float alpha=mist*(1.-smoothstep(.73,1.,abs(y)))*(1.-.89*quiet)*(1.-smoothstep(1.56,5.3,zoom));
  if(reading.x>0.){
    vec2 st=gl_FragCoord.xy*reading.yz;
    float edge=min(min(st.x,1.-st.x),min(st.y,1.-st.y));
    float rimFade=1.-smoothstep(.0,.20,edge);
    alpha*=mix(1.,.10*rimFade,smoothstep(.04,.74,reading.x));
  }
  if(alpha<=.001) discard;
  float far=1.-smoothstep(.43,1.12,zoom);
  float t=clock*.59;
  float room=area.x>0.?1.-texture(lettering,gl_FragCoord.xy*area).r:1.;
  vec3 stone=texture(grain,vec2(.503*x+.073*id,.612*id)).rgb-.5;
  vec3 peak=texture(grain,vec2(.716*x+.457*id,.917*id)).rgb-.5;
  vec3 g=texture(grain,vec2(.919*x+.039*y,id*.15+.289*y)).rgb-.5;
  float a=.264*sin(4.1*id), b=.315*cos(2.9*id);
  float wall=exp2(-abs(x-a)*(3.2+sin(2.73*id)));
  float hill=exp2(-abs(x-b+.23)*3.13);
  float foothill=exp2(-abs(x+.21*sin(id*2.81)-.135)*4.6);
  float broken=.232*stone.r+.085*stone.g+.023*stone.b;
  float d=y+(.38*wall+.21*hill+.125+.46*broken+.244*peak.r+.038*peak.g)*mist;
  float n=y+(.16*wall+.312*foothill+.055+broken)*mist;
  float foot=y+.016*g.r;
  float rear=smoothstep(-.029,.019,d);
  float front=smoothstep(-.018,.012,n)*smoothstep(-.87,-.02,y);
  float dry=sat(.54+g.r*.72+g.g*.43+g.b*.71);
  float band=hair(d,.014)+hair(n,.010)*.71;
  float face=sat(.43+stone.r*.9+.88*g.g+.19*g.b);
  float pool=1.-smoothstep(-.18,.153,foot+.076*g.r);
  float bank=max(rear,front)*pool;
  vec3 rgb=vec3(0.);
  float k=0.;
  if(material==4){
    // Azurite in back, two strengths of green closer to the river.
    vec3 shade=mix(vec3(12.,65.,119.),vec3(42.,119.,144.),sat(.15+face+.31*g.r));
    shade=mix(shade,mix(vec3(9.,55.,58.),vec3(30.,135.,97.),face),front);
    float cross=hair(n+.06*g.r,.008)*front+hair(n+.013+.31*g.r,.01)*.44;
    float gilt=(.12+.88*dry)*(.5+.42*cos(id+x*7.1+.27*t))*
      (band+cross*.42+.43*exp2(-abs(n)*25.));
    k=bank*.61+.126*gilt;
    rgb=shade/255.*k+vec3(.72,.53,.18)*gilt*room;
  }else if(material==0){
    // Drag a nearly dry pad across the ridges. The impression breaks into
    // mineral flecks on high points; the deep faces retain polished soot.
    float grit=texture(grain,vec2(x*4.1+id*.83,y*.48+x*.41)).b;
    float fleck=smoothstep(.54,.9,grit*.68+dry*.52);
    float nick=abs(g.r*.27+.19*g.g+n);
    float scratch=exp2(-nick*18.)*fleck;
    float bevel=exp2(-abs(d)*5.6);
    float shade=(.7+.31*cos(id+2.3*x))*(.45+.48*face+.23*grit);
    float holes=(band*(.31+.77*fleck)+scratch*.56)*shade;
    k=bank*.78;
    rgb=mix(vec3(.171,.176,.19),vec3(.048,.048,.058),front)*k;
    rgb+=vec3(.75,.73,.68)*room*(holes*.67+bevel*.092*dry);
  }else if(material==2){
    // Opal light bends over one side of the glaze. The low spots are
    // slightly darker and greener, with a few extremely thin fissures.
    float lip=y+.44*cos(id+2.54*x)+.13*x+.064*g.r;
    float gloss=.25+.73*pow(.5+.5*cos(id*1.26-2.74*x+t*.12),2.);
    float sheen=exp2(-abs(lip)*5.1)*gloss;
    vec2 q=vec2(x*.55,y*.27)+id*.26+g.rg*.027;
    float cell=texture(grain,q).a;
    float lifted=texture(grain,q-.0024).a;
    float crack=1.-smoothstep(.03,.113,cell);
    float ridge=1.-smoothstep(.018,.11,lifted);
    float bloom=exp2(-abs(d-.05)*4.);
    k=.24*bank+.22*bloom+.26*sheen;
    rgb=mix(vec3(.30,.50,.60),vec3(.96,.95,.84),sheen)*k;
    rgb+=(vec3(.166)*ridge-vec3(.19,.17,.12)*crack)*
      (.32+.68*max(bloom,bank))*dry*room;
    rgb+=vec3(.101,.098,.072)*(hair(lip,.024)*gloss+.46*sheen);
  }else if(material==3){
    // Two differently printed layers of an old floral band, partly
    // obscured by ochre. Isolate rosettes to a minority of the bends.
    float aspect=fwidth(y)/max(.00001,fwidth(x));
    float angle=id*4.78;
    float stem=y+.41*sin(4.76*x+angle)+.24*x+.018*g.g;
    float vein=hair(stem,.017)+.58*hair(stem-.062,.01);
    float root=id==3.?-.142:.39*sin(angle*.64);
    float treasure=step(.59,fract(id*.641+.4)) + (id==3.?1.:0.);
    vec3 flower=vec3(0.);
    if(treasure>.5){
      vec2 bud=vec2((x-root)*aspect,y+.41*sin(4.76*root+angle)+.24*root);
      flower=scroll(bud*(2.24+.58*cos(id))+.034*g.rg,mod(id,2.)<1.?8.:6.,dry);
    }
    float film=.22+.34*dry+.33*sat(.46+g.r);
    float wear=smoothstep(.09,.69,film);
    float line=treasure*(vein*.36*(1.-smoothstep(.31,.72,abs(x-root)))+flower.g*.72);
    float ring=treasure*flower.b*wear;
    k=bank*film*.5+.094*wear*dry;
    float print=(treasure*flower.r*.41+line*.37+ring*.19)*room;
    k+=print*(1.-k);
    rgb=mix(vec3(.75,.3,.113),vec3(.09,.457,.398),front)*k;
    rgb-=vec3(.38,.53,.33)*line*wear*room;
    rgb-=vec3(.62,.22,.24)*ring*room;
    rgb+=vec3(.31,.25,.09)*band*dry;
  }else if(material==6){
    // The undercoat is black and the design is made from the line itself:
    // two unequal curling strands, a red edge, and broken deposits of gold.
    float scroll=y+.352*sin(x*3.24+id+.62*sin(x*5.3+id))-.17*x;
    float rivulet=scroll+.11+.097*cos(x*4.86+id*.27);
    float lit=.5+.44*cos(x*4.9+id+.34*t);
    vec3 dust=texture(grain,vec2(x*4.75+id,y*2.02)).rgb;
    float speck=smoothstep(.63,.85,dust.b-.27*dust.r+.32*g.g+.25*dry);
    float curl=hair(scroll,.016)*.7+hair(rivulet,.008)*.39;
    float work=smoothstep(.06,.49,dry+.27*lit)*(.31+.76*lit);
    float twist=sat(.58+.42*cos(id*1.32));
    float gild=(band*(.94-.43*twist)+curl*1.09*twist+speck*.42*exp2(-abs(scroll)*7.4))*work;
    k=.65*bank;
    rgb=mix(vec3(.20,.055,.020),vec3(.055,.022,.020),front)*k;
    rgb+=vec3(.20,.032,.015)*twist*exp2(-abs(scroll)*5.22);
    rgb+=vec3(.94,.69,.30)*gild*room;
   }
  frag=vec4(rgb,k)*alpha*(1.-.23*far);
}`;

export const headlands = {
  bounds: new Float32Array(reaches.flat()),
  fragment,
  visible: /** @param {number} _material @param {number} zoom */ (_material, zoom) => zoom < 5.3,
};
