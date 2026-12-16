import * as T from 'three'
import type { Uniforms } from './shared'
import common from './glsl/common.glsl?raw'
import {seeded} from './land/paint'

const vert=`varying vec2 vUv; varying vec4 clip; varying vec3 wp;
 void main(){vUv=uv;wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=clip=projectionMatrix*viewMatrix*vec4(wp,1.);}`
const frag=common+`varying vec2 vUv; varying vec4 clip; varying vec3 wp;
 void main(){
 vec2 q=clip.xy/clip.w*.5+.5;
 float hole=texture2D(field,q).x;
 vec2 f=wp.xy*vec2(.0085,.068)+vec2(flow*.047,0.)+wp.z*.14;
 float d=fb(f+fb(f*.44))+fb(f*2.)*.25;
 float a=smoothstep(18.,155.,abs(cameraPosition.z-wp.z))*smoothstep(.35,.91,d)*gauss((vUv.y-.43+(d-.5)*.24)*4.8);
 vec3 c=mix(fog,light,.34+.18*sin(f.x));
 gl_FragColor=vec4(c,a*(1.-hole*.88)*.39*mist*smoothstep(0.,8.,wp.y));
 }`

export function atmosphere(scene:T.Scene,u:Uniforms){
 const mist=new T.ShaderMaterial({uniforms:u,vertexShader:vert,fragmentShader:frag,depthWrite:false,transparent:true})
 for(const [z,y,h] of [[-960,72,195],[-610,44,110],[-340,22,62],[-145,9,28]]){
  const bank=new T.Mesh(new T.PlaneGeometry(2400,h),mist)
  bank.position.set(0,y,z);bank.renderOrder=z
  scene.add(bank)
 }
 const ray=new T.Mesh(new T.PlaneGeometry(260,155),new T.ShaderMaterial({
  uniforms:u,vertexShader:vert,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  fragmentShader:common+`varying vec3 wp;
  void main(){
   vec2 d=(wp.xy-vec2(23.5,60.))*.21;
   float r=length(d);
   float a=gauss(r*.29)*.42+gauss(r*.7)*.9;
   float x=(d.x-d.y*.51)/(3.5+max(-d.y,0.)*.67);
   float streak=.43+n(vec2(x*25.,flow*.1))*.38+.24*n(vec2(x*81.,time*.1));
   a+=gauss(x*1.6)*streak*(1.-smoothstep(-3.,1.,d.y))*smoothstep(0.,16.,wp.y)*.38;
   gl_FragColor=vec4(mix(gold,light,.44),smoothstep(8.,145.,cameraPosition.z+288.)*a*(.26+energy*.62+flare*2.+gild*.6)*scattering);
  }`
 }))
 ray.position.set(23.5,62,-288);scene.add(ray)
 // A family of thin, tapering silk strokes winding through the far valley.
 const pos:number[]=[],uv:number[]=[],indices:number[]=[]
 for(let j=0;j<9;j++){
  const sign=j<5?-1:1
  const curve=new T.CatmullRomCurve3((sign>0?[[1.55,.58],[.87,.44],[.63,.49],[.43,.37],[.38,.35],[.45,.31],[.66,.37],[.44,.28],[.21,.21],[.058,.121]]:[[1.45,.31],[.93,.32],[.58,.26],[.44,.33],[.49,.47],[.65,.5],[.6,.43],[.41,.38],[.21,.39],[.01,.18]]).map(([x,y],i)=>new T.Vector3(x*sign*430,y*390+j*2.1+(j%4)*Math.sin(i*1.27)*5.4,-460+Math.sin(i)*24)))
  const pts=curve.getPoints(280)
  pts.forEach((p,i)=>{
   const dir=curve.getTangent(i/280)
   const w=(j%4===0?4.2:.26+.34*(j%3))*Math.sin(i/280*Math.PI)
   const k=pos.length/3
   for(const s of [-1,1]){
    pos.push(p.x-s*dir.y*w,p.y+s*dir.x*w,p.z);uv.push(i/280,s)
   }
   if(i)indices.push(k-2,k-1,k,k,k-1,k+1)
  })
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices)
 const silks=new T.Mesh(g,new T.ShaderMaterial({
  uniforms:u,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  vertexShader:common+`varying vec2 vUv;
  void main(){
   vUv=uv; vec3 p=position;
   float t=flow*.24;
   p.y+=2.75*sin(uv.x*14.+t)+.82*cos(uv.x*35.-t);
   p.x+=3.9*sin(uv.x*11.-t*.56);
   vec4 clip=projectionMatrix*modelViewMatrix*vec4(p,1.);
   clip.xy+=drift(.5+clip.xy/clip.w*.5)*clip.w; gl_Position=clip;
  }`,
  fragmentShader:common+`varying vec2 vUv;
  void main(){
   float f=fb(vUv*vec2(27.,1.2)-flow*.32);
   float a=(.24+.52*f)*smoothstep(0.,.24,vUv.x)*(1.-smoothstep(.6,1.,vUv.x));
   vec3 c=mix(gold,light,.5+.46*sin(vUv.x*36.-flow*.5));
   gl_FragColor=vec4(c*1.3,a*(.26+abyss*.53+gild*.46+energy*.33)*(.24+.76*abs(vUv.y))*(.19+.81*f));
  }`
 }))
 scene.add(silks)
 const rng=seeded(83)
 const dots=new T.BufferGeometry()
 dots.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:6000},rng),3))
 const motes=new T.Points(dots,new T.ShaderMaterial({
  uniforms:u,transparent:true,depthWrite:false,
  vertexShader:common+`varying float a,b;
  void main(){
   vec3 p=position;
   float t=flow*.05;
   float z=9.+p.z*127.;
   vec3 world=vec3((p.x-.5)*z*aspect*1.25+sin(t*2.+p.y*44.)*2.,fract(p.y+t*.08)*z*.82,20.-z);
   vec3 span=vec3(260.,120.,260.);
   vec3 raw=vec3(p.x*span.x+sin(t*2.+p.y*44.)*3.5,(p.y+t*.06)*span.y,p.z*span.z);
   vec3 wrapped=cameraPosition+(fract((raw-cameraPosition)/span+.5)-.5)*span;
   wrapped.y=max(.4,wrapped.y);
   world=mix(world,wrapped,explore);
   if(p.x<.10){
    float r=9.+p.z*11.5;
    world=vec3(24.+r*cos(t*3.+p.y*63.),62.+r*sin(t*3.+p.y*63.),-376.+p.x*720.);
   }
   vec4 c=projectionMatrix*modelViewMatrix*vec4(world,1.);
   vec2 q=c.xy/max(.01,c.w)*.5+.5;
   float f=texture2D(field,q).x;
   c.xy+=c.w*(drift(q)+.45*f*(tip-q));
   float age=sin(time*(.5+p.z)+p.y*200.);
   b=fract(p.z*571.);
   a=(.32+.31*age+f*.29)*(.77+.53*gild+night*.5+energy*.3);
   gl_PointSize=clamp((.7+pow(b,6.)*4.+f*3.+flare)*size/850.,1.,9.);
   gl_Position=c;
  }`,
  fragmentShader:common+`varying float a,b;
  void main(){
   vec2 d=rot(b*31.+time*.45)*(gl_PointCoord-.5);
   float shape=1.-smoothstep(.18,.51,length(d*vec2(1.58,.9)));
   gl_FragColor=vec4(mix(gold,light,night)*(1.2+b),shape*a);
  }`
 }))
 motes.frustumCulled=false;motes.renderOrder=120;scene.add(motes)
 return ()=>dots.setDrawRange(0,[540,940,1460,2000][u.quality.value])
}

