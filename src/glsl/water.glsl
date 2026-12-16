varying vec3 pos;
varying vec4 clip;
uniform sampler2D reflection,relief;
float wave(vec2 p, float age){
 float radius=length(p);
 float a=mod(age,8.);
 return sin(radius*5.-a*9.)*gauss((radius-a*1.8)*.54)*smoothstep(0.,.7,a)*(1.-smoothstep(4.,8.,a));
}
void main(){
 vec2 uv=clip.xy/clip.w*.5+.5;
 vec2 p=pos.xz;
 float depth=length(pos-cameraPosition);
 float farLake=smoothstep(45.,280.,depth);
 vec2 f=p*vec2(.47,2.3);
 float k=flow*.54;
 float swell=fb(f*.35+vec2(k*.36,k*.22));
 float rip=fb(f+vec2(k*.55,swell*3.-k))-.5;
 float rip2=fb(f*2.9+vec2(-k,k*.6))-.5;
 float circle=wave(p-vec2(0,-8),time*.82)+wave(p-vec2(8,-4),time+4.);
 circle+=wave(p-vec2(-12,-17),time*.9+1.);
 circle+=sin(depth*2.8-time*12.)*gauss((depth-74.+pulse*58.)*.15)*flare*2.;
 circle+=energy*gauss((uv.x-tip.x)*9.)*sin(uv.y*220.-time*7.)*.58;
 float a=(rip+.42*rip2+.1*circle);
 vec2 off=vec2(.006*(swell-.5)+a*.007,.07*a+.06*(swell-.5))*(1.-.81*farLake);
 vec3 ref=texture2D(reflection,vec2(uv.x,1.-uv.y)+off).rgb;
 vec3 norm=normalize(vec3(.065*rip2,1.,a*.22));
 vec3 v=normalize(cameraPosition-pos);
 float fres=pow(1.-sat(dot(v,norm)),3.);
 // A height/depth atlas estimates the separation to nearby rock and sand bars.
 vec2 atlas=vec2(p.x,-p.y-340.)/1520.+.5;
 float lap=0.;
 if(max(abs(atlas.x-.5),abs(atlas.y-.5))<.495){
  for(int i=0;i<6;i++){
   float a=float(i)*2.4;
   vec2 uv2=atlas+vec2(sin(a),cos(a))*(.00095+.00048*float(i))*(.8+swell*.56);
   lap+=1.-smoothstep(.934,.952,texture2D(relief,uv2).x);
  }
 }
 float shadow=sunlight(pos);
 float nearBank=smoothstep(.0,3.5,lap);
 vec3 col=mix(water*.43,water*1.14,sat(farLake+.5*swell+.42*a));
 col=mix(col,ref,.21+.56*fres);
 col=mix(col,mix(water,moss,.4),nearBank*.47);
 col*=.52+.48*shadow;
 col+=light*nearBank*(.07+smoothstep(.05,.24,a)*.33);
 col=mix(col,fog,farLake*.17);
 vec3 specDir=normalize(vec3(.30-.13*(1.-smoothstep(.45,1.04,aspect)),.57+night*.018,-1.));
 float sunPath=gauss(length(normalize(v.xz)+normalize(specDir.xz)+off.x*3.)*10.)*(1.-smoothstep(.34,.75,v.y));
 float gleam=smoothstep(.16,.33,a);
 col+=(light*.67+gold*(.42+.37*night))*(gleam+.084)*sunPath*(1.+gild+flare);
 float through=gauss(length(normalize(v.xz)+normalize(vec2(.066,-1.))+off.x*3.)*16.);
 col+=(light*.55+gold*.61)*(gleam+.05)*through*(.54+flare);
 col+=gold*(.28*smoothstep(.28,.36,a)+.13*max(circle,0.))*swell;
 float trail=length(rot(-.22)*(p-vec2(0.,-8.))*vec2(.33,.83));
 col+=light*gauss((trail-1.08-.08*sin(time*2.)+a*.28)*35.)*.4;
 col=mix(col,fog,smoothstep(420.,1850.,depth)*.96);
 gl_FragColor=vec4(col,1.);
}

