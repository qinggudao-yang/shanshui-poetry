// This fragment is painted below the water and type. Keep all the pigment
// in display-space units (0..255) until the final dither. The only motion
// allowed to cross a bank is the reflection: the bank itself is stationary.
const header = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 uv;
uniform vec4 field;
uniform sampler2D relief, grain, gradation;
uniform float clock, zoom;
uniform int material;
uniform vec3 reading;
out vec4 frag;

`;
const finish = `  // Calm reading basin when a poem folio opens so non-winter themes match
  // the clean museum paper legibility of indigo/xuan/snow.
  if(reading.x>0.){
    vec2 st=gl_FragCoord.xy*reading.yz;
    float edge=min(min(st.x,1.-st.x),min(st.y,1.-st.y));
    float rim=1.-smoothstep(.0,.24,edge);
    float cover=reading.x*(1.-.30*rim);
    vec3 calm=material==0 ? vec3(9.,9.5,11.)+vec3(4.,4.,4.5)*wash
            : material==2 ? vec3(226.,236.,240.)-vec3(12.,8.,4.)*wash
            : material==3 ? vec3(241.,228.,202.)-vec3(9.,11.,12.)*wash
            : material==4 ? vec3(8.,24.,34.)+vec3(6.,18.,20.)*wash
            : material==6 ? vec3(13.,8.5,7.5)+vec3(10.,5.,3.)*wash
            : c;
    c=mix(c,calm,cover*.88);
  }
  c+=grainy*(material==6?2.5:material==0?3.2:5.0);
  frag=vec4(c/255.,1.);
}
`;

export const pigment = `${header}
uniform int bakeLayer;
uniform float tileSize;
const float TAU=6.283185307;
float sat(float v){ return clamp(v,0.,1.); }
float crest(float h,float span){ return exp2(-1.442695*abs(h)/span); }
float taper(float h,float span){
  float aa=max(span,fwidth(h)*.82);
  return (1.-smoothstep(0.,aa,abs(h)))*min(1.,span/aa);
}
float tooth(vec2 t){ return texture(grain,t).r-.5; }

// p is oblique atlas space, w follows the displayed axes. Every linear
// combination below has integral coefficients in at least one of them.
vec2 p,w;
float x,y,rough,cloud,stone,shore,water,wash,quiet,far,closeUp,grainy;
float ridge,fold,vein,light;
vec4 bed,passage;

vec3 azurite(){
  // Authentic Wang Ximeng mineral azurite + malachite + fine antique gold contours.
  float sky=sat(.27+.31*(sin(3.*x+y+1.5)+.46*cos(2.*y-x+.8))+.45*cloud+.10*stone);
  vec3 paper=mix(vec3(6.,16.,30.),vec3(21.,74.,124.),sat(.12+sky*.88+.52*shore+.15*cloud));
  float divide=ridge-.166;
  float face=sat(.42+.4*sin(3.*y+x-.5)+.4*cloud+.26*sin(6.*x-y));
  paper+=vec3(15.,34.,42.)*crest(divide+.048,.068)*(.27+.62*face);
  vec3 slope=mix(vec3(5.,32.,38.),vec3(19.,96.,78.),sat(.22+.56*face+.58*shore));
  slope+=vec3(18.,28.,14.)*crest(divide-.025,.113);
  float width=.021+.048*quiet+.017*far;
  vec3 c=mix(paper,slope,smoothstep(-width,width,divide));
  vec3 hill=mix(vec3(6.,17.,27.),vec3(13.,60.,52.),sat(.21+.68*face+.35*cloud));
  c=mix(c,hill,smoothstep(.104,.207,fold));
  // Fine antique gold filigree catching the mineral ridges.
  float foil=(.12+.92*face*face)*sat(1.12-1.28*quiet)*(.28+.72*light);
  float cut=fold-.157+.005*rough;
  c+=vec3(96.,72.,20.)*foil*(.40*crest(cut,.045)+.72*taper(cut,.008)+
      taper(cut+.018,.004)*smoothstep(.12,.38,rough+.44*grainy));
  c+=vec3(48.,36.,10.)*bed.a*(.45+light)*smoothstep(.18,.68,rough+grainy*.6);
  c+=vec3(8.,24.,28.)*water*(.53+.44*cos(7.*y-2.*x)+.16*stone);
  c=mix(c,vec3(5.,18.,30.)+vec3(6.,22.,22.)*light,smoothstep(.02,.79,water)*.70);
  float air=.51+.35*cos(2.*y-x+1.4)+.16*sin(3.*x+y+.8*cos(y*5.));
  float pass=sin(y-x+1.21)+.4*sin(x*2.+y*3.)+.26*cloud;
  vec3 gouache=mix(vec3(14.,50.,84.),vec3(5.,16.,28.),sat(air+.35*quiet+.25*water+.24*cloud));
  gouache=mix(gouache,vec3(8.,42.,42.),.62*smoothstep(-.3,.47,pass));
  gouache+=vec3(7.,16.,28.)*(.5+.5*cos(2.*x-3.*y+sin(3.*y)+1.7));
  gouache+=vec3(10.,38.,24.)*crest(pass-.03,.32)*(1.-quiet*.42);
  c=mix(c,gouache,.48*far+.08+.18*quiet);
  c=mix(c,vec3(6.,19.,29.)+c*.36,quiet*.71);
  c+=vec3(10.,14.,15.)*stone*(1.-quiet*.62)+vec3(5.,7.,5.)*rough;
  return c;
}

