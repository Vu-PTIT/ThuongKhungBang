import shadow from '../glsl/shadow.glsl?raw'

// All pigments are mixed in linear light. The same depth wash is used
// on pine silhouettes, foliage and rock, including in the reflected view.
export const vertex = `
attribute vec3 paint;
varying vec3 p;
varying vec3 data;
varying vec3 face;
uniform float time, wind;
void main(){
  vec3 pos = position;
  #ifdef FOLIAGE
    pos.x += .13*paint.z*(sin(1.45*time+.91*pos.x)+.44*cos(2.4*time+pos.y))*wind;
  #endif
  #ifdef PINE
    pos.x += .035*paint.x*sin(time*1.8+pos.x*.62+pos.z*.4)*wind;
  #endif
  p = (modelMatrix*vec4(pos,1.)).xyz;
  face = mat3(modelMatrix)*normal;
  data = paint;
  gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
}
`
export const common = `
varying vec3 p;
varying vec3 data;
uniform sampler2D pigmentMap;
uniform vec3 ink, stone, moss, fog, light, gold, water;
uniform float time, wind, mist, energy, flare, gild, quality, night, abyss, chaos;
${shadow}

// Distance separates the ink silhouettes. The bank stays below the cliff face.
vec3 atmosphere(vec3 colour){
  float d=distance(cameraPosition,p);
  vec2 uv=vec2(p.x+p.z*.63-time*.92,p.y*3.)*.004;
  float clouds=texture2D(pigmentMap,uv).g;
  float bank=1.-smoothstep(1.,12.+d*.036,p.y+(clouds-.5)*21.);
  float air=1.-exp(-pow(max(d-60.,0.)/835.,1.89)*1.85);
  float valley=bank*(.11+.35*clouds)*smoothstep(105.,540.,d);
  vec3 haze=mix(fog,stone,.38*(1.-bank));
  float f=clamp((air+valley)*mist+.18*smoothstep(940.,1600.,d),0.,.985);
  return pow(mix(sqrt(max(colour,vec3(0.))),sqrt(haze),f),vec3(2.));
}
vec3 wash(vec3 colour){
  return atmosphere(colour*mix(.43,1.,sunlight(p)));
}
`

