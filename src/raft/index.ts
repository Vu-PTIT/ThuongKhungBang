import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, Group, MathUtils, Mesh, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector3 } from 'three'
import type { Uniforms } from '../shared'
import { bamboo } from './bamboo'
import { cultivator } from './cultivator'

export const RAFT_POS = new Vector3(0, .114, -8)
export const RAFT_YAW = -.1

/** Drag acts first on the windward shoulder. The remaining sections
 * follow their neighbour with inertia. The waves persist for a moment
 * after the gust falls away, including during the ceremony. */
class Breeze {
  readonly bends = Array.from({length: 12},()=>new Vector2())
  private rates = this.bends.map(()=>new Vector2())
  private lastTime = -1
  update(t:number, strength:number) {
    let remaining = this.lastTime<0 ? .1 : Math.min(.12, Math.max(0, t-this.lastTime))
    this.lastTime = t
    const x = strength*(.73+.23*Math.sin(1.71*t)+.187*Math.sin(3.92*t))
    const y = strength*(.48*Math.sin(2.66*t)+.31*Math.sin(5.51*t))
    while (remaining>0) {
      const dt = Math.min(remaining,1/90)
      for(let i=0;i<this.bends.length;i++) {
        const p = this.bends[i], v = this.rates[i], source = this.bends[i-1]
        const k = 26-i*.64
        v.x += dt*(k*k*((source?.x ?? x)-p.x)-1.48*k*v.x)
        v.y += dt*(k*k*((source?.y ?? y)-p.y)-1.48*k*v.y)
        p.addScaledVector(v,dt)
      }
      remaining-=dt
    }
  }
}

const deckVertexShader = `
attribute vec3 dye;
attribute vec3 silk;
varying vec3 vDye, vNormal, vPosition, vView;
varying float vThread;
void main() {
  vPosition = position;
  vView = cameraPosition - (modelMatrix * vec4(position,1.)).xyz;
  vDye = dye;
  vThread = silk.z;
  vNormal = mat3(modelMatrix)*normal;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
}`

const actorVertexShader = `
attribute vec3 dye;
attribute vec3 silk;
uniform vec2 bends[12];
uniform float gait, stride, trail;
varying vec3 vDye, vNormal, vPosition, vView;
varying float vThread;
void main() {
  vec3 p = position;
  float h = silk.x;
  if (silk.y > 3.5) {
    float side = p.x < 0. ? -1. : 1.;
    float ph = stride + (side < 0. ? 3.14159265 : 0.);
    float lift = max(0., sin(ph));
    p.z += cos(ph) * .22 * gait;
    p.y += pow(lift, .85) * .095 * gait + (p.z - .03 * side) * .18 * lift * gait;
  } else {
    if (p.y < .76 && silk.y < 1.5) {
      float leg = smoothstep(.76, .06, p.y);
      float cx = -.15 * leg;
      float sb = clamp((p.x - cx) / .16, -1., 1.);
      float liftR = max(0., sin(stride)) * max(0., sb);
      float liftL = max(0., -sin(stride)) * max(0., -sb);
      p.z += (sb * cos(stride) * .185 * gait + h * h * .16 * trail) * leg;
      p.y += (liftR + liftL) * .055 * leg * gait;
    } else if (silk.y < 1.5 && p.y >= .72 && abs(p.x) > .14) {
      float arm = smoothstep(1.85, .85, p.y) * smoothstep(.14, .28, abs(p.x));
      p.z -= sign(p.x) * cos(stride) * .055 * arm * gait;
      p.y += .018 * sin(stride * 2.) * arm * gait;
    }
    if (silk.y > .5) {
      float link = min(10.999, 11.*h);
      int index = int(link);
      vec2 b = mix(bends[index],bends[index+1],fract(link));
      float drag = b.x-.7;
      // Weight the skirt hem heavily, then loosen the hair and scarf.
      if (silk.y < 1.5) {
        p.xz += h*h*vec2(-.143*drag,.072*b.y + .14*trail);
        p.y += h*h*(.021*drag+.019*b.y + .035*trail);
      } else if (silk.y < 2.5) {
        p.x += h*h*(-.289*drag+.082*b.y);
        p.yz += h*h*vec2(.15*drag + .1*trail,.115*b.y + .34*trail + .04*sin(stride*2. - h*4.)*gait);
      } else {
        p.xy += h*vec2(-.24*drag + .68*trail, .34*b.y+.37*drag + .05*sin(stride*2. - h*5.)*gait);
        p.z += h*(.138*b.y + .88*trail);
      }
    }
  }
  vPosition = position;
  vView = cameraPosition - (modelMatrix * vec4(p,1.)).xyz;
  vDye = dye;
  vThread = silk.z;
  vNormal = mat3(modelMatrix)*normal;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
}`

