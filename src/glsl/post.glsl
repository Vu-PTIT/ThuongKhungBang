varying vec2 vUv;
varying vec3 worldRay;
uniform sampler2D picture,depthMap;
uniform vec2 pixel;
uniform float bloom;
vec3 bright(vec2 p){
 vec3 c=texture2D(picture,p).rgb;
 return max(c-.78,vec3(0.));
}
void main(){
 vec2 q=vUv-.5;
 float g=texture2D(noiseMap,(vUv+vec2(.1,0.))*vec2(aspect,1.)*size/256.).r;
 float thread=texture2D(noiseMap,vUv*vec2(aspect,.13)*size/256.).b;
 vec3 c=texture2D(picture,vUv).rgb;
 // Reconstruct camera rays in world space. Integrate the low cloud layer
 // up to the first opaque surface, so nearby cliffs split the fog.
 if(quality>0. && explore>.01){
  float depth=texture2D(depthMap,vUv).x;
  float range=.15*3600./(3600.-depth*(3600.-.15));
  vec3 ray=worldRay;
  float len=min(680.,range*length(ray));
  ray=normalize(ray);
  float tau=0.,beam=0.;
  for(int i=0;i<10;++i){
   float travel=len*(float(i)+.32+.32*g)*.1;
   vec3 p=cameraPosition+travel*ray;
   vec2 h=p.xz*.0085+vec2(flow*.014,0.);
   float bank=n(h)*.72+.28*n(h*3.+p.y*.022);
   float lowFog=gauss((p.y-9.-bank*24.)*.052)*smoothstep(.45,.89,bank);
   float highCloud=gauss((p.y-135.-bank*38.)*.026)*smoothstep(.54,.92,bank)*.45;
   tau+=(lowFog+highCloud)*len*.00012;
   vec3 rel=p-vec3(24.,62.,-340.);
   float shaft=length(rel.xy-vec2(-.26,-.21)*rel.z);
   beam+=gauss(shaft*.078)*gauss((rel.z-38.)*.019)*len*.00072;
  }
  float strength=mist*explore*(1.-texture2D(field,vUv).x);
  c=mix(c,fog,(1.-exp(-tau))*strength*.64);
  c+=gold*beam*explore*(.32+flare);
 }
 vec3 aura=vec3(0.);
 for(int i=0;i<8;i++){
  float j=float(i);
  aura+=bright(vUv+rot(j*2.4)*pixel*vec2(1.+j*.96,0.));
 }
 c+=aura*bloom*.125;
 c*=1.-.38*dot(q,q);
 vec3 hi=max(c-.80,vec3(0.));
 c=min(c,vec3(.80))+hi/(1.+hi*5.);
 c=pow(max(c,vec3(.0)),vec3(.454545));
 c+=(.018*(g-.5)+.01*(thread-.5))*density;
 gl_FragColor=vec4(c,1.);
}
