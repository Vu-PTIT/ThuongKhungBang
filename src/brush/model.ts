export const pigments = ['auto','ink','gold','red','white'] as const
export type Pigment = typeof pigments[number]
export type Settings = { size: number; wetness: number; pigment: Pigment }
export type Sample = {
  x: number; y: number; u: number; v: number
  time: number; speed: number; acceleration: number
  rawPressure: number; pressure: number; tiltX: number; tiltY: number
  direction: number; curvature: number
}
export type Stroke = {
  seed: number; start: number; duration: number; created: number
  device: string; settings: Settings; samples: Sample[]
  width: number; height: number; unit: number
}
export type Composition = {
  version: 1; aspect: number; settings: Settings; strokes: Stroke[]
}

export const clamp = (v: number, min=0, max=1) => Math.max(min, Math.min(max,v))
export const mix = (a: number,b: number,t: number) => a + (b-a)*t

export function sample(event: PointerEvent, x: number, y: number, u: number, v: number,
                       time: number, prev?: Sample): Sample {
  const dt = Math.max(1,time-(prev?.time ?? 0))
  const dx = x-(prev?.x ?? x), dy = y-(prev?.y ?? y)
  const dist = Math.hypot(dx,dy)
  const instant = Math.min(12000,dist*1000/dt)
  const speed = mix(prev?.speed ?? 0,instant,1-Math.exp(-dt/13))
  const direction = dist ? Math.atan2(dy,dx) : prev?.direction ?? 0
  const delta = prev?.speed ? direction-prev.direction : 0
  const target = event.pointerType==='pen' && event.pressure>0 ? event.pressure :
    event.pointerType==='pen' && prev ? prev.pressure : .12+.88/(1+speed/440)
  return {
    x,y,u,v,time,speed,direction,rawPressure:event.pressure,
    tiltX:event.tiltX,tiltY:event.tiltY,
    acceleration:(speed-(prev?.speed ?? 0))*1000/dt,
    curvature:Math.atan2(Math.sin(delta),Math.cos(delta))/Math.max(1,dist),
    pressure:mix(prev?.pressure ?? (event.pointerType==='pen' ? target : .68),
      target,1-Math.exp(-dt/31)),
  }
}

// Validate before disposing the user's current drawing. Bound geometric work as
// well as file size, since a sparse path can generate millions of cross sections.
export function parse(value: unknown): Composition {
  const check = (ok: boolean) => { if (!ok) throw new Error('Dữ liệu bút tích không hợp lệ.') }
  const range = (x:number,lo:number,hi:number) => Number.isFinite(x) && x>=lo && x<=hi
  const settings = (s:Settings) => {
    check(!!s && range(s.size,4,80) && range(s.wetness,0,1) && pigments.includes(s.pigment))
    return { size:s.size, wetness:s.wetness, pigment:s.pigment }
  }
  const c = value as Composition
  check(!!c && c.version===1 && range(c.aspect,.02,50) && Array.isArray(c.strokes) && c.strokes.length<=3000)
  let count=0, travel=0, last=0
  const strokes = c.strokes.map(stroke=>{
    const { seed,start,duration,created,device,width,height,unit,samples } = stroke
    check(range(seed,0,4294967295) && range(start,last,1e12) && range(duration,0,1e12) &&
      range(created,0,1e14) && typeof device==='string' && range(width,1,100000) &&
      range(height,1,100000) && range(unit,1e-7,1) && Array.isArray(samples) && samples.length>0)
    last=start+duration
    let t=0, prev:Sample|undefined
    const points = samples.map(p=>{
      const {x,y,u,v,time,speed,pressure,rawPressure,tiltX,tiltY,direction,curvature,acceleration}=p
      check(range(x,-1e5,1e5) && range(y,-1e5,1e5) && range(u,-100,100) && range(v,-100,100) &&
        range(time,t,duration) && range(speed,0,12000) && range(pressure,0,1) &&
        range(rawPressure,0,1) && range(tiltX,-90,90) && range(tiltY,-90,90) &&
        range(direction,-Math.PI,Math.PI) && range(curvature,-4,4) && range(acceleration,-1.3e7,1.3e7))
      if(prev) travel+=Math.hypot(x-prev.x,y-prev.y)
      check(++count<=250000 && travel<=240000)
      prev=p; t=time
      return {x,y,u,v,time,speed,pressure,rawPressure,tiltX,tiltY,direction,curvature,acceleration}
    })
    return {seed,start,duration,created,device,width,height,unit,samples:points,settings:settings(stroke.settings)}
  })
  return {version:1,aspect:c.aspect,settings:settings(c.settings),strokes}
}
