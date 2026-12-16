import type { Composition } from './brush'
export type RecordInk={id:string,created:number,realm:number,art:Composition & {pose?:number[],actor?:number[]},preview:string}
export interface Archive {
 write(entry:RecordInk):Promise<void>
 list():Promise<RecordInk[]>
 read(id:string):Promise<RecordInk|undefined>
}
export class LocalArchive implements Archive {
 private db=new Promise<IDBDatabase>((resolve,reject)=>{
  const req=indexedDB.open('thuong-khung',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('inscriptions',{keyPath:'id'})
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>reject(req.error)
 })
 private async request<R>(action:(s:IDBObjectStore)=>IDBRequest<R>,mode:IDBTransactionMode='readonly'){
  const db=await this.db
  return new Promise<R>((resolve,reject)=>{
   const tx=db.transaction('inscriptions',mode)
   const req=action(tx.objectStore('inscriptions'))
   tx.oncomplete=()=>resolve(req.result)
   tx.onabort=()=>reject(tx.error)
  })
 }
 async write(entry:RecordInk){await this.request(s=>s.put(entry),'readwrite')}
 async list(){return (await this.request(s=>s.getAll()) as RecordInk[]).filter(e=>e.id!=='draft').sort((a,b)=>b.created-a.created)}
 read(id:string){return this.request<RecordInk|undefined>(s=>s.get(id))}
}
export function download(data:string,name:string){
 const link=document.createElement('a')
 link.href=data;link.download='thuong-khung-'+name
 link.click()
 if(data.startsWith('blob:'))setTimeout(()=>URL.revokeObjectURL(data),3000)
}
