import * as T from 'three'
import { RAFT_POS, RAFT_YAW, type Actor } from './raft'

const V=T.Vector3
const home=new V(0,5,20)
const clamp=T.MathUtils.clamp
const HOME_PITCH=.11859
const HOME_DIST=28.198
const WALK_DIST=11.5
const DOWN=new V(0,-1,0)
const route=[
 // time, position, sightline target
 [0,0,5,20, 0,83.0,-340],
 [4,-18,16,-55, 18,60,-330],
 [9,-38,54,-155, 24,62,-340],
 [14,12,65,-245, 24,62,-340],
 [17,24,62,-294, 24,62,-385],
 [22,24,62,-392, 24,62,-465],
 [25,26,60,-448, 0,68,-515],
 [29,28,66,-505, 24,62,-340],
 [31,4,135,-495, 24,92,-340],
 [34,-125,248,-435, 32,112,-340],
 [37,-218,278,-335, 36,105,-340],
 [41,-148,168,-195, 24,78,-340],
 [45,-24,42,-65, 16,56,-340],
 [49,0,5,20, 0,83.0,-340]
]
export function excursion(t:number){
 const index=Math.min(route.length-2,Math.max(0,route.filter(v=>v[0]<=t).length-1))
 const a=route[index],b=route[index+1]
 const u=clamp((t-a[0])/(b[0]-a[0]),0,1)
 function curve(j:number){
  const p=(i:number)=>new V().fromArray(route[clamp(i,0,route.length-1)],j)
  const line=new T.CatmullRomCurve3([p(index-1),p(index),p(index+1),p(index+2)],false,'catmullrom',.39)
  return line.getPoint((1+u)/3)
 }
 const pos=curve(1),target=curve(4)
 if(t>=17&&t<=22){pos.set(24,62,pos.z);target.set(24,62,target.z)}
 return {pos,target}
}
type FlightState='arrival'|'free'|'tour'|'still'
type AnchorState={
 camPos:T.Vector3, camQuat:T.Quaternion,
 actorPos:T.Vector3, actorYaw:number,
 yaw:number, orbitPitch:number, dist:number, targetDist:number, onRaftView:boolean
}
export class Flight{
 state:FlightState='arrival'
 progress=0
 private keys=new Set<string>()
 private contacts=new Map<number,T.Vector2>()
 ray=new T.Raycaster()
 private aim=new V()
 private pivot=new V()
 private from=new V()
 private destination=new V()
 private delta=new V()
 solid:T.Mesh[]=[]
 private controls=new AbortController()

