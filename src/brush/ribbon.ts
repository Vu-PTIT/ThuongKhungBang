import * as T from 'three'
import { clamp, mix, pigments, type Sample, type Stroke } from './model'

const bundles=20, rows=bundles+1, stride=11, section=rows*2*stride
type Point = Pick<Sample,'x'|'y'|'time'|'speed'|'pressure'|'tiltX'|'tiltY'>

// Low-pass filter the joins only. Sharp corners carry more weight.
// Use distance, not pointer event frequency, for substeps of the spring solver.
function centerline(points: Sample[], size:number) {
  const start=points[0]
  const path:Point[]=[start]
  let length=0, stable=0
  const spacing=clamp(size*.075,1.25,2.25)
  let prev:Point=start, remainder=0
  for (let i=1;i<points.length;i++) {
    const a=points[i-1], b=points[i], c=points[i+1]
    let x=b.x,y=b.y
    if(c){
      const corner=clamp(Math.abs(c.curvature)*Math.hypot(c.x-b.x,c.y-b.y))
      const weight=(.08+.13*clamp(b.speed/950))*(1-.86*corner)
      x+=clamp((a.x+c.x-2*x)*weight,-2.5,2.5)
      y+=clamp((a.y+c.y-2*y)*weight,-2.5,2.5)
    }
    const d=Math.hypot(x-prev.x,y-prev.y)
    length+=d
    for(let s=spacing-remainder;s<=d && d>0;s+=spacing){
      const u=s/d
      path.push({ x:mix(prev.x,x,u), y:mix(prev.y,y,u), time:mix(prev.time,b.time,u),
        speed:mix(prev.speed,b.speed,u), pressure:mix(prev.pressure,b.pressure,u),
        tiltX:mix(prev.tiltX,b.tiltX,u), tiltY:mix(prev.tiltY,b.tiltY,u) })
    }
    remainder=(remainder+d)%spacing
    prev={...b,x,y}
    if(c) stable=path.length-1
  }
  if(remainder>.05) path.push(points[points.length-1])
  return {path,length,stable}
}

function hairs(seed:number) {
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  return Array.from({length:bundles},(_,i)=>{
    const offset=(i+.25+.5*rand())/bundles*2-1
    return { offset, load:.75+.45*rand()-.25*Math.abs(offset),
      drag:.26+.36*rand(), stiffness:.9+rand(), width:.65+.9*rand(),
      phase:rand()*6.283, compliance:.25+rand()*.75, lag:.24+.55*rand(),
      x:0, y:0, vx:0, vy:0 }
  })
}

function layout(count:number,capacity:number,active:boolean){
  const buffer = new T.InterleavedBuffer(new Float32Array(capacity*section),stride)
  if(active) buffer.setUsage(T.DynamicDrawUsage)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.InterleavedBufferAttribute(buffer,3,0))
  g.setAttribute('deposit',new T.InterleavedBufferAttribute(buffer,4,3))
  g.setAttribute('fiber',new T.InterleavedBufferAttribute(buffer,4,7))
  // Draw the entire underwash before laying filaments on top.
  const indices=new (capacity*rows*2>65535 ? Uint32Array : Uint16Array)((capacity-1)*rows*6)
  g.setIndex(new T.BufferAttribute(indices,1))
  g.setDrawRange(0,(count-1)*rows*6)
  return {g,buffer,indices}
}

type Layout=ReturnType<typeof layout>
function link({g,indices}:Layout,count:number){
  let k=0
  for(let j=0;j<rows;j++){
    for(let i=0;i<count-1;i++){
      const a=(i*rows+j)*2,b=a+rows*2
      indices[k++]=a; indices[k++]=a+1; indices[k++]=b
      indices[k++]=b; indices[k++]=a+1; indices[k++]=b+1
    }
  }
  const index=g.index!
  index.clearUpdateRanges()
  index.addUpdateRange(0,k)
  index.needsUpdate=true
  g.setDrawRange(0,k)
}