// Soot on a rubbing. Grey mineral light grazes the edge of the dry ink.
// Large calm interiors alternate with narrow patches of fibrous relief.
vec3 rubbing(){
  float blend=sat(.52+.32*cos(x+2.*y+cloud)+.28*cloud);
  float charcoal=crest(ridge-.115,.128)*(.42+.68*blend);
  float drag=texture(grain,vec2(w.x*2.,w.y*14.)+cloud*.031).g-.5;
  float powder=smoothstep(.02,.39,rough*.71+grainy*.51+.29*drag);
  vec3 c=vec3(5.,5.,6.)+vec3(9.,9.,10.)*wash;
  c+=vec3(12.,15.,20.)*sat(.14+charcoal+.56*shore-.85*quiet);
  c+=vec3(11.,10.,8.)*crest(fold-.18,.086)*(.24+.87*light+.38*powder);
  c+=vec3(18.,18.,20.)*powder*taper(ridge-.11,.025)*(.13+.84*light);
  c+=vec3(5.,5.,4.)*drag*charcoal+vec3(5.)*stone*wash;
  c=mix(c,vec3(6.,6.,7.)+vec3(8.,9.,11.)*water*light,smoothstep(.1,.8,water)*.72);
  return mix(c,vec3(5.,5.,6.),quiet*.53)+rough*2.7;
}

// Pale paper. The wet edge has a cool outer tide-mark, a white margin,
// and a separate, sparse dry-fibre grain. The text reserve stays warm.

// Northern Song Ru-ware celadon ("雨过天青云破处"): misty sky-blue-grey glaze,
// luminous warm sesame-ivory crackle lip, zero mint-cyan cast.
vec3 glaze(){
  float pool=sat(.24+.46*shore+.36*wash+.25*cloud+.18*water);
  float shine=crest(vein+.14,.28)*(.45+.60*light);
  vec3 c=mix(vec3(236.,241.,243.),vec3(158.,186.,198.),pool*.86);
  c+=vec3(24.,24.,21.)*shine;
  c-=vec3(13.,10.,6.)*smoothstep(-.03,.49,ridge);
  float corner=smoothstep(.02,.37,shore+.27*stone+.24*cloud)*sat(1.-quiet);
  vec2 cells=p*6.+vec2(stone*.027+cloud*.052,cloud*.081+rough*.003);
  float crack=texture(grain,cells).a;
  float crack2=texture(grain,cells+vec2(-.002,-.001)).a;
  float br=1.-smoothstep(.026,.124,crack);
  float rim=1.-smoothstep(.023,.111,crack2);
  c+=corner*(vec3(18.,16.,13.)*rim-vec3(24.,21.,16.)*br);
  c+=vec3(8.,7.,6.)*crest(ridge-.21,.049);
  c+=vec3(5.,5.,5.)*stone+vec3(3.)*rough;
  return mix(c,vec3(226.,235.,240.),.60*quiet);
}

