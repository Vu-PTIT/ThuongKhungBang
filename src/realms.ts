import * as T from 'three'
import {colorKeys, type Uniforms} from './shared'

export const realms = ['Thanh Thiên','Tinh Hà','Hỗn Độn','Vô Cực','Kim Quang']
export const config = {
 cycle:120, stops:[0,30,55,75,95,120], clouds:1, scattering:1, density:1, bloom:0.25,
 // ink, stone, moss, mist, metal, sun, water, sky, silk, accent
 palette:[
 ['071e24','255657','92ad55','d2e8d5','ffc259','fff4d7','196761','fff3c5','61b69e','efce61'],
 ['050e26','1b3358','4e91aa','709ec5','ffbf44','fff2ba','0b3260','193b88','519bd7','9084d9'],
 ['170e15','702726','b45631','e8b18b','ffae50','fff2cd','63221f','ffe1b5','c63b20','ff7d35'],
 ['0a070e','322235','4d7269','847588','d6b37b','fffed5','281c30','5e525a','66405b','94bbaa'],
 ['251211','683421','d19137','f2c17a','ffce49','fff6c7','71401f','ffdd77','d56f18','fdb525']
 ].map(row=>row.map(hex=>new T.Color('#'+hex))),
}
export function makeUniforms():Uniforms{
 const data=new Uint8Array(256*256*4)
 let n=79647
 for(let i=0;i<data.length;i++){n=(Math.imul(1664525,n)+1013904223)>>>0;data[i]=n>>>24}
 const noiseMap=new T.DataTexture(data,256,256)
 noiseMap.wrapS=noiseMap.wrapT=T.RepeatWrapping
 noiseMap.magFilter=noiseMap.minFilter=T.LinearFilter
 noiseMap.needsUpdate=true
 const u={sunProjection:{value:new T.Matrix4()},sunDepth:{value:new T.Texture()},relief:{value:new T.Texture()},noiseMap:{value:noiseMap},tip:{value:new T.Vector2(.5,.5)},field:{value:new T.Texture()}} as unknown as Uniforms
 for(const k of colorKeys)u[k]={value:new T.Color()}
 for (const k of ['time','aspect','quality','wind','energy','flare','mist','gild','phase','clouds','scattering','flow','night','chaos','abyss','pulse','density','size','explore'] as const)u[k]={value:0}
 return u
}
export function phaseAt(seconds:number){
 const t=((seconds/config.cycle%1+1)%1)*120
 const i=config.stops.findIndex(stop=>stop>t)-1
 const f=(t-config.stops[i])/(config.stops[i+1]-config.stops[i])
 return i+f*f*(3-2*f)
}
export function paint(u:Uniforms,seconds:number){
 const p=u.phase.value=phaseAt(seconds)
 const weight=(i:number)=>Math.max(0,1-Math.abs(i-p))
 const blue=u.night.value=weight(1),red=u.chaos.value=weight(2),dark=u.abyss.value=weight(3),gold=u.gild.value=weight(4)
 u.wind.value=.74+red*.88+dark*.36+gold*.52+blue*.12
 u.mist.value=.84+dark*.46+red*.12+blue*.14
 u.clouds.value=config.clouds
 u.scattering.value=config.scattering
 u.density.value=config.density
 colorKeys.forEach((key,j)=>{
  const q=phaseAt(seconds+config.cycle*(key==='water'?.025:key==='stone'||key==='moss'?-.016:key==='cloud'?.01:0))
  const i=Math.floor(q)
  // Mix pigment in perceptual space to keep shadows saturated.
  const a=config.palette[i][j],b=config.palette[(i+1)%5][j]
  const v=u[key].value
  v.setRGB(...(['r','g','b'] as const).map(k=>T.MathUtils.lerp(Math.sqrt(a[k]),Math.sqrt(b[k]),q-i)**2) as [number,number,number])
 })
}

