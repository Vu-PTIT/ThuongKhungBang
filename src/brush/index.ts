import * as T from 'three'
import { clamp, parse, sample, type Composition, type Settings, type Stroke } from './model'
import { Ribbon } from './ribbon'
import { colorInk, inkMaterial } from './ink'

export type { Composition, Pigment, Sample, Settings, Stroke } from './model'
type Tip = (x:number,y:number,pressure:number,speed:number,angle:number,down:boolean)=>void
type Drawing = Pick<Composition,'strokes'|'aspect'>
type Edit = {kind:'add',stroke:Stroke,aspect:number} | {kind:'replace',before:Drawing,after:Drawing}
const distance=15

export class Brush {
  readonly group=new T.Group()
  settings:Settings={size:24,wetness:.68,pigment:'auto'}

  private sheet:Drawing={aspect:1,strokes:[]}
  private readonly history:Edit[]=[]
  private readonly future:Edit[]=[]
  private readonly meshes:Ribbon[]=[]
  private readonly material=inkMaterial()
  private readonly plane=new T.Plane()
  private readonly ray=new T.Raycaster()
  private readonly cursor=new T.Vector2()
  private readonly hit=new T.Vector3()
  private readonly reflectedPosition=new T.Vector3()
  private readonly reflectedRotation=new T.Quaternion()
  private readonly reflectedScale=new T.Vector3()
  private readonly controller=new AbortController()
  private active?:{id:number; start:number; brush:Ribbon; dirty:boolean}
  private epoch?:number
  private allowed=true
  private unit=1
  private frameHeight=1

  constructor(scene:T.Scene, private camera:T.PerspectiveCamera, private canvas:HTMLCanvasElement,
              private onChange:()=>void, private onTip:Tip, private renderer:T.WebGLRenderer) {
    scene.add(this.group)
    const opts={signal:this.controller.signal,passive:false}
    canvas.style.touchAction='none'
    canvas.addEventListener('pointerdown',this.down,opts)
    canvas.addEventListener('pointermove',this.move,opts)
    canvas.addEventListener('pointerup',this.up,opts)
    canvas.addEventListener('lostpointercapture',this.cancel,opts)
    canvas.addEventListener('pointercancel',this.cancel,opts)
    window.addEventListener('blur',this.finish,opts)
    this.resize()
  }

  set depthAware(value:boolean){this.material.depthTest=value}
  get drawing(){ return !!this.active }
  get empty(){ return !this.sheet.strokes.length && !this.drawing }
  get enabled(){ return this.allowed }
  set enabled(value:boolean){ this.allowed=value; if(!value) this.finish() }
  get canUndo(){ return this.history.length>0 }
  get canRedo(){ return this.future.length>0 }
  get duration(){
    const s=this.sheet.strokes.at(-1)
    return s ? s.start+s.duration : 0
  }
  private extent(){
    let left=Infinity, top=Infinity, right=-Infinity, bottom=-Infinity
    const {strokes,aspect}=this.sheet
    for(const stroke of strokes) {
      const margin=stroke.unit*stroke.settings.size*.57
      for(const point of stroke.samples){
        const x=(point.u-.5)*aspect, y=point.v-.5
        left=Math.min(left,x-margin); top=Math.min(top,y-margin)
        right=Math.max(right,x+margin); bottom=Math.max(bottom,y+margin)
      }
    }
    return {left,top,right,bottom}
  }
  get bounds(){
    if(!this.sheet.strokes.length) return {left:.5,top:.5,right:.5,bottom:.5}
    const {left,right,top,bottom}=this.extent()
    const w=this.unit*this.canvas.clientWidth,h=this.unit*this.canvas.clientHeight
    return {left:.5+left/w,right:.5+right/w,top:.5+top/h,bottom:.5+bottom/h}
  }

