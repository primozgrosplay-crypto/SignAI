'use client';
import {useEffect,useRef,useState} from 'react';
type Progress={queued:number;running:number;retry:number;failed:number;complete:number;lastError:string};
export default function FacebookHistoryImport(){
 const [progress,setProgress]=useState<Progress|null>(null),[running,setRunning]=useState(false),[error,setError]=useState('');
 const stop=useRef(false);
 useEffect(()=>{stop.current=false;fetch('/api/facebook/history-sync',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{if(d&&!stop.current)setProgress(d)}).catch(()=>{});return()=>{stop.current=true}},[]);
 async function run(start:boolean){
  if(running)return;
  setRunning(true);setError('');stop.current=false;
  try{
   const request=async(action:string)=>{const r=await fetch('/api/facebook/history-sync',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action})});const d=await r.json();if(!r.ok)throw new Error(d.error||'เกิดข้อผิดพลาด');return d as Progress};
   let p=start?await request('start'):await fetch('/api/facebook/history-sync',{cache:'no-store'}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error);return d as Progress});
   setProgress(p);
   while(!stop.current&&(p.queued||p.running||p.retry)){
    if(p.queued){p=await request('tick');setProgress(p)}
    else {await new Promise(resolve=>setTimeout(resolve,5000));if(stop.current)break;const r=await fetch('/api/facebook/history-sync',{cache:'no-store'});if(!r.ok)throw new Error('อ่านคิวไม่สำเร็จ');p=await r.json();setProgress(p);if(p.retry&&!p.queued){p=await request('tick');setProgress(p)}}
   }
  }catch(e){setError(e instanceof Error?e.message:'เกิดข้อผิดพลาด')}
  finally{if(!stop.current)setRunning(false)}
 }
 return <div className="migrationBox"><div><b>นำเข้าประวัติ Facebook Messenger</b><p className="muted small">ดึงทุกบทสนทนาและข้อความที่ Meta อนุญาตให้เข้าถึง ระบบนำเข้าเบื้องหลังอัตโนมัติเมื่อเปิดใช้ Vercel Cron สามารถเริ่มใหม่หรือทำต่อได้ที่นี่</p>
 {progress&&<p>คิว {progress.queued} · กำลังทำ {progress.running} · เสร็จ {progress.complete} · รอลองใหม่ {progress.retry} · ล้มเหลว {progress.failed}</p>}
 {progress?.lastError&&<p className="muted small">{progress.lastError}</p>}{error&&<p role="alert">{error}</p>}</div>
 <div className="migrationActions"><button className="smallbtn" disabled={running} onClick={()=>run(true)}>เริ่มดึงทั้งหมด</button><button className="smallbtn" disabled={running} onClick={()=>run(false)}>ทำต่อ</button></div></div>
}