// Mogao Cave fresco wall: aged Tang hemp-sandstone ground with restrained
// mineral cinnabar-ochre and verdigris glazes — harmonious, never blotchy.
vec3 mural(){
  float patchiness=cloud*.55+stone*.32+rough*.12+grainy*.062;
  float cut=fold+.38*shore+.23*patchiness-.24;
  float under=vein+.35*cloud+.18*stone+.047*rough-.27;
  vec3 c=mix(vec3(246.,234.,208.),vec3(220.,189.,142.),sat(.27+.48*wash+.30*cloud));
  float red=smoothstep(-.04,.18,cut)*(.34+.32*wash+.18*patchiness);
  float green=smoothstep(.18,.44,under)*(.36+.32*shore+.12*water);
  c=mix(c,vec3(172.,82.,52.),red*.68);
  c=mix(c,vec3(78.,136.,126.),green*.72);
  c+=vec3(18.,19.,16.)*red*green;
  c+=vec3(14.,14.,11.)*crest(cut-.103,.09)*smoothstep(.12,.66,rough+.38);
  c-=vec3(34.,28.,19.)*taper(under-.295,.019)*(.42+.48*wash);
  c+=vec3(6.,6.,7.)*stone+vec3(9.,8.,8.)*rough;
  c=mix(c,vec3(242.,226.,196.),.26*water+.74*quiet);
  return c;
}

// Silver on indigo. Horizontal interruptions in the reflection follow
// the wavefront at different speeds, never the camera.

// Ming/Qing obsidian-chestnut black lacquer: deep restrained cinnabar sheen
// and razor-fine 24k brushed gold leaf threads — regal, never blood-red.
vec3 lacquer(){
  float plane=.34*cos(3.*x+y+.34*cos(3.*y))+.41*sin(x-y+.44*sin(2.*x))+
      .18*bed.b+.047*cloud+.023*stone;
  float sheen=crest(plane+.04,.147)*(.36+.56*wash);
  vec3 c=vec3(11.,7.,6.)+vec3(14.,5.,4.)*wash;
  c+=vec3(54.,14.,10.)*sheen;
  c+=vec3(28.,10.,7.)*smoothstep(.09,.18,plane)*crest(plane-.11,.13);
  c=mix(c,vec3(10.,7.,6.),.69*smoothstep(.25,.72,water));
  float gilt=clamp(.32+.49*shore+.41*stone-.62*quiet,0.,1.)*(.50+.62*light);
  float rim=plane-.112+.004*rough;
  c+=vec3(204.,148.,56.)*gilt*(taper(rim,.0048)+.48*taper(rim+.018,.0026));
  c+=vec3(102.,62.,18.)*gilt*crest(rim,.044)*smoothstep(.12,.61,rough+grainy);
  return mix(c,vec3(10.,7.,6.),quiet*.68);
}

// 飞雪 · 白茫茫真干净 (fallback path): crisp cold snow Xuan paper with soft glacial hills.

