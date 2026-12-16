import * as T from 'three'
import { createNoise3D } from 'simplex-noise'
import { seeded } from './paint'

const tau = Math.PI*2
const noise = createNoise3D(seeded(391))
const {sin,cos,pow,max,min} = Math
type Point = [number, number, number]

// One batch per material and framing group. The second attribute carries
// erosion, tunnel occlusion and meadow cover or brush UV and flexibility.
class Batch {
  positions: number[]=[]
  data: number[]=[]
  index: number[]=[]
  coarse: number[]=[]
  get offset(){return this.positions.length/3}
  private clusters=0
  // Thin entire plants, keeping the complete silhouettes of those that
  // remain. No rebuilds or buffer uploads are required when quality changes.
  samplePlant(start:number) {
    if(this.clusters++%3===0){
      for(let i=start;i<this.index.length;i++) this.coarse.push(this.index[i])
    }
  }
  add(x:number,y:number,z:number,a=0,b=0,c=0) {
    this.positions.push(x,y,z)
    this.data.push(a,b,c)
  }
  strip(start:number, n:number, close=true) {
    for(let i=0; i<n-(close?0:1); ++i) {
      const a=start+i, b=start+((i+1)%n)
      this.index.push(a,a+n,b,b,a+n,b+n)
    }
  }
  // The same positions, normals and planted foliage survive LOD changes.
  // The coarser elements skip alternate columns/rows. Closed shapes wrap
  // the last strip back to the first, preserving the mountain aperture.
  patch(start:number,n:number,rows:number,wrap=false) {
    for(const step of [1,2]){
      const out = step===1 ? this.index : this.coarse
      for(let j=0;j<rows;j+=step) {
        const a=start+j*n
        const b=wrap && j+step===rows ? start : a+step*n
        for(let i=0;i<n;i+=step){
          const k=(i+step)%n
          out.push(a+i,b+i,a+k,a+k,b+i,b+k)
        }
      }
    }
  }
  geometry(rock=false) {
    const g = new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    g.setAttribute('paint',new T.Float32BufferAttribute(this.data,3))
    g.setIndex(this.index)
    g.computeVertexNormals()
    if(rock){
      // Concave edges gather less sky light. Estimate the horizon around
      // each vertex from the full resolution triangulation, also for LOD.
      const cavities=new Float32Array(this.offset)
      const count=new Uint16Array(this.offset)
      const a=this.positions, norm=g.attributes.normal.array, idx=this.index
      for(let i=0;i<idx.length;i++){
        const v=idx[i],k=3*v,l=3*idx[i%3===2?i-2:i+1]
        const x=a[l]-a[k],y=a[l+1]-a[k+1],z=a[l+2]-a[k+2]
        const d=Math.sqrt(x*x+y*y+z*z)
        if(d<.0001)continue
        cavities[v]+=(norm[k]*x+norm[k+1]*y+norm[k+2]*z)/d
        count[v]++
      }
      for(let i=0;i<this.offset;i++){
        g.attributes.paint.setZ(i,this.data[3*i+2]>.5?2:Math.max(-.48,Math.min(.48,cavities[i]/Math.max(count[i],1))))
      }
    }
    if(this.coarse.length) g.setIndex(this.index.concat(this.coarse))
    g.setDrawRange(0,this.index.length)
    return g
  }
}

export class Terrain {
  constructor(private random:()=>number) {}
  rocks = new Batch()
  trees = new Batch()
  pines = new Batch()
  spray = new Batch()
  private flora=seeded(0x751c)

  stamp(x:number,y:number,z:number,w:number,h:number,cell:number,flex=.1) {
    const t=this.trees
    const first=t.index.length
    const u=(cell%4)/4, v=(1-Math.floor(cell/4))/2
    // Forked sprays occupy different vertical planes. A tilted third
    // spray across the crown keeps shrubs legible from a soaring camera.
    const yaw=this.flora()*tau
    const steps=cell>=3 && cell<6 ? 3 : 2
    for(let k=0;k<steps;k++) {
      const offset=t.offset
      const a=yaw+k*Math.PI*.5
      const b=k===2 ? 1.35 : (this.flora()-.5)*.44
      for(const j of [0,1]) {
        for(const i of [0,1]) {
          const along=w*(i-.5), across=h*(j-.5)*sin(b)
          t.add(x+along*cos(a)-across*sin(a), y+h*(.5+(j-.5)*cos(b)),
            z+along*sin(a)+across*cos(a), u+i*.25,v+j*.5,j*flex)
        }
      }
      t.strip(offset,2,false)
    }
    t.samplePlant(first)
  }

