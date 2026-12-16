import { tau, Weave } from './weave'

const soot=0x171622, brass=0xd79b42
const fade=(v:number)=>Math.exp(-v*v)
const radius=(y:number)=>Math.sqrt(Math.max(0,1-((y-2.164)/.166)**2))
const jaw=(y:number)=>.125*radius(y)*(1-.16*fade((y-2.042)/.056))
const center=(y:number)=>-.024-.088*fade((y-1.996)/.062)

/** Offsets from an egg-shaped cranium. Sculpt and ink use the same
 * cheek surface so the fine marks follow the face in profile. */
function relief(x:number,y:number) {
  const d=Math.abs(x)
  const bridge=.017*fade(x/.015)*fade((y-2.131)/.05)
  const nose=.022*fade(x/.017)*fade((y-2.098)/.014)
  const lips=.006*fade(x/.033)*fade((y-2.062)/.012)
  const socket=.008*fade((d-.05)/.032)*fade((y-2.146)/.017)
  return bridge+nose+lips-socket
}

function cheek(x:number,y:number) {
  return center(y)-.146*radius(y)*Math.sqrt(Math.max(0,1-(x/jaw(y))**2))-relief(x,y)
}

export function portrait(loom:Weave) {
  const cx=.016
  loom.tube([0,1.904,0],[cx,2.131,-.018],.081,0xeab48e,0,.069)
  loom.surface(72,48,true,(s,t)=>{
    const y=2.164-.166*Math.cos(t*Math.PI)
    const x=jaw(y)*Math.sin(s*tau)
    const z=center(y)+.146*radius(y)*Math.cos(s*tau)
    const blush=fade((Math.abs(x)-.071)/.034)*fade((y-2.112)/.027)
    const dye=0xffcea6-(Math.round(blush*10)<<16)-(Math.round(blush*34)<<8)-Math.round(blush*17)
    return [cx+x, y,z-(Math.cos(s*tau)<0 ? relief(x,y) : 0),dye,1.14-.17*fade((y-2.152)/.022)]
  })

  // Closed eyes, tapered brows and a fine, relaxed mouth.
  function mark(x0:number, span:number, stroke:(u:number)=>number, width:number, pigment:number) {
    loom.surface(1,20,false,(s,t)=>{
      const x=x0+span*t
      const y=stroke(t)+width*(s-.5)*Math.sin(Math.PI*t)**.57
      return [cx+x,y,cheek(x,y)-.0018,pigment]
    })
  }
  for (const side of [-1,1]) {
    mark(.02*side,.065*side,t=>2.144+.006*t-.007*Math.sin(Math.PI*t),.0052,0x44221e)
    mark(.016*side,.07*side,t=>2.164+.007*t+.008*Math.sin(Math.PI*t),.0076,0x392022)
    mark(.027*side,.046*side,t=>2.149+.006*t-.003*Math.sin(Math.PI*t),.0024,0xb56254)
    mark(.006*side,.012*side,t=>2.093-.003*t,.0037,0x9c5145)
    mark(.0,.027*side,t=>2.065-.002*t+.002*Math.sin(t*tau),.006,0xbe6154)
    loom.bead([cx+side*.119,2.135,-.025],[.017,.034,.018],0xe8a17a)
    loom.bead([cx+side*.125,2.105,-.035],[.007,.008,.008],brass,.62)
  }
  mark(-.024,.048,t=>2.063-.005*Math.sin(Math.PI*t),.006,0xdc8474)
  mark(-.027,.054,t=>2.064-.002*Math.sin(Math.PI*t),.0028,0x7d342a)

  // Hairline recedes from the forehead to the nape. Each swept ridge
  // flows towards the same knot on the crown.
  loom.surface(64,20,true,(s,t)=>{
    const a=tau*s, f=Math.max(0,-Math.cos(a))
    const side=Math.sin(a)
    const edge=2.052+.189*f**1.65-.018*fade(side/.19)
    const theta=Math.acos((edge-2.172)/.183)*t
    const strand=.003*Math.sin(21*a+t)
    const r=Math.sin(theta)
    return [cx+side*(.147+strand)*r,2.172+.183*Math.cos(theta),
      -.015+Math.cos(a)*(.179+strand)*r,soot,1+.27*Math.sin(23*a+t)]
  })
  for (const side of [-1,1]) {
    for(let i=0;i<3;i++) {
      loom.surface(5,20,true,(s,t)=>{
        const r=(.018-.005*i)*(1-t)
        return [
          cx+side*(.084+.03*Math.sin(5*t)+.019*i*Math.min(1,t*5))-.098*t*t+r*Math.sin(s*tau),
          2.245-t*(.464-.062*i),-.089-.12*t+.028*Math.sin(6*t+i)+r*Math.cos(s*tau),
          i===1 ? 0x302531 : soot,1,t*.38,2
        ]
      })
    }
  }
}
