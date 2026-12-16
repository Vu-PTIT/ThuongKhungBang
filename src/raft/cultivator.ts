import { tau, Weave } from './weave'
import { portrait } from './portrait'

const soot = 0x16151e, silk = 0xfff3d3, blue = 0x14404a
const brass = 0xd79b42, red = 0xc72f15
type Ring = [y:number, rx:number, rz:number, x?:number, z?:number]

export function cultivator() {
  const loom = new Weave()

  // A closed loft through the garment pattern, with the back seam at s=0.
  function garment(pattern: Ring[], fabric:number, pleats=0, cuff=false) {
    loom.surface(48, pattern.length-1, true, (s,t,j) => {
      const [y,rx,rz,x=0,z=0] = pattern[j]
      const a = tau*s
      const drape = cuff ? t : Math.max(0,1-y/1.25)
      const ribs = .6*Math.sin(a*8+t*4)+.4*Math.sin(a*13-t*7)
      const crinkle = .25+drape*.75
      const fold = 1+pleats*ribs*crinkle
      const side = Math.sin(a)
      const depth = Math.cos(a)
      const rear = depth>.897 && !cuff
      const hem = j===pattern.length-3
      const edging = pleats>0 && (hem || (!cuff && depth>.844 && depth<.89))
      const lining = pleats>0 && (j>=pattern.length-2 || (rear && y<1.27) || (cuff && depth<-.16))
      const dye = edging ? brass : lining ? blue : fabric
      const shade = cuff ? .74+.23*Math.abs(side) : .96
      const highlight = (.72+side*.18+ribs*pleats*2.95)*(1-.34*drape)*shade
      return [
        x+rx*fold*side, y+pleats*drape*(ribs*.34-.7*side),
        z+rz*fold*depth, dye, highlight, drape, pleats ? 1 : 0, edging ? 1 : 0
      ]
    })
  }

  // Slippers, ink underdress and the pale pleated overcoat.
  for (const side of [-1,1]) loom.bead([.135*side,.048,.03*side],[.093,.056,.16],soot,0,4)
  garment([[1.37,.15,.115],[1.09,.181,.114],[.64,.18,.133,-.025], [.06,.227,.147,-.117,.05],[.04,.223,.144,-.117,.05]],0x102730)
  garment([
    [2.013,.09,.088],[1.95,.129,.119],[1.88,.266,.14],[1.81,.278,.161],
    [1.64,.216,.146],[1.39,.164,.127],[1.275,.16,.12],[1.19,.192,.134],
    [1,.219,.169,-.01],[.79,.248,.191,-.022],[.52,.305,.22,-.062,.02],
    [.345,.387,.27,-.104,.03],[.22,.463,.293,-.162,.052],
    [.182,.476,.298,-.171,.06],[.154,.49,.301,-.18,.068],
    [.091,.515,.306,-.192,.072],[.084,.5,.29,-.192,.072],
  ],silk,.124)

  // Hands tucked together in front; the weight of each wide cuff
  // pulls its lower edge down past the waist.
  for (const side of [-1,1]) {
    const l = side<0 ? 1.16 : 1
    garment([
      [1.922,.04,.062,side*.192],[1.87,.116,.129,side*.227],
      [1.73,.129,.148,side*.248],[1.555,.126,.157,side*.269,-.006],
      [1.412,.135,.183,side*.284,-.028],[1.28,.158,.207,side*.268,-.048],
      [1.143,.172,.212,side*.26-.022,-.042],[1,.194,.2,side*.27-.056,-.022],
      [.89,.206,.169,side*.294*l-.089,.004],[.829,.205,.144,side*.302*l-.124,.012],
      [.805,.204,.137,side*.307*l-.131,.018],[.734,.186,.11,side*.317*l-.16,.025],
      [.728,.185,.102,side*.317*l-.16,.022],[.746,0,0,side*.317*l-.16,.022],
    ],silk,.114,true)
    // Crossed lapels with gold passementerie.
    loom.surface(10,18,false,(s,t)=>{
      const x=side*(.098-.214*t+(s-.5)*.072)
      const y=1.946-.484*t
      const z=-.126-.067*Math.sin(t*Math.PI)-.009*side+.013*(x/.155)**2
      const edge=s===.1 || s===.9
      return [x,y,z,edge ? brass : blue, .9,0,0,edge ? .76 : 0]
    })
    // Folded forearms vanish inside the opposite cuff.
    loom.surface(24,16,true,(s,t)=>{
      const a=s*tau
      const r=(.108+.024*t+.009*Math.sin(20*t+3*a))*Math.min(1,16*(1-t))
      const end=t>.68
      const trim=t===.75 || t===.875
      return [
        side*(.292-.352*t)+.025*side*Math.sin(a),
        1.408+.113*t+side*.02+r*Math.cos(a),
        -.094-(.159+.033*side)*Math.sin(t*1.65)+r*Math.sin(a),
        trim ? brass : end ? silk : blue,.75+.19*Math.sin(a+16*t),0,0,trim ? .58 : 0
      ]
    })
  }

  // Sash and gilded clasp.
  garment([[1.414,.179,.145],[1.35,.189,.145],[1.274,.182,.145],[1.234,.195,.154]],blue)
  garment([[1.332,.191,.151],[1.29,.193,.155]],red)
  loom.bead([.093,1.301,.14],[.057,.06,.024],brass,1)
  loom.bead([.093,1.301,.162],[.03,.032,.011],0x27786b)

  // Narrow trailing silk panels. The grain, gold braid and embroidered
  // lozenges share the same rest coordinates as the folds.
  for (const side of [-1,1]) {
    loom.surface(12,72,false,(s,t) => {
      const v = (s-.5)*2
      const braid = Math.abs(v)>.77 && Math.abs(v)<1
      const knot = Math.abs(Math.abs((t*6)%1-.5)+Math.abs(v)*.42-.26)<.052
      const gold = braid || (knot && t>.54)
      return [
        side*(.124+.048*t)-(.39-.16*side)*t*t + v*(.041+.041*t),
        1.277-1.137*t+.042*Math.abs(v)*t, .14+.3*t + .034*Math.sin(8*t+v*3)*t,
        gold ? brass : blue, .8+.25*Math.sin(v*4+t*6), t, 1, gold ? .85 : 0
      ]
    })
  }

  // Neck, hair swept up to a bun, its coronet and a horizontal pin.
  portrait(loom)
  loom.bead([.012,2.336,.057],[.083,.116,.084],soot)
  loom.bead([.012,2.321,.048],[.098,.031,.1],brass,1)
  loom.tube([-.195,2.374,.064],[.17,2.343,.064],.012,brass,1,.004)
  loom.bead([-.18,2.374,.064],[.034,.022,.028],brass,1)
  garment([[2.018,.103,.112],[1.966,.141,.143],[1.904,.231,.155]],blue)
  garment([[1.985,.122,.144],[1.954,.171,.158],[1.917,.219,.172]],red)

  // Cross sections of the falling hair fan into independent dark locks.
  for(let i=0; i<11; i++) {
    const f = (i-5)/5
    const curl = Math.sin(4.74*i)
    const length = 1.35-.46*f*f+.12*curl
    loom.surface(6,24,true,(s,t) => {
      const w = Math.pow(1-t,.63)
      const r = .036*w*(1+.29*Math.cos(7*t+i))
      return [
        .01+f*(.088+.079*t)-.56*t*t-.19*t*curl+.09*Math.sin(7*t+i*.28)*t+r*Math.sin(tau*s),
        2.228-t*length + .07*curl*t,
        .1+.13*Math.sin(Math.min(t*6,Math.PI*.5))+.22*t*t+.045*Math.cos(4*t+i)*t+r*Math.cos(tau*s),
        i%3===0 ? 0x262335 : soot, .86+.3*Math.cos(11*t+i),t,2
      ]
    })
  }

  // Two tails of a vermilion scarf tied under the hair.
  for(const lower of [0,1]) {
    loom.surface(10,48,false,(s,t) => {
      const v = s*2-1
      const phase = 8.1*t+lower*1.37
      const width = (.072-.033*lower)*(1-.35*t)*(1-.83*Math.pow(t,10))
      const gilded = !lower && s===.9
      return [
        -.085-(2.05-.55*lower)*t+.028*v*t,
        1.96-(.24+.34*lower)*t-.17*Math.sin(phase)*Math.min(1,3*t)+width*v*(.65+.35*Math.cos(t*8.65)),
        .158+.193*t+.13*Math.sin(6*t)*t + width*v*Math.sin(t*4.65),
        gilded ? brass : lower ? 0xed5421 : 0xe23114, 1.05+.46*Math.sin(phase+v*2),t,3,gilded ? .56 : 0
      ]
    })
  }
  return loom.finish()
}