const fragmentShader = `
varying vec3 vDye, vNormal, vPosition, vView;
varying float vThread;
uniform vec3 gold, light, water;
uniform float flare, gild, abyss;
void main(){
  vec3 n = normalize(vNormal + vec3(0.,0.,.0001));
  vec3 view = normalize(vView);
  if(dot(n,view)<0.) n=-n;
  float rim = pow(max(0.,1.-dot(n,view)),3.);
  float lit = max(0.,dot(n,normalize(vec3(-.58,.75,.19))));
  float fiber = 187.*vPosition.x+4.1*sin(13.*vPosition.y);
  float weave = 1.+.08*sin(fiber)*(1.-smoothstep(.5,3.,fwidth(fiber)))*step(.5,vPosition.y)*(1.-smoothstep(1.89,2.01,vPosition.y));
  vec3 shade = vec3(.36,.4,.46)+water*.17 + vec3(.19,.15,.1)*max(0.,-n.z);
  vec3 hue = mix(vec3(1.),light,.31);
  vec3 color = vDye*weave*(shade+lit*hue*.64+flare*.21);
  color *= 1.-.69*abyss;
  color += rim*lit*gold*(.062+.19*gild+.16*flare);
  float shine = .45+.55*pow(abs(n.y),4.);
  color = mix(color,gold*(.39+gild*.4+shine*.69+flare),vThread);
  gl_FragColor = vec4(color,1.);
}`

function contactShadow() {
  const mat = new ShaderMaterial({
    transparent:true, depthWrite:false,
    vertexShader:`
      varying vec2 vUV;
      void main(){
        vUV=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 vUV;
      void main() {
        float d=length(max(abs(vUV)-vec2(.74,.29),0.)*vec2(4.,1.42));
        float alpha = (1.-smoothstep(.08,1.,d))*.54;
        gl_FragColor=vec4(.005,.009,.012,alpha);
      }`
  })
  const shade = new Mesh(new PlaneGeometry(6.8,2.76),mat)
  shade.rotation.x=-Math.PI/2
  shade.position.y=.012
  shade.name='Raft · water contact'
  return shade
}

function airHalo(u: Uniforms, airAlpha: {value: number}) {
  const mat = new ShaderMaterial({
    transparent:true, depthWrite:false, side:DoubleSide,
    uniforms:{...u, airAlpha},
    vertexShader:`
      varying vec2 vUV;
      void main(){
        vUV = uv*2.-1.;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 vUV;
      uniform vec3 gold, light, water;
      uniform float time, energy, gild, night, airAlpha;
      void main(){
        float r = length(vUV);
        if(r > 1. || airAlpha < .004) discard;
        float a = atan(vUV.y, vUV.x);
        float swirl = .5 + .5*sin(a*3. - time*1.4 + r*6.);
        float swirl2 = .5 + .5*sin(a*5. + time*1.9 - r*8.);
        float inner = exp(-pow((r - .28)/.045, 2.))*(.55 + .45*swirl);
        float outer = exp(-pow((r - .58 - .03*sin(time*1.7))/.055, 2.))*(.35 + .65*swirl2)*smoothstep(.15,.85,swirl);
        float glow = exp(-r*r*5.2)*.22;
        float alpha = (inner*.62 + outer*.44 + glow)*(1.-smoothstep(.78,1.,r))*airAlpha*(.52 + .48*energy + .18*night);
        vec3 col = mix(mix(water,light,.68), gold*1.35, .42 + .35*gild + .23*inner);
        gl_FragColor = vec4(col, alpha);
      }`
  })
  const halo = new Mesh(new PlaneGeometry(2.4, 2.4), mat)
  halo.rotation.x = -Math.PI/2
  halo.position.y = .012
  halo.renderOrder = 2
  halo.name = 'Lăng không vân'
  return halo
}