  // The transform is frozen independently of breathing and ceremony motion.
  resize(){
    this.finish()
    const w=Math.max(1,this.canvas.clientWidth),h=Math.max(1,this.canvas.clientHeight)
    if(!this.sheet.strokes.length) this.sheet.aspect=w/h
    const cam=this.camera
    cam.updateMatrixWorld()
    const normal=cam.getWorldDirection(new T.Vector3())
    cam.getWorldPosition(this.group.position).addScaledVector(normal,distance)
    cam.getWorldQuaternion(this.group.quaternion)
    this.plane.setFromNormalAndCoplanarPoint(normal,this.group.position)
    const {left,right,top,bottom}=this.extent()
    const cw=Math.max(this.sheet.aspect,-2*left,2*right)
    const ch=Math.max(1,-2*top,2*bottom)
    this.unit=Math.max(cw/w,ch/h)
    this.frameHeight=2*distance*Math.tan(T.MathUtils.degToRad(cam.getEffectiveFOV()/2))/(this.unit*h)
    this.group.scale.setScalar(this.frameHeight)
    this.group.updateMatrixWorld(true)
  }
  private measure(event:PointerEvent,stroke:Stroke,t0:number){
    const box=this.canvas.getBoundingClientRect()
    const x=event.clientX-box.left, y=event.clientY-box.top
    this.cursor.set(x/box.width*2-1,1-y/box.height*2)
    this.ray.setFromCamera(this.cursor,this.camera)
    if(!this.ray.ray.intersectPlane(this.plane,this.hit)) return
    this.group.worldToLocal(this.hit)
    const prev=stroke.samples.at(-1)
    const time=Math.max(prev?.time??0,event.timeStamp-t0)
    const p=sample(event,x,y,.5+this.hit.x/this.sheet.aspect,.5-this.hit.y,time,prev)
    stroke.samples.push(p)
    stroke.duration=time
  }
  private down=(event:PointerEvent)=>{
    if(!this.allowed || this.active || event.button!==0 || !event.isPrimary) return
    event.preventDefault()
    this.canvas.setPointerCapture(event.pointerId)
    if(!this.sheet.strokes.length) {
      this.epoch=event.timeStamp
      this.resize()
    }
    this.epoch??=event.timeStamp-this.duration-230
    const s:Stroke={seed:crypto.getRandomValues(new Uint32Array(1))[0],
      start:Math.max(this.duration,event.timeStamp-this.epoch), duration:0, created:Date.now(),
      device:event.pointerType, settings:{...this.settings},samples:[],
      width:this.canvas.clientWidth,height:this.canvas.clientHeight,unit:this.unit}
    this.measure(event,s,event.timeStamp)
    if(!s.samples.length) return
    const brush=new Ribbon(s,this.sheet.aspect,this.material)
    brush.write(true)
    this.group.add(brush.mesh)
    this.active={id:event.pointerId,start:event.timeStamp,brush,dirty:false}
    this.tip(s,true)
  }
  private move=(event:PointerEvent)=>{
    const a=this.active
    if(!a || a.id!==event.pointerId) return
    event.preventDefault()
    const events=event.getCoalescedEvents?.()
    for(const e of events?.length ? events : [event]) this.measure(e,a.brush.stroke,a.start)
    a.dirty=true
    this.tip(a.brush.stroke,true)
  }
  private tip(s:Stroke,down:boolean){
    const p=s.samples.at(-1)!
    this.onTip(p.x/s.width,p.y/s.height,p.pressure,p.speed,p.direction,down)
  }
  private up=(event:PointerEvent)=>{
    const a=this.active
    if(!a || a.id!==event.pointerId) return
    this.measure(event,a.brush.stroke,a.start)
    this.finish()
  }
  private cancel=(event:PointerEvent)=>{
    if(event.pointerId===this.active?.id) this.finish()
  }
  private finish=()=>{
    if(!this.active) return
    const {brush,id}=this.active
    this.active=undefined
    if(this.canvas.hasPointerCapture(id)) this.canvas.releasePointerCapture(id)
    brush.write()
    this.sheet.strokes.push(brush.stroke)
    this.meshes.push(brush)
    this.record({kind:'add',stroke:brush.stroke,aspect:this.sheet.aspect})
    this.tip(brush.stroke,false)
    this.onChange()
  }
  private record(edit:Edit){
    this.history.push(edit)
    this.future.length=0
  }
  private drop(){
    const item=this.meshes.pop()!
    this.group.remove(item.mesh)
    item.mesh.geometry.dispose()
  }
  private add(stroke:Stroke){
    const ribbon=new Ribbon(stroke,this.sheet.aspect,this.material)
    ribbon.write()
    this.group.add(ribbon.mesh)
    this.meshes.push(ribbon)
  }
  private replace(drawing:Drawing){
    while(this.meshes.length) this.drop()
    this.sheet={aspect:drawing.aspect,strokes:drawing.strokes.slice()}
    this.epoch=undefined
    this.resize()
    for(const s of this.sheet.strokes) this.add(s)
  }
  undo(){
    this.finish()
    const edit=this.history.pop()
    if(!edit) return
    if(edit.kind==='replace') this.replace(edit.before)
    else { this.sheet.strokes.pop(); this.drop() }
    this.future.push(edit)
    this.onChange()
  }
  redo(){
    this.finish()
    const edit=this.future.pop()
    if(!edit) return
    if(edit.kind==='replace') this.replace(edit.after)
    else {
      const first=!this.sheet.strokes.length
      this.sheet.aspect=edit.aspect
      this.sheet.strokes.push(edit.stroke)
      if(first) this.resize()
      this.add(edit.stroke)
    }
    this.history.push(edit)
    this.onChange()
  }
  clear(){
    this.finish()
    if(this.empty) return
    const next:Drawing={aspect:this.camera.aspect,strokes:[]}
    this.record({kind:'replace',before:this.sheet,after:next})
    this.replace(next)
    this.onChange()
  }
  dump():Composition {
    return structuredClone({version:1,settings:this.settings,...this.sheet})
  }
  load(data:unknown,onValidated?:()=>void){
    const next=parse(data)
    this.finish()
    onValidated?.()
    if(this.empty && !this.history.length){
      this.future.length=0
      for(const stroke of next.strokes) this.record({kind:'add',stroke,aspect:next.aspect})
    } else this.record({kind:'replace',before:this.sheet,after:next})
    this.settings={...next.settings}
    this.replace(next)
    this.onChange()
  }
  update(phase:number,reveal:number,shine:number,scale:number){
    if(this.active?.dirty){
      this.active.brush.write(true)
      this.active.dirty=false
    }
    colorInk(this.material,phase)
    const u=this.material.uniforms
    u.stopTime.value=reveal>=1 ? 1e15 : reveal*this.duration
    u.sweepTime.value=shine<0 ? -1 : shine*this.duration
    u.sweepWidth.value=Math.max(45,this.duration*.047)
    this.group.scale.setScalar(this.frameHeight*Math.max(.0001,scale))
    this.group.visible=scale>0
  }

