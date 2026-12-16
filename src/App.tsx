import {useEffect,useRef,useState} from 'react'
import {Engine} from './engine'
import {Icon,type IconName} from './Icons'
import {realms} from './realms'
import {download,type RecordInk} from './storage'
import type {Pigment} from './brush'
import {Dev} from './Dev'

type Action={name:IconName,label:string,disabled?:boolean,run:()=>void,hide?:boolean}
function Tool({name,label,disabled,run,hide}:Action){
 return <button aria-label={label} disabled={disabled} title={label} onClick={run}><Icon name={name}/>{!hide&&<span>{label}</span>}</button>
}
const pigments:Record<Pigment,string>={auto:'Theo cảnh giới',ink:'Mặc',gold:'Kim',red:'Chu sa',white:'Ngọc'}
export function App(){
 const canvas=useRef<HTMLCanvasElement>(null)
 const [engine,setEngine]=useState<Engine>()
 const [error,setError]=useState(false)
 const [,invalidate]=useState(0)
 const [panel,setPanel]=useState<'brush'|'gallery'|null>(null)
 const [books,setBooks]=useState<RecordInk[]>([])
 const [sound,setSound]=useState(false)
 const [toast,setToast]=useState('')
 const [idle,setIdle]=useState(false)
 const [begun,start]=useState(false)
 const timer=useRef(0)
 const refresh=()=>invalidate(x=>x+1)
 function message(s:string){setToast(s);clearTimeout(timer.current);timer.current=window.setTimeout(()=>setToast(''),3200)}
 useEffect(()=>{
  let e:Engine
  try{
   if(!canvas.current?.getContext('webgl2',{powerPreference:'high-performance'}))throw Error('WebGL2')
   e=new Engine(canvas.current,refresh,message)
   setEngine(e)
   if(import.meta.env.DEV)Object.assign(window,{world:e})
  }catch(err){console.error(err);setError(true);return}
  const ctl=new AbortController(),opt={signal:ctl.signal}
  let wait=0
  const wake=()=>{setIdle(false);clearTimeout(wait);wait=window.setTimeout(()=>setIdle(true),10000)}
  wake()
  window.addEventListener('pointermove',wake,opt)
  window.addEventListener('pointerdown',wake,opt)
  window.addEventListener('focusin',wake,opt)
  document.addEventListener('fullscreenchange',refresh,opt)
  canvas.current.addEventListener('pointerdown',()=>{if(!e.flight.roaming)start(true)},opt)
  window.addEventListener('keydown',ev=>{
   wake()
   if(ev.key==='Escape'){setPanel(null);if(e.mode!=='write')e.skip()}
   if(e.mode!=='write'||!(ev.ctrlKey||ev.metaKey))return
   if(ev.key.toLowerCase()==='z'){ev.preventDefault();ev.shiftKey?e.brush.redo():e.brush.undo()}
   if(ev.key.toLowerCase()==='y'){ev.preventDefault();e.brush.redo()}
  },opt)
  return ()=>{clearTimeout(wait);clearTimeout(timer.current);ctl.abort();e.dispose()}
 },[])
 const b=engine?.brush
 const dialog=useRef<HTMLDialogElement>(null)
 useEffect(()=>{if(panel)dialog.current?.showModal();else dialog.current?.close()},[panel])
 const full=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{message('Trình duyệt chưa hỗ trợ toàn màn hình.')}
 }
 async function gallery(){
  setPanel('gallery')
  try{setBooks(await engine!.archive.list())}catch{message('Không thể đọc Thiên thư trên thiết bị này.')}
 }
 const file=useRef<HTMLInputElement>(null)
 const load=(art:unknown,replay=false)=>{
  const entry=art as {pose?:unknown,actor?:unknown}
  try{b!.load(art,()=>engine!.flight.restore(entry?.pose,entry?.actor));setPanel(null);start(true);if(replay)engine!.replay()}
  catch{message('Bút tích không hợp lệ.')}
 }
 if(error)return <div className="notice">Thương Khung Bảng cần WebGL 2. Hãy bật tăng tốc đồ họa hoặc mở bằng trình duyệt khác.</div>
 return <main>
  <canvas ref={canvas} aria-label="Viết giữa hư không"/>
  {engine&&b&&<>
   {engine.lost&&<div className="notice">Đang khôi phục khung cảnh…</div>}
   <section className={'hud '+(b.drawing||engine.mode!=='write'?'hidden':idle&&!panel?'idle':'')}>
    <header>
     <div className="brand"><img width="39" height="49" src="/an.svg" alt=""/><div><h1>Thương Khung Bảng</h1>{engine.flight.roaming&&<div className="place">Núi Mắt Thần · Cao Bằng</div>}</div></div>
     <nav>
      <Tool name="book" label="Thiên thư" run={gallery}/>
      <i/>
      <Tool name={sound?'sound':'mute'} label={sound?'Tắt âm thanh':'Bật âm thanh'} run={()=>{try{setSound(engine.sound.toggle())}catch{message('Không thể phát âm thanh.')}}} hide/>
      <Tool name={document.fullscreenElement?'small':'full'} label={document.fullscreenElement?'Thoát toàn màn hình':'Toàn màn hình'} run={full} hide/>
     </nav>
    </header>
    {!engine.flight.roaming&&!begun&&b.empty&&!b.canUndo&&<div className={'invite r'+engine.realm}><b/>Đề bút giữa hư không.<b/></div>}
    <footer>
     {engine.flight.roaming?<div className="explore">
      <Tool name={engine.flight.touring?'pause':'play'} label={engine.flight.touring?'Dừng bay':'Du ngoạn'} run={()=>engine.flight.tour()}/>
      <Tool name="back" label="Về bè" run={()=>engine.flight.reset()}/>
      <span>W A S D đạp không · Space / Q E lên xuống<br/>Kéo để xoay góc · Cuộn chỉnh xa gần</span>
     </div>:<div className="tools">
      <Tool name="map" label="Khám phá" run={()=>engine.flight.free()}/>
      <Tool name="brush" label="Bút pháp" run={()=>setPanel('brush')}/>
      <i/>
      <Tool name="undo" label="Hoàn tác" run={()=>b.undo()} disabled={!b.canUndo}/>
      <Tool name="redo" label="Làm lại" run={()=>b.redo()} disabled={!b.canRedo}/>
      <Tool name="clear" label="Thanh tẩy" run={()=>b.clear()} disabled={b.empty}/>
     </div>}
     <div className="realm">
      <div>{realms.map((r,i)=><button key={r} title={r} aria-label={r} aria-pressed={engine.realm===i} onClick={()=>engine.selectRealm(i)}><em className={engine.realm===i?'lit':''}/></button>)}</div>
      <button type="button" className={'realm-lock'+(engine.lockedRealm!==null?' pinned':'')} aria-pressed={engine.lockedRealm!==null} title={engine.lockedRealm!==null?'Đã cố định cảnh giới · Nhấn để tự chuyển':'Nhấn để cố định cảnh giới hiện tại'} onClick={()=>{engine.toggleRealmLock();message(engine.lockedRealm!==null?`Đã cố định cảnh giới ${realms[engine.lockedRealm]}.`:'Đã bật lại tự chuyển cảnh giới.')}}><Icon name={engine.lockedRealm!==null?'lock':'unlock'}/><span>{realms[engine.realm]}</span></button>
     </div>
     {engine.flight.roaming?<button className="save" onClick={()=>engine.flight.lock(!b.empty)}><Icon name="brush"/>Đề bút</button>:<button className="save" onClick={()=>b.empty?message('Hãy đề bút trước khi lưu danh.'):engine.inscribe()} disabled={engine.saving}><Icon name="lotus"/>Lưu danh</button>}
    </footer>
   </section>
   {engine.mode!=='write'&&<button className="skip" onClick={engine.skip}>Bỏ qua</button>}
   <dialog ref={dialog} onCancel={()=>setPanel(null)} onClick={ev=>{if(ev.target===dialog.current)setPanel(null)}}>
    <div className="paper">
     <div className="heading"><h2>{panel==='brush'?'Bút pháp':'Thiên thư'}</h2><Tool label="Đóng" name="close" run={()=>setPanel(null)} hide/></div>
     {panel==='brush'&&<>
      <label>Cỡ bút <output>{b.settings.size}</output><input type="range" min="4" max="80" value={b.settings.size} onChange={ev=>{b.settings.size=+ev.target.value;engine.change()}}/></label>
      <label>Độ đẫm mực <output>{Math.round(b.settings.wetness*100)}%</output><input type="range" min="0" max="100" value={Math.round(b.settings.wetness*100)} onChange={ev=>{b.settings.wetness=+ev.target.value/100;engine.change()}}/></label>
      <label>Màu mực <select value={b.settings.pigment} onChange={ev=>{b.settings.pigment=ev.target.value as Pigment;engine.change()}}>{Object.entries(pigments).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label>
      <label>Cảnh giới bản đồ <select value={engine.lockedRealm===null?'auto':String(engine.lockedRealm)} onChange={ev=>{const v=ev.target.value;engine.setLockedRealm(v==='auto'?null:+v);message(v==='auto'?'Đã bật lại tự chuyển cảnh giới.':`Đã cố định cảnh giới ${realms[+v]}.`)}}><option value="auto">Tự chuyển (120s)</option>{realms.map((r,i)=><option value={i} key={r}>Cố định · {r}</option>)}</select></label>
      <label><input type="checkbox" checked={engine.reduced} onChange={()=>{engine.reduced=!engine.reduced;refresh()}}/> Giảm chuyển động và bỏ qua nghi lễ</label>
      <label><input type="checkbox" checked={engine.flashes} onChange={()=>{engine.flashes=!engine.flashes;refresh()}}/> Ánh sáng Thiên Nhãn khi lưu danh</label>
     </>}
     {panel==='gallery'&&<>
      <div className="export">
       <button onClick={()=>{try{engine.picture()}catch{message('Không thể xuất ảnh phong cảnh.')}}}>Ảnh phong cảnh</button>
       <button disabled={b.empty} onClick={()=>download(b.png(3840),'but-tich.png')}>Mực nền trong</button>
       <button disabled={b.empty} onClick={()=>download(URL.createObjectURL(new Blob([JSON.stringify({...engine.composition(),realm:engine.realm,created:Date.now()})],{type:'application/json'})),'but-tich.json')}>Xuất JSON</button>
       <button onClick={()=>file.current?.click()}>Nhập JSON</button>
       <input type="file" hidden ref={file} accept=".json" onChange={async ev=>{
        const f=ev.target.files?.[0];ev.target.value=''
        if(f)try{if(f.size>64e6)throw Error();load(JSON.parse(await f.text()))}catch{message('Không thể đọc tệp bút tích.')}
       }}/>
      </div>
      {!books.length&&<p>Chưa có bút tích nào được lưu trên thiết bị này.</p>}
      {books.map(v=><article key={v.id}>
       <img alt="Bút tích" src={v.preview}/>
       <div>{realms[v.realm]}<small>{new Date(v.created).toLocaleString('vi-VN')}</small>
        <button onClick={()=>load(v.art)}>Mở</button><button onClick={()=>load(v.art,true)}>Phát lại</button>
       </div>
      </article>)}
     </>}
     {toast&&<p role="status">{toast}</p>}
    </div>
   </dialog>
   {toast&&!panel&&<aside role="status">{toast}</aside>}
   {import.meta.env.DEV&&<Dev e={engine}/>}
  </>}
 </main>
}
