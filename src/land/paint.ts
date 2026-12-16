import * as T from 'three'
import { createNoise2D } from 'simplex-noise'

export function seeded(seed: number) {
  return () => {
    seed = Math.imul(seed, 1664525) + 1013904223 | 0
    return (seed >>> 0) / 4294967296
  }
}

// Pigment density, independent fluid field, brush ridges, and loose granules.
// These are scalar maps, sampled without any colour space conversion.
export function pigment() {
  const rng = seeded(8729)
  const noise = createNoise2D(rng)
  const n = 512
  const data = new Uint8Array(n * n * 4)
  const byte = (v: number) => Math.max(0, Math.min(255, 128 + 114 * v))
  for (let i = 0; i < n*n; i++) {
    const x = (i % n) / n, y = Math.floor(i / n) / n
    const a = noise(3*x, 3*y), b = noise(6*x+4, 6*y)
    const u = x + .08*a + .03*b
    const v = y + .05*b
    const c = noise(13*u, 13*v), d = noise(29*u, 29*v)
    data[i*4] = byte(.39*a + .29*b + .3*c + .21*d + .14*noise(x*80,y*80))
    data[i*4 + 1] = byte(.59*noise(6*x, 6*y) + .29*noise(16*x,16*y) + .22*noise(41*x,41*y))
    data[i*4 + 2] = byte(.52*noise(u*39,v*4) + .36*noise(u*109,v*14) + .24*noise(u*218,v*29))
    data[i*4 + 3] = rng()*255
  }
  const tex = new T.DataTexture(data,n,n)
  tex.wrapS = tex.wrapT = T.MirroredRepeatWrapping
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.generateMipmaps = tex.needsUpdate = true
  return tex
}

// An eight-cell brush stamp atlas. Each cell is painted upwards from its
// anchor so the same geometry also supports vines, hanging upside down.
export function forest() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const c = canvas.getContext('2d')!
  const r = seeded(8109)
  const stroke = (x:number,y:number,X:number,Y:number,w:number) => {
    c.strokeStyle = '#190000'
    c.lineWidth = w
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(X,Y)
    c.stroke()
  }
  function dab(x:number, y:number, w:number, h:number, shade:number, angle:number) {
    c.fillStyle = 'rgb(' + Math.floor(233*shade) + ',200,0)'
    c.beginPath()
    c.ellipse(x,y,w,h,angle,0,Math.PI*2)
    c.fill()
  }
  function crown(x:number,y:number,w:number,h:number,pine:boolean) {
    const tint = .26 + .38*r()
    for (let j=0; j<18; j++) {
      const angle = r()*Math.PI*2, t = Math.sqrt(r())
      const X = x+w*t*Math.cos(angle), Y = y+h*t*Math.sin(angle)
      const shade = tint - .15*t*Math.sin(angle)
      dab(X,Y,w*.29,h*.39,shade*.65,0)
      for (let i=0; i<28; i++) {
        const u = r()*2-1, v = r()*2-1
        const k = 1-r()*.66
        dab(X+w*.44*u,Y+h*.63*v,
          k*(pine ? 4.6 : 6.5),k*(pine ? 1.3 : 4.2),
          shade + .22*r() - .19*v + .12*u,pine ? u*1.33-1.8 : r()*3)
      }
    }
  }
  for (let k=0;k<8;k++) {
    c.save()
    c.translate((k%4)*256,Math.floor(k/4)*256)
    c.beginPath()
    c.rect(3,3,250,250)
    c.clip()
    if (k<3) {
      // Crooked cliff pines with separated, windswept fans of needles.
      let x=128, y=250
      const lean = [7,-3,2][k]
      c.lineCap = 'round'
      for (let j=0;j<10;j++){
        const X=x + (r()-.54)*28 + lean, Y=y - 21
        stroke(x,y,X,Y,12-j)
        x=X; y=Y
        if(j<2) continue
        const side = (j%2 === 1 ? 1 : -1)
        const tip = Math.max(35,Math.min(219,x+side*(37+50*r())*(1-j*.065)))
        const top = y-8-r()*16
        const joint = x+(tip-x)*.43
        stroke(x,y,joint,y+5,5-j*.3)
        stroke(joint,y+5,tip,top,3-j*.12)
        stroke(joint,y+5,joint+side*7,top-5,1.7)
        crown(tip,top,15+13*r(),7+r()*6,true)
        crown(joint+side*7,top-5,13+9*r(),6+r()*4,true)
      }
      crown(x,y-9,35,12,true)
    } else if (k<6) {
      for(let j=0;j<21;j++){
        const a = r()*Math.PI*2, t = Math.sqrt(r())
        crown(128+t*84*Math.cos(a),139+t*74*Math.sin(a),20+r()*16,21+r()*13,false)
      }
    } else {
      for(let j=0;j<29;j++){
        let x=32+r()*192, y=250
        const count=5+r()*33
        for(let i=0;i<count;i++){
          const X=x+(r()-.55)*4, Y=y-6
          stroke(x,y,X,Y,1.4)
          x=X; y=Y
          if(r()<.89) dab(x+r()*10-5,y,4+r()*5,2+r(),r()*.75,r()*2+.4)
        }
      }
    }
    c.restore()
  }
  return new T.CanvasTexture(canvas)
}