void main(){
  if(bakeLayer==0){
    w=field.xy+uv*field.zw;
    p=vec2(3.*w.x+2.*w.y,3.*w.y-2.*w.x)/13.;
  }else{
    p=gl_FragCoord.xy/tileSize;
    w=vec2(3.*p.x-2.*p.y,2.*p.x+3.*p.y);
  }
  x=p.x*TAU; y=p.y*TAU;
  bed=texture(relief,p);
  far=1.-smoothstep(.43,1.01,zoom);
  closeUp=smoothstep(1.23,4.7,zoom);
  grainy=bakeLayer!=0 ? 0. : fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  vec2 warp=vec2(tooth(p+vec2(.12,.39)),tooth(vec2(p.y,-p.x)+vec2(.3,.63)));
  cloud=tooth(p*2.+warp*.074)+.42*tooth(p*5.+.16*warp)+.19*tooth(p*9.);
  stone=texture(grain,3.*p+warp*.079).g-.5;
  stone+=.49*tooth(29.*p+.42*warp)+.31*tooth(55.*p+.56*warp);
  rough=texture(grain,13.*p+.16*warp).b-.5;
  rough+=.63*(texture(grain,31.*p+.08*warp).b-.5);
  water=bed.r;
  // One travelling bank can be followed at all distances. Distort its edge
  // in world coordinates, never against a camera-sized vignette.
  passage=texture(gradation,p+.012*warp+vec2(.004*stone,.003*cloud));
  quiet=smoothstep(.011,.34,bed.g);
  shore=smoothstep(.06,.68,bed.b+.23*cloud+.097*stone+.017*rough);
  wash=sat(.45+.26*sin(x*3.+y+.37*cos(4.*y))+.28*cos(x-4.*y)+.31*cloud+.16*stone);
  float body=.48*sin(3.*x+y+.56*sin(5.*y))+.32*cos(x-4.*y)+.2*sin(2.*y+x);
  ridge=body*.38+.33*bed.b+.072*water+.18*tooth(p)+.12*cloud+.053*stone+.013*rough;
  fold=.57*body-.22*bed.b+.18*sin(y*3.+x*2.+1.)+.137*cloud+.043*stone;
  vein=sin(x*3.-y+.68*sin(4.*y))+.43*cos(x+3.*y)+.34*cloud+.11*stone;
  light=.52+.35*cos(x-3.*y+stone*.39+.165*clock)+.13*sin(.093*clock+2.*x+y);
  float pool=passage.r, high=passage.g, ember=passage.b, veil=passage.a;
  float rest=sat(.76*pool+.34*veil);
  shore=sat(shore+.38*high-.24*pool);
  wash=sat(wash+.24*high+.12*ember-.23*pool);
  ridge+=.128*high-.116*pool+.078*ember;
  fold+=.081*high-.13*veil+.10*ember;
  light=sat(light+.27*ember-.21*pool);
  vec3 c;
  if(material==4) c=azurite();
  else if(material==2) c=glaze();
  else if(material==3) c=mural();
  else if(material==6) c=lacquer();
  else c=rubbing();
  // Treat warm and cool passages as distinct transparent glazes. The open
  // interval at a confluence gets a quiet dark (or bare silk) instead.
  float space=.83-.41*quiet-.14*closeUp;
  if(material==2 || material==3){
    c+=space*(vec3(-16.,-6.,-1.)*high + vec3(4.,-7.,-20.)*ember);
    vec3 restPaper=material==2 ? vec3(230.,239.,243.) : vec3(245.,232.,206.);
    c=mix(c,restPaper+vec3(-5.,0.,5.)*veil,rest*.53);
  }else{
    if(material==4){
      c+=space*(vec3(-2.,22.,16.)*high+vec3(36.,19.,-4.)*ember);
      c=mix(c,vec3(5.,18.,31.)+c*.21,.77*pool);
      c=mix(c,vec3(28.,62.,80.)+.18*c,.43*veil*space);
    }else{
      vec3 dye=material==0 ? vec3(11.,11.,11.) : vec3(26.,13.,3.);
      c+=space*(dye*ember+vec3(6.,11.,15.)*veil);
      c*=1.-rest*.24;
    }
  }
  // Soften broad contrasts as the screen fills with readable type.
  if(material==4) c=mix(c,vec3(5.,18.,28.)+c*.47,.22*far+.42*closeUp+.13*quiet);
  if(material==3) c=mix(c,vec3(244.,229.,202.),.16+.36*quiet+.22*closeUp);
  if(material==6) c*=1.-.15*closeUp-.14*quiet;
  if(bakeLayer!=0){
    frag=vec4(c/255.,bakeLayer==1 ? wash : quiet);
    return;
  }
${finish}`;

// Change only the amount of softening relative to the near proof. For an
// affine mix towards a constant, divide out its existing attenuation first.
export const samplePigment = `${header}
uniform sampler2D bakedNear,bakedFar;
void main(){
  vec2 w=field.xy+uv*field.zw;
  vec2 p=vec2(3.*w.x+2.*w.y,3.*w.y-2.*w.x)/13.;
  vec4 a=texture(bakedNear,p), b=texture(bakedFar,p);
  float wash=a.a, quiet=b.a;
  float far=1.-smoothstep(.43,1.01,zoom);
  float closeUp=smoothstep(1.23,4.7,zoom);
  float reference=smoothstep(1.23,4.7,1.6);
  float delta=closeUp-reference;
  vec3 c=a.rgb*255.;
  if(material==4){
    float attenuation=1.-.53*(.42*reference+.13*quiet);
    c+=(vec3(5.,18.,28.)-.53*c)*(.42*delta/attenuation);
  }else if(material==3){
    float attenuation=1.-.16-.36*quiet-.22*reference;
    c=mix(c,vec3(244.,229.,202.),.22*delta/attenuation);
  }else if(material==6){
    c*=1.-.15*delta/(1.-.15*reference-.14*quiet);
  }
  c=mix(c,b.rgb*255.,far);
  float grainy=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
${finish}`;
