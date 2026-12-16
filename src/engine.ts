import * as T from 'three'
import {Flight} from './flight'
import {RAFT_POS,RAFT_YAW} from './raft'
import {World} from './world'
import {Brush} from './brush'
import {Sound} from './audio'
import {paint,config} from './realms'
import {LocalArchive,download,type RecordInk} from './storage'

const smooth=(x:number,a:number,b:number)=>T.MathUtils.smoothstep(x,a,b)
type Mode='write'|'save'|'replay'
export class Engine extends World {
 flight:Flight
 private locked=new T.PerspectiveCamera()
 private lockedActor=[RAFT_POS.x,RAFT_POS.y,RAFT_POS.z,RAFT_YAW]
 private penDown=false
 brush:Brush
 sound=new Sound()
 archive=new LocalArchive()
 reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 flashes=true
 mode:Mode='write'
 saving=false
 elapsed=0
 seconds=0
 private linger=0
 paused=false
 fps=0
 realm=0
 lockedRealm:number|null=null
 lost=false
 view=0
 quality=-1
 private last=0
 private avg=0
 private samples=0
 private activeField=0
 private touched=false
 private stop=new AbortController()
 private raf=0
 private seal:T.Sprite
 private sparks:T.Points
 private index=0
 private tipAngle=0
 private turn=0
 private clock=0
 private skipDraft=false
 private replayTime=1
 private particleData=new Float32Array(256*4).fill(-20)
 constructor(canvas:HTMLCanvasElement,private notify:()=>void,private message:(s:string)=>void){
  super(canvas)
  const u=this.u
  this.brush=new Brush(this.scene,this.camera,canvas,this.change,this.tip,this.renderer)
  this.flight=new Flight(this.camera,this.actor,this.scene,canvas,active=>{
   this.brush.enabled=!active
   if(!active){
    this.locked.copy(this.camera)
    this.lockedActor=[this.actor.pos.x,this.actor.pos.y,this.actor.pos.z,this.actor.yaw]
    this.brush.resize()
   }
   canvas.classList.toggle('roam',active)
  },this.notify,()=>this.mode==='write'&&!this.saving&&!this.brush.drawing,()=>!this.brush.empty)
  this.u.explore.value=1;this.brush.enabled=false;canvas.classList.add('roam')
  if(this.reduced)this.flight.reset()
  this.seal=new T.Sprite(new T.SpriteMaterial({map:new T.TextureLoader().load('/an.svg'),depthTest:false,depthWrite:false}))
  this.seal.renderOrder=112;this.seal.visible=false;this.seal.scale.set(.49,.66,1)
  this.scene.add(this.seal)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(768),3))
  g.setAttribute('start',new T.BufferAttribute(this.particleData,4).setUsage(T.DynamicDrawUsage))
  this.sparks=new T.Points(g,new T.ShaderMaterial({
   uniforms:u,transparent:true,depthWrite:false,depthTest:false,
   vertexShader:`attribute vec4 start;uniform float time,size,aspect; varying float life;
   void main(){
    float age=max(0.,time-start.z);
    life=1.-smoothstep(.01,1.46,age);
    float id=float(gl_VertexID);
    float k=age*(.2+.8*fract(id*.318));
    vec2 d=vec2(cos(start.w),sin(start.w));
    vec2 q=start.xy+k*(.048*d+vec2(.02*sin(id+age*4.)-.036,k*.073));
    gl_Position=vec4(q*2.-1.,0.,1.);
    gl_PointSize=life*(1.4+fract(id*.77)*4.)*size/900.;
   }`,fragmentShader:`uniform vec3 gold; varying float life;
   void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(gold*1.7,life*(1.-smoothstep(.05,.49,r)));}`
  }))
  this.sparks.frustumCulled=false;this.sparks.renderOrder=128;this.scene.add(this.sparks)
  const opts={signal:this.stop.signal}
  window.addEventListener('resize',()=>{this.resize();if(!this.flight.roaming)this.brush.resize()},opts)
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.lost=true;this.notify()},opts)
  canvas.addEventListener('webglcontextrestored',()=>{this.lost=false;this.relief.reset();this.frames=0;this.notify()},opts)
  document.addEventListener('visibilitychange',()=>{this.last=0},opts)
  if(import.meta.env.PROD)fetch('/api/realms').then(r=>r.json()).then(data=>{
   if(Number.isFinite(data.cycle)&&data.cycle>=10){
     this.seconds*=data.cycle/config.cycle
     config.cycle=data.cycle
    }
  }).catch(()=>{})
  this.archive.read('draft').then(d=>{
   if(d&&!this.touched&&this.brush.empty){
    this.skipDraft=true
    try{
     if(d.art.strokes.length)this.flight.restore(d.art.pose,d.art.actor)
     this.brush.load(d.art)
    }finally{this.skipDraft=false}
   }
  }).catch(()=>this.message('Không thể khôi phục bản nháp.'))
  if(new URLSearchParams(location.search).get('canh')==='tinh-ha')this.visitRealm(1)
  else try{
   const savedRealm=localStorage.getItem('thuong-khung-realm')
   if(savedRealm!==null){
    const r=Number(savedRealm)
    if(Number.isInteger(r)&&r>=0&&r<5)this.setLockedRealm(r)
   }
  }catch{}
  paint(u,this.seconds)
  this.renderer.compile(this.scene,this.camera)
  this.raf=requestAnimationFrame(this.frame)
 }
 visitRealm(index:number){
  this.seconds=config.stops[index]*config.cycle/120
  this.linger=12
 }
 override reflectionPass(run:()=>void){this.brush.withReflection(run)}
 private tip=(x:number,y:number,p:number,v:number,a:number,down:boolean)=>{
  const u=this.u
  this.sound.tip(x,p,v,down)
  if(this.penDown!==down){this.penDown=down;this.notify()}
  if(!down)return
  this.touched=true
  const dist=u.tip.value.distanceTo(new T.Vector2(x,1-y))
  this.turn=Math.abs(Math.sin((a-this.tipAngle)*.5))
  this.tipAngle=a
  u.tip.value.set(x,1-y)
  u.energy.value=Math.min(1,u.energy.value+.025*p+.06*this.turn+Math.min(.1,dist*.5))
  this.activeField=3
  const ctx=this.ctx
  const w=256*x,h=144*y,r=6+p*7+Math.min(6,v*.003)
  const grad=ctx.createRadialGradient(w,h,0,w,h,r)
  grad.addColorStop(0,'#ffffffaa');grad.addColorStop(1,'#ffffff00')
  ctx.fillStyle=grad;ctx.fillRect(w-r,h-r,r*2,r*2)
  for(let j=0;j<4;j++){
   this.particleData.set([x,1-y,u.time.value,-a+Math.random()-.5],4*(this.index++%256))
  }
  this.sparks.geometry.attributes.start.needsUpdate=true
 }
 composition=()=>({...this.brush.dump(),pose:[...this.locked.position.toArray(),...this.locked.quaternion.toArray()],actor:[...this.lockedActor]})
 record=(id:string):RecordInk=>({id,created:Date.now(),realm:this.realm,art:this.composition(),preview:id==='draft'?'':this.brush.png(360)})
 change=()=>{
  this.notify()
  if(!this.skipDraft)this.archive.write(this.record('draft')).catch(()=>this.message('Không thể lưu bản nháp trên thiết bị này.'))
 }
 async inscribe(){
  if(this.brush.empty || this.mode!=='write'||this.saving)return
  this.saving=true;this.brush.enabled=false
  try {
   await this.archive.write(this.record(crypto.randomUUID()))
   this.mode='save';this.elapsed=0
   this.sound.chime();this.notify()
   if(this.reduced)this.skip()
  }catch{
   this.message('Không thể lưu. Hãy xuất bút tích để giữ bản viết.')
   this.brush.enabled=true
  }finally{this.saving=false;this.notify()}
 }
 replay(){
  if(this.brush.empty)return
  this.mode='replay';this.elapsed=0
  this.replayTime=T.MathUtils.clamp(this.brush.duration*.001,1,20)
  this.brush.enabled=false;this.notify()
 }
 skip=()=>{
  const saved=this.mode==='save'
  this.camera.position.copy(this.locked.position);this.camera.quaternion.copy(this.locked.quaternion);this.camera.updateMatrixWorld()
  this.mode='write';this.elapsed=0;this.brush.enabled=true
  this.seal.visible=false
  if(saved){this.brush.clear();this.message('Đã lưu vào Thiên thư.')}
  this.brush.update(this.u.phase.value,1,-1,1);this.notify()
 }
 setLockedRealm(index:number|null){
  this.lockedRealm=index===null?null:((index%5)+5)%5
  if(this.lockedRealm!==null){
   this.linger=0
   this.seconds=config.stops[this.lockedRealm]*config.cycle/120
   this.realm=this.lockedRealm
   paint(this.u,this.seconds)
  }
  try{
   if(this.lockedRealm===null)localStorage.removeItem('thuong-khung-realm')
   else localStorage.setItem('thuong-khung-realm',String(this.lockedRealm))
  }catch{}
  this.notify()
 }
 selectRealm(index:number){
  const next=((index%5)+5)%5
  this.linger=0
  this.seconds=config.stops[next]*config.cycle/120
  if(this.lockedRealm!==null)this.setLockedRealm(next)
  else{
   this.realm=next
   paint(this.u,this.seconds)
   this.notify()
  }
 }
 toggleRealmLock(){
  this.setLockedRealm(this.lockedRealm===null?this.realm:null)
 }
 picture(){
  const old=this.renderer.domElement.height/innerHeight
  const quality=this.u.quality.value
  try{
   this.u.quality.value=3
   this.resolution(Math.min(3840,this.renderer.capabilities.maxTextureSize)/Math.max(innerWidth,innerHeight))
   this.draw()
   download(this.renderer.domElement.toDataURL('image/png'),'phong-canh.png')
  }finally{this.u.quality.value=quality;this.resolution(old)}
 }
 private adjust(dt:number){
  if(dt<=0||this.frames<4||document.hidden||this.mode!=='write')return
  this.avg+=dt
  if(++this.samples<24 && this.avg<1.6)return
  this.fps=Math.round(this.samples/this.avg)
  this.samples=this.avg=0
  const q=this.u.quality.value
  const next=this.quality>=0?this.quality:Math.min(3,Math.max(0,q+(this.fps<26?-1:this.fps>=56?1:0)))
  if(next!==q){this.u.quality.value=next;this.resolution(this.renderer.domElement.height/innerHeight)}
 }
 private frame=(now:number)=>{
  this.raf=requestAnimationFrame(this.frame)
  if(this.lost||document.hidden)return
  const real=this.last?(now-this.last)/1000:0
  this.adjust(real);this.last=now
  const dt=Math.min(real,.55)
  const u=this.u,b=this.brush
  if(this.mode!=='write')this.elapsed+=dt
  if(this.mode==='save'&&this.elapsed>=8.5||this.mode==='replay'&&this.elapsed>=this.replayTime)this.skip()
  const ceremony=this.mode==='save', t=this.elapsed
  const still=ceremony?smooth(t,0,1)*(1-smooth(t,2.2,5.7)):0
  const flare=ceremony?smooth(t,.8,2.9)*(1-smooth(t,6.4,8.3)):0
  const pull=ceremony?smooth(t,3.5,6.8)*(1-smooth(t,7.3,8.5)):0
  const squeeze=ceremony?smooth(t,6.8,7.85):0
  if(!this.paused){
   if(this.lockedRealm===null){
    if(this.linger>0)this.linger-=dt
    else this.seconds+=dt
   }
   const wind=dt*(this.reduced?.15:1)*(1-.94*still)
   u.time.value+=wind;u.flow.value+=wind*u.wind.value
  }
  paint(u,this.lockedRealm!==null?config.stops[this.lockedRealm]*config.cycle/120:this.seconds)
  u.flare.value=flare*(this.flashes?1:.1)
  u.pulse.value=smooth(t,1,4.8)
  u.energy.value*=Math.exp(-dt*.76)
  const realm=Math.round(u.phase.value)%5
  if(realm!==this.realm){this.realm=realm;this.notify()}
  this.sound.update(u.phase.value)
  if(this.activeField>0){
   if(!b.drawing)this.activeField-=dt
   this.ctx.fillStyle='rgba(0,0,0,'+(this.activeField<=0?1:1-Math.exp(-dt*2.8))+')'
   this.ctx.fillRect(0,0,256,144);u.field.value.needsUpdate=true
  }
  this.flight.update(dt,this.paused)
  const wandering=this.flight.roaming
  u.explore.value=T.MathUtils.damp(u.explore.value,wandering||this.actor.pos.distanceTo(RAFT_POS)>.35||this.camera.position.distanceTo(new T.Vector3(0,5,20))>1||Math.abs(this.camera.rotation.y)>.03||Math.abs(this.camera.rotation.x-.214)>.05?1:0,6,dt)
  this.clock+=dt
  if(!wandering&&!b.drawing&&b.empty&&!this.reduced&&!this.paused)this.camera.position.x=this.locked.position.x+.055*Math.sin(this.clock*.18)
  if(ceremony){
   this.camera.position.copy(this.locked.position).addScaledVector(this.locked.getWorldDirection(new T.Vector3()),-5.4*pull)
   this.seal.visible=t>=5.3&&t<7.8
   if(this.seal.visible){
    const box=b.bounds
    const k=1-squeeze
    this.seal.position.set(Math.min(.465,box.right-.46)*u.aspect.value*14*k,(.52-box.bottom)*14*k,0).applyQuaternion(b.group.quaternion).add(b.group.position)
    this.seal.material.opacity=smooth(t,5.3,5.7)*k
   }
  }
  if(this.view)this.camera.position.x=this.view
  b.update(u.phase.value,this.mode==='replay'?t/this.replayTime:1,ceremony&&t>1.85&&t<5.35?(t-1.85)/3.5:-1,1-squeeze)
  b.depthAware=wandering
  this.draw()
 }
 dispose(){
  cancelAnimationFrame(this.raf);this.stop.abort()
  this.flight.dispose();this.sound.dispose();this.brush.dispose()
  const resources=new Set<T.Material|T.BufferGeometry|T.Texture>()
  for(const tree of [this.scene,this.finish])tree.traverse(node=>{
   if(node instanceof T.Mesh||node instanceof T.Sprite||node instanceof T.Points){
    resources.add(node.geometry)
    for(const m of [node.material].flat()){
     resources.add(m)
     if(m.map)resources.add(m.map)
     if(m.uniforms)for(const x of Object.values(m.uniforms) as T.IUniform[])if(x.value instanceof T.Texture)resources.add(x.value)
    }
   }
  })
  resources.forEach(r=>r.dispose())
  this.relief.dispose();this.main.dispose();this.reflect.dispose();this.renderer.dispose()
 }
}

