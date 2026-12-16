import * as T from 'three'
import type { Uniforms } from '../shared'
import { seeded } from './paint'

type Limb = [number,number,number]

// Gnarled branches are painted once into pigment masks. Red carries the
// mineral wash, green the gilding. Needles grow on individual jointed twigs.
function paintPine(west:boolean) {
  const r=seeded(west?792:113)
  const canvas=document.createElement('canvas')
  canvas.width=1280;canvas.height=740
  const c=canvas.getContext('2d')!
  function line(x:number,y:number,X:number,Y:number,width:number,colour:string) {
    c.strokeStyle=colour;c.lineWidth=width
    c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()
  }
  function limb(...pts:Limb[]) {
    const path=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))).getPoints(pts.length*9)
    for(let i=1;i<path.length;i++){
      const {x,y,z}=path[i], a=path[i-1]
      const w=Math.max(.7,z)
      line(a.x,a.y,x,y,w*(.93+r()*.19),'#0a0000')
      for(let k=0;k<9;k++) {
        const dy=(r()-.5)*w
        line(a.x-2,a.y+dy,x+r()*5,y+dy+r()*4,r()*3,k===0&&r()>.54?'#844700':'#330000')
      }
      if(r()>.32)line(a.x,a.y+w*.45,x,y+w*.45,1+r()*2,'#b16c00')
    }
  }
  function fan(x:number,y:number,w:number) {
    for(let i=0;i<11;i++){
      const u=r()*2-1
      const ty=y-w*(.08+r()*.28)*(1-u*u)
      const tx=x+w*u*.69
      line(x,y+12,tx,ty,1+r()*4,'#1b0000')
      const red=28+Math.floor(r()*78)
      const leaf='rgb('+red+',0,0)'
      for(let j=0;j<15;j++){
        const a=(r()-.5)*Math.PI
        const X=tx+Math.sin(a)*w*.21, Y=ty-r()*w*.12
        line(tx,ty,X,Y,2+r()*4,'#100000')
        for(let k=-4;k<=4;k++){
          const b=k*.36+a*.62
          const d=(.06+r()*.15)*w
          const ex=X+Math.sin(b)*d,ey=Y-Math.cos(b)*d
          line(X,Y,ex,ey,1+r()*3,r()>.97?'#e48b00':r()>.58?leaf:'#190000')
          if(r()>.935)c.fillRect(ex,ey,4,3)
        }
      }
    }
  }
  function sprig(x:number,y:number,X:number,Y:number,w:number) {
    const sign=Math.sign(X-x)
    limb([x,y,w*.092],[x+sign*w*.11,y-13,w*.075],[X-sign*w*.15,Y+31,w*.04],[X,Y,1])
    fan(X,Y,w)
  }
  if(west) {
    limb([-38,505,122],[122,461,95],[217,422,87],[327,437,71],[444,379,61],
      [539,367,52],[661,297,40],[801,324,29],[930,305,19],[1025,327,13],[1138,300,3])
    limb([309,421,56],[424,318,38],[446,265,31],[573,193,18],[681,187,8],[788,119,1])
    limb([203,423,44],[318,491,29],[395,482,21],[499,513,13],[619,488,8],[742,429,1])
    limb([902,311,17],[951,377,11],[1060,396,5],[1148,451,1])
    limb([-22,626,31],[99,576,20],[155,591,11],[263,534,3])
    for(const p of [[46,437,118,296,152],[119,420,303,362,132],[415,316,349,210,122],
      [465,253,589,145,157],[613,195,722,129,127],[541,360,657,281,107],
      [726,313,851,211,139],[904,310,1011,264,103],[1034,322,1155,289,100],
      [403,489,539,467,108],[595,494,730,431,125],[965,383,1068,377,78],[123,593,245,550,106]]){
      sprig(p[0],p[1],p[2],p[3],p[4])
    }
  } else {
    limb([-17,704,134],[148,591,112],[289,570,94],[369,418,66],[512,329,55],[657,341,34],[767,308,24],[914,373,13],[1171,394,1])
    limb([359,447,58],[366,310,37],[475,198,21],[625,178,12],[725,128,3])
    limb([135,609,53],[333,516,32],[541,498,25],[633,537,20],[740,500,8],[955,533,1])
    for(const p of [[101,619,159,456,176],[354,409,262,335,144],[400,276,424,165,150],[601,191,675,132,121],
      [578,336,738,273,175],[798,328,920,344,130],[972,380,1124,356,107],[587,513,665,462,109],[755,510,879,472,130]]){
      sprig(p[0],p[1],p[2],p[3],p[4])
    }
  }
  return new T.CanvasTexture(canvas)
}

export function ancientPines(scene:T.Scene,u:Uniforms,camera:T.PerspectiveCamera){
  const trees=[true,false].map(west=>{
    const mat=new T.ShaderMaterial({
      uniforms:{...u,branch:{value:paintPine(west)}},side:T.DoubleSide,
      transparent:true,depthWrite:false,forceSinglePass:true,
      vertexShader:`
      uniform float time,wind;
      varying vec2 v;
      void main(){
        v=uv;
        vec3 p=position;
        p.y+=wind*v.x*v.x*(.008*sin(2.7*time+v.y*5.)+.012*cos(1.6*time+v.x*5.));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
      fragmentShader:`
      uniform sampler2D branch;
      uniform vec3 ink,stone,moss,gold;
      uniform float gild,explore;
      varying vec2 v;
      void main(){
        vec4 foliage=texture2D(branch,v);
        if(foliage.a<.35) discard;
        vec3 c=mix(ink*.32,stone,.08+foliage.r);
        c+=moss*pow(foliage.r,2.)*.26+gold*foliage.g*(.68+gild);
        gl_FragColor=vec4(c,1.-smoothstep(0.,.35,explore));
      }`
    })
    const obj=new T.Mesh(new T.PlaneGeometry(1,1,26,6),mat)
    scene.add(obj)
    return obj
  })
  return ()=>{
    const aspect=u.aspect.value
    for(const [i,obj] of trees.entries()){
      obj.visible=u.explore.value<.35
      if(!obj.visible)continue
      const y=i===0?.212:.666
      const distance=28
      const h=distance*2*Math.tan(T.MathUtils.degToRad(camera.getEffectiveFOV()*.5))
      const width=h*Math.min(i===0?.364:.256,aspect*(i===0?.25:.21))
      obj.scale.set((i===0?1:-1)*width,width*740/1280,1)
      obj.position.set((i===0?-1:1)*(.5*h*aspect-width*.35),(.5-y)*h,-distance)
        .applyQuaternion(camera.quaternion).add(camera.position)
      obj.quaternion.copy(camera.quaternion)
    }
  }
}

