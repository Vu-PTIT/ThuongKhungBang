import {Relief} from './shadow'
import shadow from './glsl/shadow.glsl?raw'
import {atmosphere,cranes} from './effects'
import * as T from 'three'
import { createLand } from './land'
import { createRaft, type Actor } from './raft'
import { makeUniforms,paint,config } from './realms'
import common from './glsl/common.glsl?raw'
import sky from './glsl/sky.glsl?raw'
import lake from './glsl/water.glsl?raw'
import post from './glsl/post.glsl?raw'

const flat=`varying vec2 vUv; varying vec3 worldRay;
void main(){vUv=uv;worldRay=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.)*mat3(viewMatrix);gl_Position=vec4(position.xy,1.,1.);}`
const quad=new T.PlaneGeometry(2,2)
function pigment(url:string){
 const t=new T.TextureLoader().load(url)
 t.wrapS=t.wrapT=T.MirroredRepeatWrapping
 return {value:t}
}
export class World{
 scene=new T.Scene()
 camera=new T.PerspectiveCamera(64,1,.15,3600)
 renderer:T.WebGLRenderer
 u=makeUniforms()
 relief=new Relief(this.u)
 skyMirror={value:0}
 mirror=this.camera.clone()
 main:T.WebGLRenderTarget
 reflect:T.WebGLRenderTarget
 surface:T.Mesh
 finish:T.Mesh<T.PlaneGeometry,T.ShaderMaterial>
 land:()=>void
 actor:Actor
 raft:()=>void
 frames=0
 birds:()=>void
 air:()=>void
 field=document.createElement('canvas')
 ctx=this.field.getContext('2d')!
 constructor(canvas:HTMLCanvasElement){
  const u=this.u,scene=this.scene,r=this.renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance'})
  const hdr=r.extensions.has('EXT_color_buffer_float')
  const type=hdr?T.HalfFloatType:T.UnsignedByteType
  this.main=new T.WebGLRenderTarget(1,1,{type,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)})
  this.reflect=new T.WebGLRenderTarget(1,1,{type})
  u.quality.value=innerWidth<720?1:2
  this.field.width=256;this.field.height=144
  u.field.value=new T.CanvasTexture(this.field)
  u.field.value.generateMipmaps=false;u.field.value.minFilter=T.LinearFilter
  const heavens=new T.Mesh(quad,new T.ShaderMaterial({vertexShader:`varying vec2 vUv; varying vec3 ray;
   void main(){
    vUv=uv;
    ray=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.)*mat3(viewMatrix);
    gl_Position=vec4(position.xy,1.,1.);
   }`,depthWrite:false,uniforms:{...u,windPaint:pigment('/wind.png'),silk:pigment('/silk.png'),wash:pigment('/wash.png'),mirror:this.skyMirror},fragmentShader:common+sky}))
  heavens.frustumCulled=false;heavens.renderOrder=-500
  scene.add(heavens)
  const key=new T.DirectionalLight(0xfff4dd,2.2)
  key.position.set(-5,8,-4)
  scene.add(key,new T.HemisphereLight(0xfffbe8,0x638584,1.85))
  const raft=createRaft(scene,u)
  this.actor=raft.actor
  this.raft=raft.update
  this.land=createLand(scene,u,this.camera)
  this.birds=cranes(scene,u);this.air=atmosphere(scene,u)
  this.surface=new T.Mesh(new T.PlaneGeometry(5200,5200),new T.ShaderMaterial({
   uniforms:{...u,reflection:{value:this.reflect.texture}},
   vertexShader:`varying vec3 pos;varying vec4 clip;void main(){vec4 w=modelMatrix*vec4(position,1.);pos=w.xyz;gl_Position=clip=projectionMatrix*viewMatrix*w;}`,
   fragmentShader:common+shadow+lake
  }))
  this.surface.rotation.x=-Math.PI/2;this.surface.position.z=-340;scene.add(this.surface)
  this.finish=new T.Mesh(quad,new T.ShaderMaterial({depthTest:false,depthWrite:false,vertexShader:flat,fragmentShader:common+post,uniforms:{...u,picture:{value:this.main.texture},depthMap:{value:this.main.depthTexture},pixel:{value:new T.Vector2()},bloom:{value:.2}}}))
  this.finish.frustumCulled=false
  this.resize()
 }
 resize(){
  const c=this.camera
  c.aspect=this.u.aspect.value=innerWidth/innerHeight
  if(this.u.aspect.value&&!this.camera.userData.ready){this.camera.userData.ready=true;c.position.set(0,5,20);c.rotation.set(.14,0,0,'YXZ')}c.updateProjectionMatrix();c.updateMatrixWorld()
  this.resolution(Math.min(devicePixelRatio,2,2600/Math.max(innerWidth,innerHeight)))
 }
 resolution(dpr:number){
  const q=this.u.quality.value
  const w=Math.round(innerWidth*dpr),h=Math.round(innerHeight*dpr)
  this.renderer.setSize(w,h,false)
  const s=[.62,.78,1,1][q]
  this.main.setSize(Math.round(w*s),Math.round(h*s))
  this.reflect.setSize(Math.floor(w*s*.64),Math.floor(h*s*.64))
  this.finish.material.uniforms.pixel.value.set(1/w,1/h)
  this.u.size.value=h
  this.frames=0
 }
 reflectionPass(run:()=>void){run()}
 draw(){
  const {u,camera,mirror,scene,renderer:r}=this
  this.land();this.relief.draw(scene,r);this.raft();this.air();this.birds()
  this.finish.material.uniforms.bloom.value=config.bloom
  if(this.frames++%[4,2,1,1][u.quality.value]===0){
   mirror.copy(camera)
   mirror.position.y*=-1;mirror.rotation.x*=-1
   this.surface.visible=false;this.skyMirror.value=1
   r.setRenderTarget(this.reflect);this.reflectionPass(()=>r.render(scene,mirror))
   this.surface.visible=true;this.skyMirror.value=0
  }
  r.setRenderTarget(this.main);r.render(scene,camera)
  r.setRenderTarget(null);r.render(this.finish,camera)
 }
}