function stepRipples(u: Uniforms, stepClock: {value: number}) {
  const count = 10
  const pos = new Float32Array(count * 12)
  const uvs = new Float32Array(count * 8)
  const info = new Float32Array(count * 16).fill(-99)
  const indices: number[] = []
  for (let i = 0; i < count; i++) {
    const v = i * 4
    uvs.set([0,0, 1,0, 1,1, 0,1], i * 8)
    indices.push(v, v+1, v+2, v, v+2, v+3)
  }
  const geom = new BufferGeometry()
  geom.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geom.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  const stepAttr = new BufferAttribute(info, 4).setUsage(DynamicDrawUsage)
  geom.setAttribute('stepInfo', stepAttr)
  geom.setIndex(indices)
  const mat = new ShaderMaterial({
    transparent:true, depthWrite:false, side:DoubleSide,
    uniforms:{...u, stepClock},
    vertexShader:`
      attribute vec4 stepInfo;
      uniform float stepClock;
      varying vec2 vUV;
      varying float vLife;
      void main(){
        float age = stepClock - stepInfo.w;
        vLife = step(0., age) * (1. - smoothstep(.05, 1.65, age));
        vUV = uv*2. - 1.;
        float radius = .22 + 1.38*(1. - exp(-max(0., age)*2.1));
        vec3 wp = stepInfo.xyz + vec3(vUV.x*radius, 0., vUV.y*radius);
        gl_Position = vLife > .001 ? projectionMatrix*viewMatrix*vec4(wp, 1.) : vec4(2.,2.,2.,1.);
      }`,
    fragmentShader:`
      varying vec2 vUV;
      varying float vLife;
      uniform vec3 gold, light, water;
      uniform float gild, night;
      void main(){
        float r = length(vUV);
        if(r > 1. || vLife < .002) discard;
        float a = atan(vUV.y, vUV.x);
        float brush = .62 + .38*sin(a*4. + r*5.);
        float ring1 = exp(-pow((r - .76)/.075, 2.))*brush;
        float ring2 = exp(-pow((r - .44)/.06, 2.))*(.5 + .5*cos(a*3. - r*4.))*.65;
        float mist = exp(-r*r*4.5)*.18;
        float alpha = (ring1 + ring2 + mist)*vLife*.72;
        vec3 col = mix(mix(water,light,.72), gold*1.4, .48 + .32*gild + .2*night);
        gl_FragColor = vec4(col, alpha);
      }`
  })
  const mesh = new Mesh(geom, mat)
  mesh.frustumCulled = false
  mesh.renderOrder = 1
  mesh.name = 'Vân đạp không'
  let cursor = 0
  return {
    mesh,
    spawn(x: number, y: number, z: number, t: number) {
      const base = (cursor++ % count) * 16
      for (let k = 0; k < 4; k++) info.set([x, y, z, t], base + k * 4)
      stepAttr.needsUpdate = true
    },
    clear() {
      info.fill(-99)
      stepAttr.needsUpdate = true
    }
  }
}

export interface Actor {
  pos: Vector3
  yaw: number
  reset(): void
  tick(dt: number): void
}

