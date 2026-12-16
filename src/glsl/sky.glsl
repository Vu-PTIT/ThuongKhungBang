varying vec2 vUv;
varying vec3 ray;
uniform sampler2D silk,wash,windPaint;

const float PI=3.14159265;
// Spacing is angular. A turn of the camera never drags stars along with it.
float stardust(vec2 angle,float count){
 vec2 cell=vec2(angle.x/(2.*PI),angle.y/(2.*PI))*count;
 vec4 seed=texelFetch(noiseMap,ivec2(floor(cell))&255,0);
 vec2 local=fract(cell)-.15-.70*seed.xy;
 float r=length(local);
 float width=max(.021+.04*seed.w,count*.109/size);
 float twinkle=.72+.28*sin(time*(.6+seed.y)+52.*seed.w);
 return smoothstep(.67,.98,seed.z)*twinkle*(gauss(r/width)+.082*gauss(r/.16));
}
// Broken ridges of paint turn concentrically around each light.
float strokes(vec2 q,float speed){
 float a=atan(q.y,q.x),r=length(q);
 float grain=textureLod(noiseMap,q*8./256.,0.).x;
 vec2 line=vec2(11.*a+speed,26.*r+1.28*sin(a*3.+speed*.11)+grain);
 return .55*textureLod(noiseMap,line/256.,0.).x+.30*textureLod(noiseMap,line*vec2(2.7,1.7)/256.,0.).x+.15*grain;
}
vec3 star(vec2 del,float scale,float seed){
 vec2 q=del/scale;
 float d=length(q);
 if(d>1.85)return vec3(0.);
 float grain=strokes(q,time*.42+seed);
 float r=d+.055*(grain-.5);
 float rim=gauss((r-.54)*9.)+.58*gauss((r-.86)*16.);
 float pulse=.96+.04*sin(seed+time*.77);
 vec3 body=vec3(1.,.62,.095)*(1.34*gauss(r*3.8)+.29*rim);
 body+=vec3(1.,.93,.59)*(1.-smoothstep(.08,.21,r));
 return pulse*(body*(.36+1.25*grain)+vec3(.24,.22,.06)*gauss(d*1.08)*grain);
}
vec2 curl(vec2 uv,vec2 pivot,float speed){
 vec2 offset=(uv-pivot)*vec2(3.,1.);
 float a=speed*gauss(length(offset)*3.7);
 return pivot+rot(a)*offset/vec2(3.,1.);
}
void main(){
 vec3 dir=normalize(ray);
 float az=atan(dir.x,-dir.z),alt=asin(clamp(dir.y,-1.,1.));
 vec2 angle=vec2(az,alt);
 float portrait=1.-smoothstep(.45,1.04,aspect);
 float t=flow*.043;

 float dusk=night+.58*abyss;
 // Alter the flow near the rear meridian, giving each side a
 // different silhouette while keeping a closed 360 degree projection.
 float west=1.-cos(az);
 vec2 uv=vec2(.466-.084*portrait+az*2./PI-.072*sin(az)+.10*west,.54+(alt-.523)*2.25+.26*west);
 uv.x+=.12*west*sin(4.*alt+.17*t);
 uv.y+=.09*west*sin(3.*az+t*.2);
 uv+=drift(vUv)*.57;
 uv+=vec2(-.045*chaos+.071*abyss,.11*chaos-.096*gild);
 uv.y+=sin(6.*az-t)*(.128*chaos+.166*abyss+.075*gild);
 uv+=vec2(.012*sin(4.*alt+t),.027*sin(4.*az+t*.85));
 uv+=.017*(vec2(fb(uv*vec2(6.,2.)+t),fb(uv*vec2(6.,2.)-t))-.5);
 // Mirrored repeats share tangent motion across their seams.
 // Keep the eastern crest clear of its reflected copy at wide aspect ratios.
 uv.y+=smoothstep(.85,1.21,uv.x)*.32*(1.-smoothstep(1.2,2.9,az));
 vec2 folded=1.-abs(mod(uv,2.)-1.);
 float upper=smoothstep(.93,1.47,alt);
 folded=mix(folded,vec2(.59,.74)+dir.xz*.54,upper);
 vec2 paint=curl(folded,vec2(.269,.54),.50*sin(t*1.94)+.46*chaos+.36*flare);
 paint=curl(paint,vec2(.083,.515),-.35*cos(t*1.45));
 vec3 wind=texture2D(windPaint,paint).rgb;
 float stroke=dot(wind,vec3(.26,.58,.16));
 float filigree=smoothstep(.07,.28,wind.r-wind.b)*smoothstep(.32,.85,wind.r);
 float top=smoothstep(.702,1.06,alt);
 float horizon=1.-smoothstep(.035,.41,alt);
 vec2 plane=vec2(.5+.93*sin(az)+.32*(1.-cos(az)),.4+alt*.78);
 plane=mix(plane,vec2(.64,1.52)+dir.xz*.76,smoothstep(.84,1.42,alt));
 plane+=vec2(.026*sin(plane.y*6.+t),.021*cos(plane.x*6.+t*.57));
 plane+=drift(vUv)*.76;
 vec3 mistInk=texture2D(silk,plane).rgb;
 float plume=1.-dot(mistInk,vec3(.32,.53,.15));
 float edge=smoothstep(.14,.76,abs(sin(az))+.45*max(0.,alt-.57));
 float washTone=texture2D(wash,plane*vec2(1.25,1.65)+vec2(.14*t,0.)).r;
 float storm=chaos+.76*abyss+.56*gild;
 float fringe=smoothstep(.04,.84,plume+.33*storm*(1.-washTone));
 float strength=clamp(clouds*(.21+.64*edge+.47*storm+.52*top)*(1.-.91*night),0.,1.);
 float w=smoothstep(.105,.325,alt)*(1.-.91*top);
 float bands=clamp((stroke-.12)*1.12*clouds,0.,1.);
 vec3 high=mix(stone,cloud,.37);
 vec3 skyColor=mix(high,sky,1.-smoothstep(.145,.89,alt));
 vec3 c=mix(skyColor,cloud,.59*(1.-bands)*w);
 c=mix(c,ink,.53*(1.-smoothstep(.07,.25,stroke))*w);
 c=mix(c,mix(light,gold,.34*gild),clamp(bands*w*(.87-.53*abyss),0.,1.));
 c=mix(c,ink*.62,.76*abyss);
 // Large ink silhouettes return in the storm and the last amber glow.
 vec3 rolled=mix(mix(sky,light,.34),cloud,smoothstep(.12,.44,plume));
 rolled=mix(rolled,stone,smoothstep(.37,.71,plume));
 rolled=mix(rolled,ink*.54,smoothstep(.62,.96,plume));
 float clearCentre=smoothstep(.18,.68,alt);
 c=mix(c,rolled,clamp(.44+.19*edge+.14*chaos-.22*abyss,0.,1.)*clearCentre);
 c+=gold*.31*gild*gauss((plume-.52)*15.)*washTone;
 c=mix(c,mix(stone,ink,smoothstep(.33,.82,plume)),fringe*strength);
 c+=gold*filigree*(.39+.54*gild)*w*density;
 c+=accent*gild*.71*gauss((stroke-.57)*6.)*w;
 c*=1.+(washTone-.5)*(.072+.31*storm);
 // Use the shape of the wind to grade the nocturnal field. The shapes
 // of the stars, halos, horizon and crescent are computed independently.
 vec3 cobalt=mix(vec3(.006,.018,.084),sky,.54+.2*washTone);
 vec3 blue=mix(cobalt,pow(wind,vec3(2.2))*vec3(.85,.91,1.11),.91*min(clouds,1.)*w);
 blue+=vec3(.006,.012,.045)*washTone;
 blue=mix(blue,vec3(.019,.072,.18),top*.64);
 c=mix(c,blue,night);
 c+=vec3(.03,.13,.095)*(1.-min(1.,chaos+gild+abyss+night))*w*(.25+plume);
 c=mix(c,fog,horizon*(.8+.12*night));
 // A warm circle of light on clear days, cut into a crescent at night.
 vec2 sun=vec2(.292-.124*portrait,.571+.018*night+.009*portrait);
 vec2 offset=vec2((az-sun.x)*cos(sun.y),alt-sun.y);
 float radius=.048+.014*night;
 vec2 moon=offset/radius;
 float r=length(moon);
 float brush=r<3.4?strokes(moon*.55,-t*11.):.5;
 float disk=1.-smoothstep(.955,1.018,r+.093*(brush-.5));
 float bite=smoothstep(.796,.878,length(moon+vec2(.384,-.23))+.071*(brush-.5));
 float crescent=disk*mix(1.,bite,smoothstep(.31,.93,night));
 vec3 warm=mix(vec3(1.,.79,.43),vec3(1.,.52,.061),night);
 float aureole=gauss(r*.61)*(.23+.38*brush)+gauss((r-1.22)*7.)*.17*brush;
 c+=warm*scattering*(aureole+.071*gauss(r*.25));
 c=mix(c,cobalt*.84+.024*vec3(.3,.53,.88)+vec3(.02,.035,.12)*brush,disk*(1.-bite)*night);
 c=mix(c,warm*(.96+.5*brush)+vec3(.53,.38,.15),crescent);
 if(dusk>.002){
   float fine=stardust(angle,256.)+.55*stardust(angle+.31,512.);
   float clear=smoothstep(.18,.36,alt)*(1.-smoothstep(1.25,1.55,alt));
   c+=vec3(.98,.87,.58)*fine*clear*dusk*(1.-.93*bands*w)*smoothstep(1.,2.,r);
   vec2 a=vec2(mod(az+PI*.5,PI)-PI*.5,alt);
   vec3 sparks=vec3(0.);
   const vec3 lights[12]=vec3[12](
     vec3(-.713,.462,.031),vec3(-.56,.618,.04),vec3(-.071,.631,.03),
     vec3(.038,.545,.048),vec3(.177,.685,.022),vec3(.446,.511,.028),
     vec3(.607,.586,.049),vec3(.786,.365,.044),vec3(1.12,.61,.029),
     vec3(-1.22,.783,.054),vec3(.128,.907,.044),vec3(-.385,1.11,.046));
   for(int i=0;i<12;++i){
    vec3 s=lights[i];
    s.x+=.19*smoothstep(.1,.7,-cos(az));
    if(i==2)s.xy=mix(s.xy,vec2(-.109,.675),portrait);
    if(i==3)s.xy=mix(s.xy,vec2(.052,.519),portrait);
    if(i==4)s.xy=mix(s.xy,vec2(.014,.713),portrait);
    sparks+=star((a-s.xy)*vec2(cos(s.y),1.),s.z,float(i)*41.3);
   }
   c+=sparks*dusk*smoothstep(1.14,1.99,r)*(1.-portrait*.41*bands);
 }
 c+=gold*chaos*.18*gauss((fract(r*.18-time*.046)-.5)*95.)*washTone;
 gl_FragColor=vec4(c,1.);
}