import * as T from 'three'
import type { Uniforms } from '../shared'
import { forest, pigment, seeded } from './paint'
import { Terrain } from './terrain'
import { ancientPines } from './pine'
import * as wash from './wash'

export function createLand(scene:T.Scene,u:Uniforms,camera:T.PerspectiveCamera):()=>void {
  const uniforms={...u, pigmentMap:{value:pigment()}, atlas:{value:forest()}}
  const base={vertexShader:wash.vertex,uniforms}
  const limestone=new T.TextureLoader().load('/limestone.png')
  limestone.wrapS=limestone.wrapT=T.RepeatWrapping
  limestone.anisotropy=4
  const rock = new T.ShaderMaterial({...base,uniforms:{...uniforms,limestone:{value:limestone}},
    fragmentShader:wash.stone})
  const pine = new T.ShaderMaterial({...base,defines:{FOLIAGE:1},fragmentShader:wash.leaves,side:T.DoubleSide})
  const canopy = new T.ShaderMaterial({...base,defines:{PINE:1},fragmentShader:wash.pines,side:T.DoubleSide})
  const silk = new T.ShaderMaterial({...base,fragmentShader:wash.falls,
    side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true})
  const levels:{geometry:T.BufferGeometry, full:number, coarse:number, cutoff:number}[]=[]
  function batch(name:string, land:Terrain, cutoff=1){
    const group = new T.Group()
    group.name = name
    const geometry=land.rocks.geometry(true)
    levels.push({geometry,full:land.rocks.index.length,coarse:land.rocks.coarse.length,cutoff})
    const hills=new T.Mesh(geometry,rock)
    hills.userData.solid=true
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
    group.add(hills)
    for(const [plants,material] of [[land.trees,pine],[land.pines,canopy]] as const){
      if(!plants.offset)continue
      const geometry=plants.geometry()
      levels.push({geometry,full:plants.index.length,coarse:plants.coarse.length,cutoff:Math.max(1,cutoff)})
      group.add(new T.Mesh(geometry,material))
    }
    if(land.spray.offset) group.add(new T.Mesh(land.spray.geometry(),silk))
    scene.add(group)
    return group
  }

  const random=seeded(19219)
  const eye=new Terrain(random)
  eye.mountain()
  batch('Núi Mắt Thần · Phja Piót',eye,0)

  // Real Bản Danh / Nặm Trá valley layout (22.7742°N, 106.3177°E):
  // conical sister peak on the west bend, soaring east wall and open saddle.
  const westBank=new Terrain(random),eastBank=new Terrain(random)
  for (const [x,d,w,h,lean,fall] of [
    [-118,335,54,116,-.18],[-188,405,76,164,.06],[-258,348,68,182,.26,1],
    [-154,286,44,78,-.24],[-226,268,54,122,.22],[-315,252,82,192,.18],
    [-86,472,62,148,-.18],[-198,492,74,212,-.14],[-326,462,94,246,.19],
    [138,448,48,96,-.09],[196,418,60,124,-.26],[218,318,64,154,-.12],
    [276,338,78,224,.25,-1],[158,332,42,56,-.38],[342,296,88,248,.16],
    [-56,378,28,44,.18],[112,374,30,48,.14]
  ]) (x<0?westBank:eastBank).peak(x+Math.sign(x)*Math.min(48,Math.max(0,235-Math.abs(x))*.42),d,w,h,lean,fall)

  // Sweeping emerald-gold meadow peninsulas & mirror islets across Nặm Trá lake.
  for (const [x,d,w,h] of [
    [12,146,24,1.65],[-84,132,40,2.4],[-186,204,52,3.9],
    [-144,226,60,3.3],[-90,240,54,2.8],[-42,250,44,2.2],[-6,258,28,1.6],
    [62,270,44,2.2],[114,255,58,3.2],[172,240,64,3.9],[228,224,56,4.5],[86,306,36,1.9]
  ]) (x<0?westBank:eastBank).peak(x,d,w,h,.11,0,true)
  batch('Bờ tây Nặm Trá',westBank)
  batch('Bờ đông Nặm Trá',eastBank)

  // Swingverse-inspired vertical districts: soaring tower-karst canyons & walkable stone sky-bridges.
  const westCanyon=new Terrain(random)
  for (const [x,d,w,h,lean,fall] of [
    [-392,382,68,252,-.14],[-512,412,76,298,.16,1],[-432,542,74,278,-.19],
    [-568,578,84,334,.12],[-368,642,66,232,.21],[-488,262,68,216,-.16]
  ]) westCanyon.peak(x,d,w,h,lean,fall,false,460)
  westCanyon.arch(-392,-362,-512,-392,144,38,9.6)
  westCanyon.arch(-432,-522,-568,-558,180,44,10.6)
  batch('Thiên Trụ Lâm · Hẻm tháp tây',westCanyon,1)

  const eastSummit=new Terrain(random)
  for (const [x,d,w,h,lean,fall] of [
    [388,392,76,238,.15],[516,432,86,320,-.18,-1],[456,568,96,368,.09],
    [592,542,84,292,-.14],[362,598,68,226,.18],[486,268,72,214,-.12]
  ]) eastSummit.peak(x,d,w,h,lean,fall,false,460)
  eastSummit.arch(456,-548,592,-522,206,46,11.2)
  batch('Vân Đỉnh Sơn · Quần phong đông',eastSummit,1)

  // Distant shan-shui horizon layers out to 2.2 km.
  const r=seeded(502)
  for(const d of [960,1420,2080]){
    const distant = new Terrain(random)
    let x=-d*1.36
    while(x<1.42*d) {
      const radius=d*(.044+r()*.072)
      const h=d*(.082+.096*r()+.16*Math.min(.9,Math.abs(x)/d))
      if(x+radius<.018*d || x-radius>.095*d) {
        distant.peak(x,d+r()*95,radius,h,r()*.7-.35,0,false,1000)
      }
      x+=radius*(.7+r())
    }
    batch('Non xa',distant,2)
  }

  // Outer foreground gorge cliffs frame the classic raft composition and open wide when exploring.
  const cliffs=[-1,1].map(side=>{
    const cliff=new Terrain(random)
    const west=side<0
    cliff.peak(0,148,44,west?122:108,.26*side,west ? 1 : 0)
    cliff.peak(side*28,176,46,west?148:158,.13*side)
    cliff.peak(-side*24,132,28,west?56:68,-.12*side,west ? 0 : -1)
    cliff.peak(-side*22,114,30,18,-.21*side)
    cliff.peak(-side*42,118,18,2.2,0,0,true)
    return batch(west?'Vách tây':'Vách đông',cliff)
  })

  // North of Phja Piót opens the hidden grassy pasture of Bản Danh; low central saddle keeps Thiên Nhãn clear.
  const north=new Terrain(random)
  for(const [x,z,radius,height,lean] of [
    [-48,-435,42,64,-.28],[98,-442,38,58,.24],[145,-495,46,96,.24],
    [-22,-520,38,32,-.14],[178,-555,62,128,.22],[-148,-575,68,142,-.24],
    [12,-675,58,36,.22],[185,-685,78,136,-.28],[310,-645,76,208,.24],
    [420,-605,84,256,.09],[-295,-625,86,184,-.09],[-415,-565,76,228,.24]
  ]) north.peak(x,20-z,radius,height,lean,0,false,520)
  for(const [x,d,w,h] of [
    [-12,485,84,3.4],[68,535,66,2.9],[-95,545,74,3.8],[24,615,92,4.2]
  ]) north.peak(x,d,w,h,.18,0,true,520)
  batch('Thung lũng Bản Danh sau núi',north)

  // Tile the outer basin in 8 angular sectors around (0, -340) for fast spatial culling.
  const rim=seeded(35291)
  for(let sector=0;sector<8;sector++){
    const foothills=new Terrain(random),range=new Terrain(random)
    for(const [band,count] of [[0,5],[1,4],[2,5],[3,4]]) {
      for(let j=0;j<count;j++){
        const a=-2.35+.588*(sector+(j+.12+.72*rim())/count)
        const radius=[480,690,980,1380][band]+rim()*85
        const x=radius*Math.sin(a)
        const z=-340+(radius+90)*Math.cos(a)
        // Keep central sightline corridor behind Thiên Nhãn open
        if(z<-380 && Math.abs(x-24)<95) continue
        const size=radius*(.084+.112*rim())
        const height=radius*(.14+.21*rim())
        const lean=rim()*.52-.26
        if(band===0) {
          foothills.peak(x,20-z,size,height,lean,0,false,520)
          if(rim()>.46) foothills.peak(x*.84,360-(z+340)*.82,size*.82,2.4+rim()*3.6,lean,0,true,520)
        } else range.peak(x,20-z,size,height,lean,0,false,1000)
      }
    }
    batch('Chân núi vòng ngoài',foothills,2)
    batch('Rặng đá vôi chân trời',range,3)
  }

  // Southern lake reaches & island archipelagos behind the starting raft.
  const southIslands=new Terrain(random)
  for(const [x,z,size,h] of [
    [-165,25,54,92],[158,42,64,126],[118,95,44,68],[-112,105,38,58],
    [-82,78,46,2.8],[74,112,48,2.4],[38,108,26,3.8],[18,86,18,1.4],
    [-48,165,42,74],[-156,178,64,138],[172,186,68,148],[0,265,78,165],
    [-210,-55,42,2.6],[215,-72,54,3.2]
  ]) southIslands.peak(x,20-z,size,h,.21,0,h<6,520)
  batch('Nam Giang · Bãi cỏ phía nam',southIslands)

  const positionTrees=ancientPines(scene,u,camera)
  let previous=-1
  return ()=>{
    positionTrees()
    const quality=u.quality.value
    if(previous!==quality){
      for(const {geometry,full,coarse,cutoff} of levels){
        if(quality<cutoff) geometry.setDrawRange(full,coarse)
        else geometry.setDrawRange(0,full)
      }
      previous=quality
    }
    const edge = T.MathUtils.lerp(48+Math.max(.43,u.aspect.value)*44,178,u.explore.value)
    cliffs[0].position.x=-edge
    cliffs[1].position.x=edge
  }
}