  grow(x:number,y:number,z:number,scale:number,seed:number) {
    const rand=this.random
    const height = scale*(.5+rand()*.6)
    this.stamp(x,y-height*.44,z,height*1.3,height,3+Math.floor(rand()*3))
    if(rand() < .047 && y>2) {
      this.stamp(x,y,z+.03,height*.9,-height*(2.2+rand()*1.6),rand()<.5?6:7,.7)
    }
    if(rand() < .025) {
      this.pine(x,y,z,height*2.1,seed*tau+rand())
    }
  }

  // Tapered trunk, leaning branch joints, and low spreading fans of
  // needles. These are solid volumes, distinct from the understory.
  pine(x:number,y:number,z:number,h:number,a:number) {
    const t=this.pines, r=this.flora
    const first=t.index.length
    const ring=(p:Point,width:number,shade:number,angle:number)=>{
      for(let i=0;i<5;i++){
        const u=angle+i*tau/5
        t.add(p[0]+width*cos(u),p[1],p[2]+width*sin(u),shade,0,0)
      }
    }
    let base:Point=[x,y-.18*h,z]
    for(let j=0;j<5;j++){
      const end:Point=[base[0]+cos(a+j*.7)*h*.095, y+h*(j+1)*.18, base[2]+sin(a+j*.7)*h*.095]
      const trunk=t.offset
      ring(base,h*(.045-j*.007),0,a)
      ring(end,h*(.038-j*.007),0,a)
      t.strip(trunk,5)
      base=end
      if(!j) continue
      const direction=a+j*2.39
      const reach=h*(.44-j*.094)
      const tip:Point=[base[0]+cos(direction)*reach,base[1]+h*.08,base[2]+sin(direction)*reach]
      const arm=t.offset
      ring(base,.022*h,0,a)
      ring(tip,.01*h,0,a)
      t.strip(arm,5)
      const fan=t.offset
      const canopy=h*(.27+r()*.14)
      ring([tip[0],tip[1]-.063*h,tip[2]],0,.17,direction)
      for(let i=0;i<5;i++){
        const u=direction+i*tau/5
        const radius=canopy*(.7+r()*.45)
        t.add(tip[0]+radius*cos(u),tip[1]+h*.048*r(),tip[2]+radius*sin(u),.32+r()*.44,0,0)
      }
      ring([tip[0],tip[1]+.12*h,tip[2]],0,.98,direction)
      t.strip(fan,5)
      t.strip(fan+5,5)
    }
    t.samplePlant(first)
  }

  // A radial shell loops from the inner aperture over the front face,
  // across the silhouette and around the back, returning to the aperture.
  // Scaled to Cao Bằng's real Phja Piót (~164m peak, ~45m Thiên Nhãn arch).
  mountain() {
    const rand=this.random
    const shape = new T.CatmullRomCurve3([
      [74,0],[62,22],[46,56],[30,78],[2,102],
      [-18,95],[-32,76],[-43,52],[-62,20],[-82,-5],
      [-104,-21],[-118,-42],[-128,-58],[-138,-72],[-132,-80],
      [-74,-82],[6,-82],[98,-82],[112,-74],[106,-60],[96,-36],[82,-18]
    ].map(([x,y])=>new T.Vector3(x,y,0)),true)
    const n=184, rings=108
    const start = this.rocks.offset
    const boundary = shape.getSpacedPoints(n)
    for(let j=0; j<rings; ++j) {
      const v = j*tau/rings
      const t = .5-.5*cos(v)
      for(let i=0;i<n;i++){
        const p = boundary[i]
        const theta = Math.atan2(p.y,p.x)
        const aperture = 22.4*(1+.125*sin(3*theta-2.3)+.062*cos(7*theta)+.034*sin(14*theta))
        const h = aperture*(1-t)/p.length()
        let x = p.x*(h*(.88+.05*sin(v))+t), y = p.y*(h*1.08+t)
        const buttress=1.+max(0,-sin(v))*.68*t
        let z = sin(v)*(44 - y*.15)*buttress + (1-t)*2.6
        // Pinch the throat, leaving a weathered, asymmetric limestone lip.
        x += 5.4*sin(v)*cos(v) + y*.075*(1-t)
        y += 4.8*sin(v)
        const w = noise(.038*x, .022*y, .036*z) + .48*noise(.082*x,.048*y,.072*z)
        const grit = noise(x*.28,y*.19,z*.29)
        x += (.9+t*3.4)*w + (.45+1.05*t)*grit
        y += (.75+2.9*t)*noise(.048*x,.038*y,.055*z) + (.38+1.65*t)*grit
        z += sin(v)*(5.2*w+4.1*noise(.14*x,.048*y,.11*z)+2.6*grit)
        x+=24; y+=62; z-=340
        this.rocks.add(x,y,z,w,Math.exp(-t*13))
        if(t>.20 && v<Math.PI && y>0.5 && rand()<.175 && (w>-.14 || t>.96)){
          this.grow(x,y,z,2.4+rand()*4.2,rand())
        }
        if(t>.22 && v>Math.PI && y>0.5 && this.flora()<.11 && w>-.22) {
          const s=2.2+this.flora()*3.4
          this.stamp(x,y-.32*s,z,s*1.2,s,3+Math.floor(this.flora()*3))
          if(this.flora()<.032) this.pine(x,y,z,4.8+this.flora()*4.5,theta)
        }
      }
    }
    this.rocks.patch(start,n,rings,true)
  }

