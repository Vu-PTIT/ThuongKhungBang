import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three'

export const tau = 2 * Math.PI
export type Vec = [number, number, number]
/** Rest position, dye in sRGB, pigment value, distance down the cloth,
 * motion group (0 rigid, 1 tunic, 2 hair, 3 scarf), thread reflectivity. */
type Stitch = [number, number, number, number, number?, number?, number?, number?]

/** Join parametric surfaces in one indexed draw. Adjacent rings share
 * vertices, including the seam, so highlights wrap around each fold. */
export class Weave {
  private vertices: number[] = []
  private dyes: number[] = []
  private indices: number[] = []
  private silk: number[] = []
  private color = new Color()

  surface(columns: number, rows: number, closed: boolean, sample: (s:number, t:number, j:number) => Stitch) {
    const first = this.vertices.length / 3
    const stride = closed ? columns : columns + 1
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i < stride; i++) {
        const [x, y, z, dye, value = 1, distance = 0, group = 0, gold = 0] = sample(i / columns, j / rows, j)
        this.vertices.push(x, y, z)
        this.color.setHex(dye).multiplyScalar(value)
        this.dyes.push(this.color.r, this.color.g, this.color.b)
        this.silk.push(distance, group, gold)
        if (j === rows || i === columns) continue
        const a = first + j * stride + i
        const b = first + j * stride + (i + 1) % stride
        this.indices.push(a, b, b + stride, a, b + stride, a + stride)
      }
    }
  }

  bead([x, y, z]: Vec, [rx, ry, rz]: Vec, color:number, gold=0, group=0) {
    this.surface(16, 10, true, (s,t) => {
      const r = Math.sin(Math.PI*t)
      return [x+rx*r*Math.sin(tau*s), y+ry*Math.cos(Math.PI*t), z+rz*r*Math.cos(tau*s), color, 1, 0, group, gold]
    })
  }

  tube(start:Vec, end:Vec, radius:number, color:number, gold=0, endRadius=radius) {
    const a = new Vector3(...start), b = new Vector3(...end)
    const axis = b.clone().sub(a).normalize()
    const u = new Vector3(0,1,0)
    if (Math.abs(axis.y) > .95) u.set(1,0,0)
    u.cross(axis).normalize()
    const v = u.clone().cross(axis)
    const p = new Vector3()
    this.surface(9,1,true,(s,t) => {
      const r = t ? endRadius : radius
      p.copy(t ? b : a).addScaledVector(u,r*Math.cos(s*tau)).addScaledVector(v,r*Math.sin(s*tau))
      return [p.x,p.y,p.z,color,1,0,0,gold]
    })
  }

  finish() {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(this.vertices,3))
    geometry.setAttribute('dye', new Float32BufferAttribute(this.dyes,3))
    geometry.setAttribute('silk', new Float32BufferAttribute(this.silk,3))
    geometry.setIndex(this.indices)
    geometry.computeVertexNormals()
    return geometry
  }
}
