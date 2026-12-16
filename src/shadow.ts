import * as T from 'three'
import type {Uniforms} from './shared'

// Two orthographic captures of the limestone mesh, refreshed only when
// adaptive geometry changes. One sees the sun, one measures lake shallows.
export class Relief {
 private depth=new T.MeshDepthMaterial({side:T.DoubleSide})
 private sun=new T.OrthographicCamera(-860,860,860,-860,1,2800)
 private zenith=new T.OrthographicCamera(-760,760,760,-760,1,425)
 private make=(n:number)=>new T.WebGLRenderTarget(n,n,{depthTexture:new T.DepthTexture(n,n,T.UnsignedIntType)})
 private light=this.make(2048)
 private surface=this.make(1024)
 private initialized=false
 private last=-1
 constructor(private u:Uniforms){
  this.sun.position.set(1060,758,-710)
  this.sun.lookAt(0,45,-340);this.sun.updateMatrixWorld()
  this.zenith.position.set(0,400,-340);this.zenith.up.set(0,0,-1)
  this.zenith.lookAt(0,0,-340)
  for(const c of [this.sun,this.zenith])c.layers.set(2)
  u.sunProjection.value.multiplyMatrices(this.sun.projectionMatrix,this.sun.matrixWorldInverse)
  u.sunDepth.value=this.light.depthTexture!
  u.relief.value=this.surface.depthTexture!
 }
 reset(){this.last=-1}
 draw(scene:T.Scene,r:T.WebGLRenderer){
  const t=this.u.explore.value
  const key=this.u.quality.value+4*Math.round(t*3)+Math.round(this.u.aspect.value*100)*16
  if(key===this.last)return
  if(!this.initialized){
   scene.traverse(o=>{if(o.userData.solid)o.layers.enable(2)})
   this.initialized=true
  }
  this.last=key
  scene.overrideMaterial=this.depth
  try{
   r.setRenderTarget(this.light);r.render(scene,this.sun)
   r.setRenderTarget(this.surface);r.render(scene,this.zenith)
  }finally{scene.overrideMaterial=null;r.setRenderTarget(null)}
 }
 dispose(){this.depth.dispose();this.light.dispose();this.surface.dispose()}
}