  // Natural limestone sky-bridge ("Tiên Kiều") spanning high between twin karst towers.
  arch(x1:number,z1:number,x2:number,z2:number,yBase:number,rise:number,radius:number) {
    const n=20, rings=32
    const start=this.rocks.offset
    const dx=x2-x1, dz=z2-z1, span=Math.hypot(dx,dz)
    const ux=dx/span, uz=dz/span
    const nx=-uz, nz=ux
    for(let j=0;j<=rings;j++){
      const t=j/rings
      const archCurve=sin(Math.PI*t)
      const cx=x1+dx*t + nx*sin(t*Math.PI*2)*radius*.18
      const cz=z1+dz*t + nz*sin(t*Math.PI*2)*radius*.18
      const cy=yBase + rise*pow(archCurve,.78)
      const slope=Math.PI*rise*.78*cos(Math.PI*t)*pow(max(.02,archCurve),-.22)/span
      const len=Math.hypot(1,slope)
      const tx=ux/len, ty=slope/len, tz=uz/len
      // Up-ish frame vector orthogonal to tangent
      const upY=1/len, upX=-tx*slope/len, upZ=-tz*slope/len
      const waist=radius*(1.45-.52*archCurve)
      for(let i=0;i<n;i++){
        const a=i*tau/n
        const ca=cos(a), sa=sin(a)
        // Flatten the top deck slightly so the cultivator can walk across the stone bridge
        const ry=waist*(sa>0 ? .62 : .92)
        const rx=waist*1.12
        const rough=1+.19*noise(cx*.06+ca,cy*.06+sa,cz*.06)+.08*noise(cx*.22,cy*.22+a,cz*.22)
        const X=cx+(nx*ca*rx + upX*sa*ry)*rough
        const Y=cy+(upY*sa*ry)*rough
        const Z=cz+(nz*ca*rx + upZ*sa*ry)*rough
        const age=noise(X*.18,Y*.12,Z*.18)
        this.rocks.add(X,Y,Z,age,0,sa>.55 && archCurve>.25 ? 1 : 0)
        if(sa>.48 && j>2 && j<rings-2 && this.flora()<.14){
          const s=1.6+this.flora()*2.6
          this.stamp(X,Y-.25*s,Z,s*1.35,s,3+Math.floor(this.flora()*3),.18)
          if(this.flora()<.09) this.pine(X,Y,Z,3.6+this.flora()*4.2,a+t*3)
        }
      }
    }
    this.rocks.patch(start,n,rings)
  }