  // The nearby writing surface sits above the reflected camera's field of
  // view. Place its attenuated echo further into the valley for this pass,
  // foreshortening vertically to fit the visible strip of lake.
  withReflection(draw:()=>void) {
    if(this.empty || !this.group.visible) return draw()
    const {position,quaternion,scale}=this.group
    this.reflectedPosition.copy(position)
    this.reflectedRotation.copy(quaternion)
    this.reflectedScale.copy(scale)
    try {
      const normal=new T.Vector3(0,0,-1).applyQuaternion(quaternion)
      position.addScaledVector(normal,-distance)
      normal.y=0
      normal.normalize()
      position.addScaledVector(normal,85)
      position.y=8.2
      quaternion.setFromAxisAngle(new T.Vector3(0,1,0),Math.atan2(-normal.x,-normal.z))
      scale.set(scale.x*4.6,scale.y*1.68,scale.z)
      this.material.uniforms.echo.value=true
      draw()
    } finally {
      this.material.uniforms.echo.value=false
      position.copy(this.reflectedPosition)
      quaternion.copy(this.reflectedRotation)
      scale.copy(this.reflectedScale)
      this.group.updateMatrixWorld(true)
    }
  }

  // Reproject the same triangles at print resolution. No screenshot or
  // dependency on the current environmental render target's dimensions.
  png(maxSide:number){
    const r=this.renderer, temp=new T.Scene()
    const {left,top,right,bottom}=this.extent()
    const w=Math.max(this.sheet.aspect,-2*left,2*right), h=Math.max(1,-2*top,2*bottom)
    const resolution=clamp(maxSide,1,r.capabilities.maxTextureSize)/Math.max(w,h)
    const W=Math.max(1,Math.round(w*resolution)), H=Math.max(1,Math.round(h*resolution))
    const cam=new T.OrthographicCamera(-w/2,w/2,h/2,-h/2,.1,2)
    cam.position.z=1
    for(const m of this.meshes) temp.add(m.mesh.clone(false))
    const target=new T.WebGLRenderTarget(W,H,{depthBuffer:false,samples:W*H<4e6?2:0})
    const old=r.getRenderTarget(), bg=r.getClearColor(new T.Color()), alpha=r.getClearAlpha()
    const data=new Uint8Array(W*H*4)
    const u=this.material.uniforms, stop=u.stopTime.value, shine=u.sweepTime.value
    try{
      u.printMode.value=true; u.stopTime.value=1e15; u.sweepTime.value=-1
      r.setRenderTarget(target); r.setClearColor(0,0); r.clear()
      r.render(temp,cam)
      r.readRenderTargetPixels(target,0,0,W,H,data)
    } finally {
      u.printMode.value=false; u.stopTime.value=stop; u.sweepTime.value=shine
      r.setRenderTarget(old); r.setClearColor(bg,alpha); target.dispose()
    }
    const canvas=document.createElement('canvas')
    canvas.width=W; canvas.height=H
    const ctx=canvas.getContext('2d')!, output=ctx.createImageData(W,H)
    for(let y=0;y<H;y++){
      for(let x=0;x<W;x++){
        const i=(y*W+x)*4,j=((H-1-y)*W+x)*4
        if(data[i+3]===0) continue
        const k=255/data[i+3]
        for(let n=0;n<3;n++) output.data[j+n]=data[i+n]*k
        output.data[j+3]=data[i+3]
      }
    }
    ctx.putImageData(output,0,0)
    return canvas.toDataURL('image/png')
  }
  dispose(){
    this.controller.abort()
    this.active?.brush.mesh.geometry.dispose()
    while(this.meshes.length) this.drop()
    this.group.removeFromParent()
    this.material.dispose()
  }
}
