import {useEffect,useState} from 'react'
import {config,realms} from './realms'
import type {Engine} from './engine'
import {colorKeys} from './shared'
export function Dev({e}:{e:Engine}){
 const [open,toggle]=useState(false)
 const [,tick]=useState(0)
 useEffect(()=>{
  const key=(ev:KeyboardEvent)=>{if(ev.key==='F2'){ev.preventDefault();toggle(x=>!x)}}
  window.addEventListener('keydown',key)
  const timer=setInterval(()=>{if(open)tick(x=>x+1)},350)
  return ()=>{clearInterval(timer);window.removeEventListener('keydown',key)}
 },[open])
 if(!open)return null
 return <div id="dev">
  {e.fps} khung/giây · {e.seconds.toFixed(1)}s
  <select onChange={ev=>e.seconds=config.stops[+ev.target.value]*config.cycle/120}>{realms.map((r,i)=><option key={r} value={i}>{r}</option>)}</select>
  <button onClick={()=>e.paused=!e.paused}>{e.paused?'Tiếp tục':'Dừng'}</button>
  <button onClick={()=>e.picture()}>Chụp ảnh</button>
  <select defaultValue="-1" onChange={ev=>e.quality=+ev.target.value}>{['Tự động','Thấp','Vừa','Cao','Tối đa'].map((v,i)=><option value={i-1} key={i}>{v}</option>)}</select>
  {(['cycle','clouds','scattering','density','bloom'] as const).map((k,i)=><label key={k}>{['Chu kỳ','Mây','Tán xạ','Sắc tố','Quầng sáng'][i]}<input type="range" min={i?0:10} max={i?2:360} step={i?.01:1} defaultValue={config[k]} onChange={ev=>config[k]=+ev.target.value}/></label>)}
  <label>Bút<input type="range" min="4" max="80" defaultValue={e.brush.settings.size} onChange={ev=>e.brush.settings.size=+ev.target.value}/></label>
  {colorKeys.map((k,i)=><input key={k} type="color" title={['Mực','Đá','Rêu','Sương','Vàng','Nắng','Nước','Trời','Mây','Điểm sáng'][i]} value={'#'+config.palette[e.realm][i].getHexString()} onChange={ev=>config.palette[e.realm][i].set(ev.target.value)}/>)}
 </div>
}