 private anchor?:AnchorState
 private yaw=0
 private orbitPitch=HOME_PITCH
 private dist=HOME_DIST
 private targetDist=HOME_DIST
 private velocity=new V()
 private onRaftView=true
 private shiftHeld=false
 private mouseWalk=false
 private touchWalk=false
 private lastTap=0
 get roaming(){return this.state!=='still'}
 get touring(){return this.state==='tour'}
 constructor(private camera:T.PerspectiveCamera, private actor:Actor, scene:T.Scene, canvas:HTMLCanvasElement,
  private toggle:(active:boolean)=>void, private notify:()=>void,private available:()=>boolean, private hasInk:()=>boolean){
  scene.traverse(o=>{if(o instanceof T.Mesh && o.userData.solid)this.solid.push(o)})
  const opt={signal:this.controls.signal}
  this.camera.rotation.order='YXZ'
  canvas.addEventListener('contextmenu',ev=>ev.preventDefault(),opt)
  canvas.addEventListener('pointerdown',e=>{
   if(!this.available()||(!this.roaming&&e.button===0))return
   this.free()
   canvas.setPointerCapture(e.pointerId)
   this.contacts.set(e.pointerId,new T.Vector2(e.clientX,e.clientY))
   if(e.buttons===3)this.mouseWalk=true
   if(e.pointerType==='touch'&&this.contacts.size===1){
    const now=performance.now()
    if(now-this.lastTap<280)this.touchWalk=true
    this.lastTap=now
   }else this.touchWalk=false
  },opt)
  canvas.addEventListener('pointermove',e=>{
   const prev=this.contacts.get(e.pointerId)
   if(!prev||!this.roaming)return
   this.mouseWalk=e.buttons===3
   const x=e.clientX-prev.x,y=e.clientY-prev.y
   const other=[...this.contacts.values()].find(p=>p!==prev)
   if(other){
    this.touchWalk=false
    const d=other.distanceTo(prev)
    prev.set(e.clientX,e.clientY)
    this.dolly((other.distanceTo(prev)-d)*.128)
   }else{
    prev.set(e.clientX,e.clientY)
    this.turn(x,y,e.buttons===2||e.shiftKey)
   }
  },opt)
  for(const key of ['pointerup','pointercancel','lostpointercapture'] as const){
   canvas.addEventListener(key,e=>{
    this.contacts.delete(e.pointerId)
    if(!this.contacts.size){this.mouseWalk=false;this.touchWalk=false}
   },opt)
  }
  canvas.addEventListener('wheel',ev=>{
   if(!this.available())return
   ev.preventDefault();this.free()
   this.dolly(-clamp(ev.deltaY*(ev.deltaMode?30:1)*.064,-14,14))
  },{...opt,passive:false})
  window.addEventListener('keydown',ev=>{
   this.shiftHeld=ev.shiftKey
   if(!this.available()||ev.ctrlKey||ev.metaKey||ev.altKey||ev.repeat||document.querySelector('dialog[open]')||ev.target instanceof HTMLInputElement)return
   if(ev.code==='KeyB'){this.roaming?this.lock(this.hasInk()):this.free();return}
   if(ev.code==='Home'){this.reset();return}
   if(ev.code==='Escape'&&this.touring){this.free();return}
   if(!['KeyW','KeyA','KeyS','KeyD','KeyE','KeyQ','Space','ArrowUp','ArrowDown','ArrowRight','ArrowLeft'].includes(ev.code))return
   ev.preventDefault()
   if(document.activeElement instanceof HTMLElement)document.activeElement.blur()
   this.free()
   this.keys.add(ev.code)
  },opt)
  window.addEventListener('keyup',ev=>{
   this.shiftHeld=ev.shiftKey
   if(ev.code==='Space'&&this.keys.has('Space'))ev.preventDefault()
   this.keys.delete(ev.code)
  },opt)
  window.addEventListener('blur',()=>{this.keys.clear();this.contacts.clear();this.shiftHeld=this.mouseWalk=this.touchWalk=false},opt)
 }
 private setView(pos:T.Vector3,look:T.Vector3){
  this.camera.position.copy(pos)
  this.camera.lookAt(look);this.camera.updateMatrixWorld()
 }
 private syncOrbitFromCamera(){
  this.pivot.set(this.actor.pos.x,this.actor.pos.y+1.55,this.actor.pos.z)
  const off=this.delta.subVectors(this.camera.position,this.pivot)
  const raw=off.length()
  if(raw>.05){
   this.dist=this.targetDist=clamp(raw,3.2,76)
   this.yaw=Math.atan2(off.x,off.z)
   this.orbitPitch=clamp(Math.asin(clamp(off.y/raw,-1,1)),-.52,1.32)
  }
  this.onRaftView=this.actor.pos.distanceTo(RAFT_POS)<.25&&this.dist>22
 }
 private placeCamera(){
  const c=this.camera
  this.pivot.set(this.actor.pos.x,this.actor.pos.y+1.55,this.actor.pos.z)
  const cp=Math.cos(this.orbitPitch),sp=Math.sin(this.orbitPitch)
  this.destination.set(
   this.pivot.x+Math.sin(this.yaw)*cp*this.dist,
   clamp(this.pivot.y+sp*this.dist,1.15,448),
   this.pivot.z+Math.cos(this.yaw)*cp*this.dist
  )
  const r=Math.hypot(this.destination.x,this.destination.z+340)
  if(r>820){
   this.destination.x*=820/r
   this.destination.z=(this.destination.z+340)*820/r-340
  }
  const step=this.delta.subVectors(this.destination,this.pivot)
  const len=step.length()
  if(len>.0001){
   this.ray.set(this.pivot,step.divideScalar(len))
   this.ray.far=len+.55
   const hit=this.ray.intersectObjects(this.solid,false)[0]
   if(hit)c.position.copy(this.pivot).addScaledVector(step,Math.max(1.2,hit.distance-.55))
   else c.position.copy(this.destination)
   c.position.y=clamp(c.position.y,1.15,448)
  }
  const u=Math.min(36,Math.max(0,this.dist-3.2))
  const lift=(.122*u+.00864*u*u)*Math.max(0,cp)
  this.aim.set(this.pivot.x,this.pivot.y+lift,this.pivot.z)
  c.lookAt(this.aim)
  c.updateMatrixWorld()
 }
 private canStepTo(from:T.Vector3,to:T.Vector3){
  const step=this.delta.subVectors(to,from)
  const len=step.length()
  if(len<.00001)return {ok:true,dist:0}
  const dir=step.divideScalar(len)
  let nearest=Infinity
  for(const h of [.38,1.25,2.05]){
   this.from.set(from.x,from.y+h,from.z)
   this.ray.set(this.from,dir)
   this.ray.far=len+.62
   const hit=this.ray.intersectObjects(this.solid,false)[0]
   if(hit&&hit.distance<nearest)nearest=hit.distance
  }
  return {ok:nearest===Infinity,dist:nearest,lowClear:(()=>{
   if(nearest===Infinity)return true
   this.from.set(from.x,from.y+1.1,from.z)
   this.ray.set(this.from,dir)
   this.ray.far=len+.62
   return !this.ray.intersectObjects(this.solid,false).length
  })()}
 }
 private clampActor(p:T.Vector3){
  p.y=clamp(p.y,.114,420)
  const dist=Math.hypot(p.x,p.z+340)
  if(dist>780){
   p.x*=780/dist
   p.z=(p.z+340)*780/dist-340
  }
  return p
 }
 private settleFooting(p:T.Vector3){
  this.from.set(p.x,p.y+1.8,p.z)
  this.ray.set(this.from,DOWN)
  this.ray.far=1.84
  const ground=this.ray.intersectObjects(this.solid,false)[0]
  if(ground)p.y=Math.max(p.y,this.from.y-ground.distance+.05)
 }
 private moveActor(pos:T.Vector3){
  const cur=this.actor.pos
  const dest=this.clampActor(this.destination.copy(pos))
  const check=this.canStepTo(cur,dest)
  if(check.ok){cur.copy(dest);this.settleFooting(cur);return}
  // Smoothly step up meadow banks, stone sky-bridges and stepped mountain ledges
  if(check.lowClear){
   const up=this.clampActor(new V(dest.x,cur.y+.95,dest.z))
   if(this.canStepTo(cur,up).ok){cur.copy(up);this.settleFooting(cur);return}
  }
  // Advance up to safe clearance, then try horizontal/vertical sliding along cliffs
  const full=new V().subVectors(dest,cur)
  const safe=Math.max(0,check.dist-.62)
  if(safe>.001)cur.addScaledVector(full.clone().normalize(),safe)
  const remX=this.clampActor(new V(dest.x,cur.y,cur.z))
  if(Math.abs(dest.x-cur.x)>.001&&this.canStepTo(cur,remX).ok)cur.copy(remX)
  const remZ=this.clampActor(new V(cur.x,cur.y,dest.z))
  if(Math.abs(dest.z-cur.z)>.001&&this.canStepTo(cur,remZ).ok)cur.copy(remZ)
  const remY=this.clampActor(new V(cur.x,dest.y,cur.z))
  if(Math.abs(dest.y-cur.y)>.001&&this.canStepTo(cur,remY).ok)cur.copy(remY)
  this.settleFooting(cur)
 }
 private turn(dx:number,dy:number,local=false){
  const scale=3.8/Math.max(510,innerHeight)
  this.yaw+=dx*scale*(local?-1:1)
  this.orbitPitch=clamp(this.orbitPitch-dy*scale*(local?-1:1),-.52,1.32)
  this.placeCamera()
 }
 private dolly(d:number){
  this.onRaftView=false
  this.targetDist=this.dist=clamp(this.dist-d*(1+this.dist*.035),3.2,76)
  this.placeCamera()
 }
 private snapshot():AnchorState{
  return {
   camPos:this.camera.position.clone(),camQuat:this.camera.quaternion.clone(),
   actorPos:this.actor.pos.clone(),actorYaw:this.actor.yaw,
   yaw:this.yaw,orbitPitch:this.orbitPitch,dist:this.dist,targetDist:this.targetDist,onRaftView:this.onRaftView
  }
 }
 free(){
  if(this.state==='free')return
  const wasStill=!this.roaming
  const wasMotion=this.state==='tour'||this.state==='arrival'
  if(wasStill){
   this.anchor=this.snapshot()
   this.toggle(true)
  }
  this.state='free'
  if(wasMotion)this.syncOrbitFromCamera()
  this.notify()
 }
 lock(restore=false){
  this.state='still'
  this.contacts.clear();this.keys.clear();this.mouseWalk=this.touchWalk=false;this.velocity.set(0,0,0)
  if(restore&&this.anchor){
   this.camera.position.copy(this.anchor.camPos)
   this.camera.quaternion.copy(this.anchor.camQuat)
   this.actor.pos.copy(this.anchor.actorPos)
   this.actor.yaw=this.anchor.actorYaw
   this.yaw=this.anchor.yaw
   this.orbitPitch=this.anchor.orbitPitch
   this.dist=this.anchor.dist
   this.targetDist=this.anchor.targetDist
   this.onRaftView=this.anchor.onRaftView
  }
  this.camera.updateMatrixWorld()
  this.anchor=this.snapshot()
  this.toggle(false);this.notify()
 }
 restore(pose:unknown,actorPose?:unknown){
  if(Array.isArray(pose)&&pose.length===7&&pose.every(Number.isFinite)
   &&Math.hypot(pose[0],pose[2]+340)<=825.01&&pose[1]>=1.15&&pose[1]<=450
   &&Math.abs(Math.hypot(...pose.slice(3))-1)<.001){
   this.camera.position.fromArray(pose)
   this.camera.quaternion.fromArray(pose,3).normalize()
   this.camera.updateMatrixWorld()
   if(Array.isArray(actorPose)&&actorPose.length===4&&actorPose.every(Number.isFinite)
    &&Math.hypot(actorPose[0],actorPose[2]+340)<=825.01&&actorPose[1]>=.1&&actorPose[1]<=450){
    this.actor.pos.set(actorPose[0],actorPose[1],actorPose[2])
    this.actor.yaw=actorPose[3]
   }else if(this.camera.position.distanceTo(home)<.5){
    this.actor.reset()
   }else{
    const dir=this.camera.getWorldDirection(new V())
    this.actor.pos.copy(this.camera.position).addScaledVector(dir,WALK_DIST)
    this.actor.pos.y-=1.55
    this.clampActor(this.actor.pos)
    this.actor.yaw=Math.atan2(-dir.x,-dir.z)
   }
   this.syncOrbitFromCamera()
  }else this.reset()
  this.lock()
 }
 reset(){
  this.free()
  this.actor.reset()
  this.velocity.set(0,0,0)
  this.yaw=0
  this.orbitPitch=HOME_PITCH
  this.dist=this.targetDist=HOME_DIST
  this.onRaftView=true
  this.setView(home,new V(0,83.0,-340))
 }
 tour(){
  if(this.touring){this.free();return}
  this.reset()
  this.state='tour';this.progress=0;this.notify()
 }
 update(dt:number,paused:boolean){
  const stepDt=Math.min(dt,.08)
  if(this.roaming){
   if(this.state==='free'){
    const k=(code:string)=>Number(this.keys.has(code))
    const dx=k('ArrowRight')-k('ArrowLeft'),dy=k('ArrowDown')-k('ArrowUp')
    if(dx||dy)this.turn(-dx*dt*140,-dy*dt*110,true)

    const fwdIn=clamp(k('KeyW')-k('KeyS')+(this.mouseWalk||this.touchWalk?1:0),-1,1)
    const sideIn=k('KeyD')-k('KeyA')
    const vertIn=Math.min(1,k('KeyE')+k('Space'))-k('KeyQ')
    const desired=new V()

    if(fwdIn||sideIn||vertIn){
     if(this.onRaftView){this.onRaftView=false;this.targetDist=WALK_DIST}
     const fx=-Math.sin(this.yaw),fz=-Math.cos(this.yaw)
     const rx=Math.cos(this.yaw),rz=-Math.sin(this.yaw)
     const gazePitch=this.camera.rotation.x-.14
     const climb=Math.abs(gazePitch)<.15?0:(gazePitch-Math.sign(gazePitch)*.15)*1.25
     desired.set(fx*fwdIn+rx*sideIn,fwdIn*climb+vertIn*.92,fz*fwdIn+rz*sideIn)
     if(desired.lengthSq()>0){
      const topSpeed=this.shiftHeld?68:26
      desired.normalize().multiplyScalar(topSpeed)
     }
    }
    const accel=desired.lengthSq()>0?(this.shiftHeld?7.5:10):11
    this.velocity.lerp(desired,1-Math.exp(-stepDt*accel))
    if(this.velocity.lengthSq()>.02){
     const hLen=Math.hypot(this.velocity.x,this.velocity.z)
     if(hLen>.15&&(fwdIn||sideIn)){
      const targetYaw=Math.atan2(-this.velocity.x,-this.velocity.z)
      let diff=targetYaw-this.actor.yaw
      while(diff>Math.PI)diff-=Math.PI*2
      while(diff<-Math.PI)diff+=Math.PI*2
      this.actor.yaw+=diff*(1-Math.exp(-stepDt*11))
     }
     this.moveActor(this.actor.pos.clone().addScaledVector(this.velocity,stepDt))
     this.dist=T.MathUtils.damp(this.dist,this.targetDist,4.5,stepDt)
     this.placeCamera()
    }else{
     this.velocity.set(0,0,0)
     if(Math.abs(this.dist-this.targetDist)>.01){
      this.dist=T.MathUtils.damp(this.dist,this.targetDist,4.5,stepDt)
      this.placeCamera()
     }
    }
   }else{
    if(!paused)this.progress+=dt
    if(this.touring){
     const {pos,target}=excursion(this.progress)
     this.setView(pos,target)
     const leadT=Math.min(49,this.progress+1.1)
     const ahead=excursion(leadT).pos
     const next=excursion(Math.min(49,leadT+.35)).pos
     const skyPos=new V(ahead.x,Math.max(.114,ahead.y-1.35),ahead.z)
     const takeOff=T.MathUtils.smoothstep(this.progress,0,3.2)
     const land=T.MathUtils.smoothstep(this.progress,44.8,48.8)
     const blend=takeOff*(1-land)
     this.actor.pos.copy(RAFT_POS).lerp(skyPos,blend)
     const tdx=next.x-ahead.x,tdz=next.z-ahead.z
     const routeYaw=Math.hypot(tdx,tdz)>.01?Math.atan2(-tdx,-tdz):RAFT_YAW
     let diff=RAFT_YAW-routeYaw
     while(diff>Math.PI)diff-=Math.PI*2
     while(diff<-Math.PI)diff+=Math.PI*2
     this.actor.yaw=routeYaw+diff*(1-blend)
     if(this.progress>=49){this.actor.reset();this.reset()}
    }else{
     const t=1-T.MathUtils.smoothstep(this.progress,0,10)
     this.setView(new V(-22*t,5+24*t,20-26*t),new V(12*t,83.0+6*t,-340))
     if(this.progress>=10)this.reset()
    }
   }
  }
  this.actor.tick(stepDt)
 }
 dispose(){this.controls.abort()}
}