export function createRaft(scene: Scene, u: Uniforms) {
  const wind = new Breeze()
  const gait = {value: 0}
  const stride = {value: 0}
  const trail = {value: 0}
  const airAlpha = {value: 0}
  const stepClock = {value: 0}

  const deckMat = new ShaderMaterial({
    uniforms:{...u},
    side:DoubleSide, vertexShader:deckVertexShader, fragmentShader
  })
  const actorMat = new ShaderMaterial({
    uniforms:{...u, bends:{value:wind.bends}, gait, stride, trail},
    side:DoubleSide, vertexShader:actorVertexShader, fragmentShader
  })

  const root = new Group()
  root.name='Nặm Trá · bè trúc'
  root.position.set(0,0,-8)
  root.rotation.y=.22
  const deck = new Mesh(bamboo(),deckMat)
  root.add(deck,contactShadow())
  scene.add(root)

  const actorGroup = new Group()
  actorGroup.name = 'Người tu hành · đạp không'
  actorGroup.position.copy(RAFT_POS)
  const figure = new Mesh(cultivator(),actorMat)
  figure.name='Người tu hành'
  figure.rotation.y = RAFT_YAW
  const halo = airHalo(u, airAlpha)
  actorGroup.add(figure, halo)
  scene.add(actorGroup)

  const ripples = stepRipples(u, stepClock)
  scene.add(ripples.mesh)

  const pos = RAFT_POS.clone()
  const prevPos = RAFT_POS.clone()
  let onRaft = 1
  let pitch = 0
  let bank = 0
  let prevYaw = RAFT_YAW
  let lastStepCount = 0

  function isOnDeck(p: Vector3) {
    if (p.y > .34) return false
    const dx = p.x, dz = p.z + 8
    const c = Math.cos(-.22), s = Math.sin(-.22)
    const lx = dx * c + dz * s, lz = -dx * s + dz * c
    return Math.abs(lx) < 2.55 && Math.abs(lz) < .68
  }

  const actor: Actor = {
    pos,
    yaw: RAFT_YAW,
    reset() {
      pos.copy(RAFT_POS)
      prevPos.copy(RAFT_POS)
      this.yaw = prevYaw = RAFT_YAW
      onRaft = 1
      pitch = bank = 0
      gait.value = trail.value = airAlpha.value = 0
      stride.value = 0
      lastStepCount = 0
      ripples.clear()
    },
    tick(dt: number) {
      if (dt <= 0) return
      stepClock.value += dt
      const dx = pos.x - prevPos.x, dy = pos.y - prevPos.y, dz = pos.z - prevPos.z
      prevPos.copy(pos)
      const speed = Math.min(72, Math.hypot(dx, dy, dz) / dt)
      const horizSpeed = Math.min(72, Math.hypot(dx, dz) / dt)

      const overDeck = isOnDeck(pos)
      if (overDeck && speed < .25) pos.y = MathUtils.damp(pos.y, RAFT_POS.y, 10, dt)
      onRaft = MathUtils.damp(onRaft, overDeck ? 1 : 0, 8, dt)
      airAlpha.value = 1 - onRaft

      const targetGait = speed > .18 ? MathUtils.clamp(speed / 14, .32, 1.15) : 0
      gait.value = MathUtils.damp(gait.value, targetGait, speed > .18 ? 10 : 7, dt)

      // Compute forward component of horizontal motion along character's facing (-sin(yaw), -cos(yaw))
      const fwdX = -Math.sin(this.yaw), fwdZ = -Math.cos(this.yaw)
      const forwardSpeed = horizSpeed > .05 ? (dx / dt) * fwdX + (dz / dt) * fwdZ : 0
      const targetTrail = MathUtils.clamp(forwardSpeed / 22 + Math.abs(dy / dt) * .025, 0, 1.25)
      trail.value = MathUtils.damp(trail.value, targetTrail, 6, dt)

      let dyaw = this.yaw - prevYaw
      while (dyaw > Math.PI) dyaw -= Math.PI * 2
      while (dyaw < -Math.PI) dyaw += Math.PI * 2
      prevYaw = this.yaw
      const turnRate = MathUtils.clamp(dyaw / dt, -4, 4)

      pitch = MathUtils.damp(pitch, MathUtils.clamp(-forwardSpeed * .0055, -.09, .05), 7, dt)
      bank = MathUtils.damp(bank, MathUtils.clamp(-turnRate * .028 * gait.value, -.11, .11), 7, dt)

      if (gait.value > .03) {
        const dirSign = forwardSpeed < -.3 ? -1 : 1
        stride.value += dirSign * dt * (3.1 + Math.min(6.4, speed * .46))
        const stepCount = Math.floor(stride.value / Math.PI)
        if (stepCount !== lastStepCount) {
          lastStepCount = stepCount
          if (onRaft < .45) {
            // Even stepCount => left foot planted; odd => right foot planted
            const side = (stepCount & 1) ? 1 : -1
            const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw)
            const fx = pos.x + rx * (.14 * side) + fwdX * .16
            const fz = pos.z + rz * (.14 * side) + fwdZ * .16
            ripples.spawn(fx, pos.y + .015, fz, stepClock.value)
          }
        }
      }
    }
  }

  const update = () => {
    const t = u.time.value
    const power = Math.min(1.85, Math.abs(u.wind.value) + .18*u.energy.value + .28*trail.value)
    wind.update(t + stepClock.value * .35 * trail.value, power)
    deck.position.y = .014*Math.sin(1.09*t)+.005*Math.sin(2.43*t)
    deck.rotation.z = .007*Math.sin(.87*t)
    deck.rotation.x = .019*Math.cos(1.54*t)

    const hoverBob = (1 - onRaft) * (.038*Math.sin(1.65*t + stepClock.value*.8) + .026*Math.abs(Math.sin(stride.value))*gait.value)
    const raftBob = onRaft * deck.position.y
    actorGroup.position.set(pos.x, pos.y + raftBob + hoverBob, pos.z)
    halo.position.y = .012 - hoverBob * .45

    figure.rotation.order = 'YXZ'
    figure.rotation.y = actor.yaw
    figure.rotation.x = onRaft * (-.65*deck.rotation.x) + .006*Math.sin(1.69*t) + pitch
    figure.rotation.z = onRaft * (-.73*deck.rotation.z) + .004*Math.sin(1.8*t) + bank
    figure.scale.y = 1 + .0027*Math.sin(1.76*t)
  }

  return { actor, update }
}