export class Ribbon {
  mesh:T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  private data?:Layout
  // Appending a sample may change the previous smoothed join and the nib
  // orientation just before it. Only those sections need integrating again.
  private checkpoint?:{
    index:number; arc:number; theta:number; turn:number; hairsNow:ReturnType<typeof hairs>
  }
  constructor(readonly stroke:Stroke,aspect:number,material:T.ShaderMaterial) {
    this.mesh=new T.Mesh(new T.BufferGeometry(),material)
    this.mesh.frustumCulled=false
    this.mesh.renderOrder=100
    const p=stroke.samples[0]
    this.mesh.position.set((p.u-.5)*aspect,.5-p.v,0)
    this.mesh.scale.set(stroke.unit,-stroke.unit,1)
  }
  write(active=false) {
    const {samples,settings,seed,start,duration}=this.stroke
    const {size,wetness,pigment}=settings
    const color=pigments.indexOf(pigment)
    const {path,length,stable}=centerline(samples,size)
    const p0=samples[0]
    const tap=length<Math.min(size*.12,3.5)
    const end=path[path.length-1]
    const stopped=duration-end.time>65 || end.speed<62
    const poolCount=(!tap && stopped && !active) ? 6 : 0
    const count=tap?17:path.length+poolCount
    if(!this.data || !active || this.data.buffer.count<count*rows*2) {
      this.checkpoint=undefined
      this.mesh.geometry.dispose()
      const capacity=active ? Math.max(24,Math.ceil(count*1.55)) : count
      this.data=layout(count,capacity,active)
      this.mesh.geometry=this.data.g
    }
    const {buffer}=this.data
    const out=buffer.array
    const resume=this.checkpoint
    const hairsNow=resume?.hairsNow??hairs(seed)
    const salt=(seed%1979)/17
    const release=!active && !stopped
    const tail=Math.min(length*.56,size*(.55+clamp(end.speed/1200)*1.4))
    const from=resume?.index??0
    let arc=resume?.arc??0,k=from*section,theta=resume?.theta??0,turn=resume?.turn??0
    for(let i=from;i<count;i++){
      if(active && i===stable && length>size*1.4) {
        this.checkpoint={index:i,arc,theta,turn,hairsNow:hairsNow.map(h=>({...h}))}
      }
      const f=i/(count-1)
      const p=tap ? p0 : path[i]??end, a=path[Math.max(i-1,0)] ?? p, b=path[i+1]??p
      const step=Math.hypot(p.x-a.x,p.y-a.y)
      arc+=step
      const t=tap ? f*duration : p.time
      const direction=tap ? .88 : i>=path.length ? theta : Math.atan2(b.y-a.y,b.x-a.x)
      if(i===0) theta=direction
      const diff=direction-theta, delta=Math.atan2(Math.sin(diff),Math.cos(diff))
      theta+=delta*(.36+.35*clamp(220/(p.speed+30)))
      turn=mix(turn,Math.min(.45,Math.abs(delta)),.35)
      const tx=Math.cos(theta),ty=Math.sin(theta),nx=-ty,ny=tx
      const speed=clamp(p.speed/1320)
      const pressure=clamp(p.pressure+.45*turn)
      const tilt=(p.tiltX*nx+p.tiltY*ny)/90
      const angle=.83+.17*Math.sin(theta+.92)**2+.16*Math.abs(tilt)
      const onset=clamp(arc/Math.min(size*.59,length*.46))
      const remaining=Math.max(0,length-arc)
      const lift=release ? (.006+.994*Math.pow(clamp(remaining/tail),.82)) : 1
      // A very short accent has a compact belly even at full synthetic pressure.
      const radius=Math.min(size*.54, (active?size:.42*length+size*.16))
      let r=radius*(.105+.895*pressure**1.17)*angle*(.1+.9*Math.sqrt(onset))*lift
      let x=p.x-p0.x, y=p.y-p0.y
      if(tap){
        const strength=clamp(.66*p0.pressure+.33*clamp(duration/320))
        const d=size*(.28+.32*strength)
        x=(f-.5)*tx*d; y=(f-.5)*ty*d
        r=d*.39*Math.sqrt(Math.max(0,4*f*(1-f)))*(.72+.5*f)
      } else if(!active && stopped) {
        const pool=clamp(1-remaining/Math.max(2,r*.9))
        r*=1+.1*pool
        const tip=Math.max(0,(i-path.length+1)/poolCount)
        x+=tx*tip*r*.85; y+=ty*tip*r*.85
        r*=Math.sqrt(1-tip*tip)
      }
      const dry=tap ? .12 : clamp((1-wetness)*.69 + speed*.4 +
        (1-Math.exp(-arc/(450+wetness*610)))*.43 - turn*.5 - .12*pressure)
      const grain=tap ? f*size*.5 : arc
      const strip=(cx:number,cy:number,width:number,q:number,kind:number,density:number,slant:number)=>{
        for(let sign=-1;sign<=1;sign+=2){
          out[k++]=cx+sign*width*(nx+tx*slant)
          out[k++]=cy+sign*width*(ny+ty*slant)
          out[k++]=0
          out[k++]=grain
          out[k++]=sign*q
          out[k++]=dry
          out[k++]=density
          out[k++]=start+t
          out[k++]=kind
          out[k++]=color
          out[k++]=salt
        }
      }
      const slant=.21*Math.cos(2*theta-.35)+tilt*.3
      strip(x,y,r*1.8,1.8,-1,pressure,slant)
      for(const h of hairsNow){
        const edge=Math.abs(h.offset)
        const skip=Math.sin(h.phase+grain*.07)
        const wick=h.offset*(.99+.17*dry+.08*(h.compliance-.5)) + .026*skip*(.45+dry)
        const ox=r*(wick*nx+(wick*slant-speed*h.lag)*tx)
        const oy=r*(wick*ny+(wick*slant-speed*h.lag)*ty)
        // Exact second-order damped spring step (critical damping) in the
        // moving frame of the handle. Distance-driven recovery bounds tip lag.
        const dt=clamp(.09*(p.time-a.time)+step/(2.6+size*.035),.18,3.2)
        const omega=h.stiffness*(.9+.25*pressure)*(1-h.drag*.45)
        const decay=Math.exp(-omega*dt)
        const dx=h.x-ox,dy=h.y-oy
        const ax=h.vx+omega*dx, ay=h.vy+omega*dy
        h.x=ox+(dx+ax*dt)*decay
        h.y=oy+(dy+ay*dt)*decay
        h.vx=(h.vx-omega*ax*dt)*decay
        h.vy=(h.vy-omega*ay*dt)*decay
        h.load*=Math.exp(-step*(1.05-wetness*.8+h.drag)*.0014)
        const density=clamp(h.load+.14*skip-dry*(.35+.2*edge)+.12*pressure,.06,1)
        const width=(r*.062*h.width*(1-.41*dry)+.1)*(.68+.32*density)
        const pull=release?clamp(remaining/Math.max(1,r*.83)):1
        strip(x+(tap?ox:h.x*pull),y+(tap?oy:h.y*pull),width,1,edge,density,slant)
      }
    }
    link(this.data,count)
    buffer.clearUpdateRanges()
    buffer.addUpdateRange(from*section,k-from*section)
    buffer.needsUpdate=true
  }
}