export const stone = common + `
varying vec3 face;
uniform sampler2D limestone;
vec3 karst(vec3 q,vec3 w){
  return texture2D(limestone,q.zy).rgb*w.x
       + texture2D(limestone,q.xz).rgb*w.y
       + texture2D(limestone,q.xy).rgb*w.z;
}
void main(){
  vec3 N=normalize(face);
  vec3 V=normalize(cameraPosition-p);
  float d=distance(p,cameraPosition);
  vec3 w=pow(abs(N),vec3(4.));
  w/=max(dot(w,vec3(1.)),.001);
  vec2 base=vec2(p.x+p.z*.61,p.y-.22*p.x+.33*p.z);
  vec4 patches=texture2D(pigmentMap,base*.0033);
  vec4 grit=texture2D(pigmentMap,base*.033);
  // Use independent scales and offsets to break repeated bands of calcite.
  vec3 q=p*vec3(.017,.013,.017)+vec3(.13,-.17,.64);
  q.y+=.042*sin(p.x*.06+p.z*.05);
  vec3 tex=karst(q,w);
  vec3 chips=karst(q*2.37+vec3(.12,.24,.55),w);
  tex=mix(tex,chips,.14+.59*smoothstep(.31,.77,patches.x));
  float luma=dot(tex,vec3(.27,.63,.10));
  float chlorophyll=smoothstep(.035,.109,tex.g-tex.b);
  // Surface gradient bump mapping works across both sides of the tunnel.
  vec3 X=dFdx(p),Y=dFdy(p);
  vec3 A=cross(Y,N),B=cross(N,X);
  float det=dot(X,A);
  float height=luma*(.18+.38*smoothstep(14.,175.,d));
  vec3 grad=(A*dFdx(height)+B*dFdy(height))*sign(det)/max(abs(det),.000001);
  vec3 n=normalize(N-grad/(1.+length(grad)*.85));
  if(p.y<-.05)discard;
  float cavity=clamp(data.z,-.36,.4);
  float ao=clamp(1.-1.64*cavity,.34,1.17);
  float throat=data.y;
  float green=smoothstep(.14,.5,N.y+.66*(patches.g-.5)+.24*(grit.r-.5)+.06*data.x);
  green=max(green,.91*smoothstep(.47,.74,patches.g+.25*(grit.g-.5))*(1.-.84*throat));
  green=mix(green,1.,chlorophyll*.91)*(1.-smoothstep(.18,.68,throat));
  float broad=.12+.88*smoothstep(.05,.92,luma);
  vec3 rock=mix(vec3(.29,.38,.41),tex,.39)*(.115+.73*broad);
  vec3 forest=mix(ink*.4,stone*.64,broad);
  forest=mix(forest,moss,.79*broad*broad*(.55+1.05*grit.g));
  vec3 albedo=mix(rock,forest,green);
  vec3 L=normalize(vec3(1.06,.713,-.37));
  float shade=sunlight(p);
  float sun=max(0.,dot(n,L))*(.025+.975*shade);
  float skyView=clamp(.54+.46*n.y,.08,1.);
  vec3 ambient=mix(vec3(.034,.075,.098),vec3(.26,.405,.44),skyView);
  vec3 beam=mix(vec3(1.54,1.36,.92),vec3(1.4,.59,.21),clamp(.72*gild+.92*chaos,0.,1.));
  float dark=night+.88*abyss;
  ambient=mix(ambient,vec3(.021,.047,.136)*(.42+skyView),dark);
  beam=mix(beam,vec3(.27,.57,.85),dark);
  ambient=mix(ambient,ambient*vec3(1.1,.62,.48),chaos+.77*gild);
  if(data.z>1.){
    vec4 turf=texture2D(pigmentMap,p.xz*.03);
    vec4 grass=texture2D(pigmentMap,p.xz*.29+turf.rg*.035);
    float blades=smoothstep(.22,.78,turf.g+.26*(grass.r-.5)+.12*data.x);
    albedo=mix(stone,moss,.16+.78*blades);
    albedo=mix(albedo,gold,.26*smoothstep(.49,.88,turf.r+.28*(grass.g-.5)));
    albedo*=.68+.65*grass.g;
    albedo=mix(ink,albedo,smoothstep(.0,.31,p.y+.13*(grass.r-.5)));
    ao=1.;
  }
  vec3 mineral=albedo*(ambient*ao+beam*sun*sqrt(ao));
  mineral*=1.-.73*smoothstep(.35,.82,throat);
  // Cast light catches ridges above the mist, without lifting deep gullies.
  mineral+=vec3(.13,.12,.05)*sun*green*max(0.,n.y)*broad*(1.-dark);
  mineral+=vec3(.015,.05,.072)*dark*sun*ao;
  mineral+=water*.057*max(0.,-n.y);
  float edge=pow(1.-clamp(dot(n,V),0.,1.),4.);
  float fleck=smoothstep(.6,.94,grit.b+.19*patches.r);
  float lip=1.-smoothstep(.006,.087,abs(throat-.49));
  float vein=1.-smoothstep(.0,.023,abs(patches.r+.15*grit.b-.68));
  mineral+=gold*((.13+.68*gild+energy*.24)*fleck*(edge*sun+vein*.39)
          + lip*(.025+.43*fleck+.26*gild)+throat*throat*(.3*energy+flare)*(.3+grit.r));
  mineral+=gold*(.08+gild*.42)*exp(-abs(p.y)*8.)*grit.r;
  gl_FragColor=vec4(atmosphere(mineral),1.);
}
`
export const leaves = common + `
uniform sampler2D atlas;
void main() {
  if(p.y<-.025) discard;
  vec4 s=texture2D(atlas,data.xy);
  if(s.a<.54) discard;
  float k=texture2D(pigmentMap,p.xy*.165+p.z*.023).r;
  vec2 crown=fract(data.xy*vec2(4.,2.))-.5;
  float sun=sunlight(p);
  float shade=clamp(s.r/max(s.a,.15)+.39*(k-.5)+.29*crown.x+.43*crown.y,0.,1.);
  vec3 leaf=mix(ink*.43,stone*.76,shade);
  leaf=mix(leaf,moss,shade*shade*(.18+.86*sun));
  leaf+=gold*smoothstep(.69,.98,shade)*(.15+.28*gild)*sun*(1.-night);
  gl_FragColor=vec4(atmosphere(leaf*(.54+.46*sun)*mix(1.,.44,night)),1.);
}
`
export const pines = common + `
varying vec3 face;
void main(){
  if(p.y<-.03) discard;
  vec4 needles=texture2D(pigmentMap,p.xz*.84+p.yy*.37);
  float s=clamp(data.x*(.29+.92*needles.g+.13*face.y),0.,1.);
  vec3 bark=mix(ink*.43,stone,.27*needles.b);
  vec3 canopy=mix(ink*.67,stone,s);
  canopy+=moss*.28*s*s+gold*smoothstep(.74,.94,s)*(.11+gild*.4);
  gl_FragColor=vec4(wash(mix(bark,canopy,smoothstep(.01,.19,data.x))),1.);
}
`
export const falls = common + `
void main() {
  if(p.y<0.)discard;
  vec4 t=texture2D(pigmentMap,vec2(data.x*.16+data.z,data.y*.74-time*.52));
  float x=data.x+.42*(t.r-.5)*data.y;
  float fade=smoothstep(0.,.21,data.y)*(1.-smoothstep(.36,.92,data.y+.18*(t.g-.5)));
  float edge=smoothstep(0.,.44,min(x,1.-x));
  vec3 silk=mix(fog,light,.42*t.b);
  float streak=smoothstep(.29,.92,t.b+.24*t.g);
  float spray=.18*t.a*data.y;
  gl_FragColor=vec4(silk,fade*(edge*(.15+.55*streak)+spray));
}
`

