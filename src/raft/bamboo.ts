import { Weave, tau } from './weave'

/** Each culm has a slightly different taper, rise and distance between
 * nodes. The darker end faces are recessed within a cut straw rim. */
export function bamboo() {
  const hull = new Weave()
  for (let i=0; i<9; i++) {
    const z = (i-4)*.154
    const left = -2.82 + .088*Math.sin(4.3*i) + .019*Math.abs(i-4)
    const right = 2.87 + .115*Math.cos(3.2*i) - .034*Math.abs(i-4)
    const dye = [0xb2763a,0x997344,0xb59155,0x81522e,0x976b3c][i%5]
    const rise = (x:number) => .036+.11*Math.pow(x/2.9,6)+.006*Math.sin(i)
    const radius = (x:number) => .077+.006*Math.cos(i*3.1)+.002*x
    hull.surface(12, 18, true, (s,t) => {
      const x = left + (right-left)*t
      const r = radius(x)
      const nx = Math.cos(tau*s)
      const footShadow = Math.exp(-x*x*2-z*z*6)
      const grain = .88+.12*Math.sin(i*84+s*27.5)
      return [x,rise(x)+r*nx,z+r*Math.sin(tau*s),dye,grain*(.51+.49*nx)*(1-.76*footShadow)]
    })
    for (const x of [left,right]) {
      const r = radius(x)
      const y = rise(x)
      hull.surface(12,3,true,(s,_,j) => {
        const radius = [r,.76*r,.74*r,0][j]
        return [x-(j>1?.032*Math.sign(x):0),y+radius*Math.cos(tau*s),z+radius*Math.sin(tau*s),j<2 ? 0xe0ad64 : 0x281b12]
      })
    }
    for (let x=left+.12+(i*.18)%.45; x<right-.08; x+=.6+.06*Math.sin(i*9)) {
      const y = rise(x), r = radius(x)
      hull.tube([x-.018,y,z],[x,y,z],r+.004,0x55391d)
      hull.tube([x,y,z],[x+.025,y,z],r+.009,0xc39556,.16,r)
    }
  }

  for (const x of [-2.17,-.91,.88,2.19]) {
    const y = .148+.11*Math.pow(x/2.9,6)
    hull.tube([x,y,-.74],[x,y,.74],.044,0x785129)
    hull.bead([x,y,.74],[.045,.045,.009],0xb08c50)
    hull.bead([x,y,-.74],[.045,.045,.009],0xb08c50)
    for (const z of [-.62,-.31,0,.31,.62]) {
      for (const side of [-1,1]) {
        const dx = .1*side, dz = .048*side
        hull.tube([x-dx,y-.065,z-dz],[x,y+.05,z+dz],.023,0x362115)
        hull.tube([x,y+.05,z+dz],[x+dx,y-.065,z-dz],.022,0x372010)
        if (Math.abs(z)>.5) hull.tube([x+dx,y-.063,z+Math.sign(z)*.018],[x+dx,.005,z+Math.sign(z)*.114],.023,0x2c1a10)
      }
    }
  }
  return hull.finish()
}