// Wing sections flex independently out to the primary feathers.
export function cranes(scene:T.Scene,u:Uniforms){
 const flock=new T.Group()
 const birds=[[-82,118,4.9],[-63,110,3.2],[-96,106,3.0],[86,94,1.7],[98,102,1.45],[106,98,1.1]].map(([x,y,s],i)=>{
  const bird=new T.Group()
  const dark=new T.MeshBasicMaterial({color:0x263331,side:T.DoubleSide})
  const silk=new T.MeshBasicMaterial({color:0xfff6d8,side:T.DoubleSide})
  function limb(x:number,y:number,l:number,h:number,angle:number,mat:T.Material){
   const m=new T.Mesh(new T.SphereGeometry(1,10,6),mat)
   m.scale.set(l,h,h);m.position.set(x,y,0);m.rotation.z=angle;bird.add(m)
  }
  limb(0,0,.61,.182,.08,silk);limb(.61,.096,.49,.089,.12,dark)
  limb(1.03,.16,.125,.085,0,dark);limb(1.25,.13,.217,.021,-.18,dark)
  limb(-.87,-.11,.67,.021,.12,dark);limb(-.86,-.18,.61,.018,.17,dark)
  limb(-.47,.019,.28,.127,-.14,dark)
  const wings=[-1,1].map(side=>{
   const wing=new T.Group()
   const panel=(pts:number[][],mat:T.Material)=>{
    const geom=new T.ShapeGeometry(new T.Shape(pts.map(([a,b])=>new T.Vector2(a,b))))
    wing.add(new T.Mesh(geom,mat))
   }
   panel([[.3,0],[.21,.74],[-.12,1.28],[-.9,1.52],[-.55,.66],[-.3,0]],silk)
   panel([[-.11,1.27],[-1.18,1.97],[-.88,1.62],[-1.3,1.77],[-.97,1.46],[-1.23,1.51],[-.83,1.15],[-1.19,1.19],[-.56,.62]],dark)
   bird.add(wing);return wing
  })
  bird.position.set(x,y,-255-i*5.5)
  bird.rotation.y=.31;bird.rotation.z=.12*Math.cos(i*3.)
  bird.scale.setScalar(s);flock.add(bird)
  return {bird,wings,x,y,s,silk,dark}
 })
 scene.add(flock)
 return ()=>{
  birds.forEach(({bird,wings,x,y,s,silk,dark},i)=>{
   const t=u.flow.value
   const beat=Math.sin(2.35*t+i*2.)
   bird.position.x=x*Math.min(1.3,u.aspect.value/1.55)+Math.sin(t*.098)*Math.min(22,15*u.aspect.value)
   bird.scale.setScalar(s*Math.min(1,.55+u.aspect.value*.44))
   // Keep the returning camera below the west flock as it rounds the arch.
   bird.position.z=-255-i*5.5-(x<0?48:0)+14*Math.sin(t*.093+i*.14)
   bird.position.y=y+2.8*Math.sin(t*.21+i)+.42*beat
   wings.forEach((w,k)=>w.rotation.x=(k?1:-1)*(1.49+.93*beat+(k?.46:-.46)))
   silk.color.copy(u.light.value).multiplyScalar(.4+.51*u.night.value+.4*u.abyss.value)
   dark.color.copy(u.ink.value).lerp(u.stone.value,.17)
  })
 }
}