  // Limestone towers, cut by vertically elongated channels and stepped ledges.
  // At a distance the rings simplify and massed foliage gives way to a single wash.
  peak(x:number,depth:number,r:number,height:number,lean=0,falls=0,grass=false,detailDepth=depth) {
    const rand=this.random
    const far=detailDepth>=950, mid=detailDepth>=460
    const n = grass?40:far?24:detailDepth===520?34:mid?48:64
    const rings = grass?12:far?14:detailDepth===520?20:mid?28:38
    const start=this.rocks.offset
    const offset=185*rand()
    const power=.29+rand()*(far?.21:.39)
    const inset=.22+rand()*.38
    const stepped=!grass && height>95 ? .046 : 0
    const values = (t:number, a:number):Point => {
      const vertical = .5-.5*cos(Math.PI*t)
      const apron = .15*Math.exp(-vertical*height*.24)
      const ledge = stepped*sin(vertical*10.5+offset)*(1-vertical)
      const radial = grass ? pow(1-vertical,.48) : pow(1-vertical*vertical,power)*(1-inset*vertical+apron+ledge)
      const u=cos(a)*radial, v=sin(a)*radial
      const broad=noise(offset+1.4*u,1.51*vertical,1.4*v)
      const fold=noise(offset+4.75*u,2.1*vertical,4.75*v)
      const grain=noise(11*u,7*vertical,offset+11*v)
      const g = 1 + .22*broad + .108*fold + .049*grain
      let X=x+r*(u*g + .087*sin(vertical*7+offset)+lean*(vertical-.5))
      let Z=20-depth+r*(v*g*.84+.079*sin(vertical*6+offset*2))*(grass?.48:1)
      let Y=vertical*(height+2.2) - 2.2 + min(1,vertical*9)*height*(.057*broad+.022*grain)
      if(grass) {
        // Crescent bars and sweeping valley meadows with windward banks and low pools.
        const theta=.7*sin(x*.09+depth*.16)
        const along=X-x, across=Z-20+depth+r*(.15*sin(u*4.6+offset)+.096*fold)
        X=x+along*cos(theta)-across*sin(theta)
        Z=20-depth+along*sin(theta)+across*cos(theta)
        Y=vertical*(height+.55) - .55 + vertical*height*(.32*broad+.38*fold+.15*grain)
      }
      return [X,Y,Z]
    }
    for(let j=0;j<=rings;j++) {
      const t = j/rings
      for(let i=0;i<n;i++) {
        const a=i*tau/n
        const [X,Y,Z]=values(t,a)
        const age=noise(X*.26,Y*.11,Z*.28)
        this.rocks.add(X,Y,Z,age,0,grass?1:0)
        if(grass && Y>.05 && j<rings-1 && this.flora()<.16) {
          const size=.55+1.45*this.flora()
          this.stamp(X,Y-size*.23,Z,size*2.1,size,3+Math.floor(this.flora()*3),.22)
          if(Y>.65 && this.flora()<.11) this.pine(X,Y,Z,2.1+this.flora()*3.8,a)
        }
        if(!far && i<=n/2 && Y>-.03 && j<rings-3) {
          if(grass && rand()<.09) {
            this.stamp(X,Y-.12,Z+.04,1.1+rand()*1.4,.35+rand()*.65,4)
          }else if (!grass && age>-.25 && rand()<.38) {
            this.grow(X,Y,Z,min(height*.11,2.2+r*.048)*(.65+rand()*.85),rand())
          }
        }
        if(!far && !grass && i>n/2 && Y>0 && j<rings-2 && age>-.22 && this.flora()<.18){
          const scale=min(height*.11,2.0+r*.045)
          this.stamp(X,Y-.39*scale,Z,scale*1.2,scale,3+Math.floor(this.flora()*3))
          if(this.flora()<.038) this.pine(X,Y,Z,scale*1.95,a)
        }
      }
    }
    this.rocks.patch(start,n,rings)
    if(grass){
      const boulders=min(48,Math.floor(r*.55))
      for(let i=0;i<boulders;i++){
        const [X,Y,Z]=values(.55+this.flora()*.32,this.flora()*tau)
        if(Y<-.21)continue
        const b=this.rocks.offset,s=.35+this.flora()*1.45
        for(let row=0;row<3;row++){
          for(let k=0;k<6;k++){
            const a=tau*k/6
            const q=row===2 ? 0 : s*(1.2-.44*row+.16*this.flora())
            this.rocks.add(X+q*cos(a),Y+s*(row*.38-.35),Z+.76*q*sin(a),.13)
          }
        }
        this.rocks.patch(b,6,2)
      }
    }
    if(falls) {
      const a = falls>0? .70 : Math.PI-.70
      const p = values(.66,a)
      const basin = values(.06,a)
      this.pine(p[0],p[1],p[2],5.2,a)
      // Several narrow broken silver streams, with a shared cliff lip.
      for(let k=0;k<4;k++) {
        const width=r*(k===0?.068:.01+rand()*.01)
        const anchor = this.spray.offset
        const segs=40
        for(let j=0; j<=segs; j++){
          const t=j/segs
          const reach=t*(1.72-.72*t)
          const advance=r*(.01+.135*sin(t*Math.PI))
          const X=p[0]+(basin[0]-p[0])*reach
          const Z=p[2]+(basin[2]-p[2])*reach
          const drift=sin(t*7.+k*.32)*.09+.25*t*sin(t*13+k)+.7*t*falls
          for(let i=0;i<2;i++){
            const lateral=width*((i-.5)*(.52+1.84*t*t)+drift)+(k-.6)*r*.022
            this.spray.add(X+advance*cos(a)-lateral*sin(a),p[1]*(1-t*t),Z+advance*sin(a)+lateral*cos(a),i,t,k)
          }
          if(j) this.spray.strip(anchor+(j-1)*2,2,false)
        }
      }
    }
  }
}

