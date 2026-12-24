'use client';
import {useEffect,useState} from 'react';

export default function ThunderSettings(){
 const [cfg,setCfg]=useState<any>(null),[apiKey,setApiKey]=useState(''),[enabled,setEnabled]=useState(false),[inbox,setInbox]=useState(false),[clear,setClear]=useState(false),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[reload,setReload]=useState(0);
 function apply(d:any){setCfg(d);setEnabled(Boolean(d.enabled));setInbox(Boolean(d.inboxEnabled));setApiKey('');setClear(false)}
 useEffect(()=>{let active=true;setMessage('');fetch('/api/thunder-settings',{cache:'no-store'}).then(async r=>{const d=await r.json();if(!active)return;if(r.ok)apply(d);else setMessage(d.error||'โหลดการตั้งค่าไม่สำเร็จ')}).catch(()=>{if(active)setMessage('โหลดการตั้งค่าไม่สำเร็จ')});return()=>{active=false}},[reload]);
 async function save(){
  setBusy(true);setMessage('');
  try{
   const r=await fetch('/api/thunder-settings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({apiKey,enabled,inboxEnabled:inbox,clearKey:clear})});
   const d=await r.json();if(!r.ok){setMessage(d.error||'บันทึกไม่สำเร็จ');return}
   apply(d);setMessage('บันทึกการตั้งค่าแล้ว');
  }catch{setMessage('บันทึกไม่สำเร็จ')}finally{setBusy(false)}
 }
 return <div className="panel">
  <div className="providerHead"><div><h2>Thunder · ตรวจสลิปอัตโนมัติ</h2><p className="muted">ตั้งค่าการตรวจสลิปในหน้าสลิปโอนเงินและ Inbox</p></div><span className={cfg?.enabled?'statusok':'statusoff'}>{cfg?(cfg.enabled?'● เปิดใช้งาน':'● ปิดใช้งาน'):'● ยังไม่ทราบสถานะ'}</span></div>
  {cfg&&<><div className="formgrid"><label>Thunder API Key<input type="password" autoComplete="new-password" value={apiKey} onChange={e=>setApiKey(e.target.value)} placeholder={cfg.keyMasked||'วาง API Key ของคุณ'}/></label></div>
  <p className="muted small">Key เก็บฝั่งเซิร์ฟเวอร์ ปล่อยว่างเพื่อใช้ Key เดิม การบันทึกไม่ส่งคำขอไป Thunder</p>
  <p><label><input type="checkbox" checked={enabled} onChange={e=>{setEnabled(e.target.checked);if(!e.target.checked)setInbox(false)}}/> เปิดตรวจสลิปผ่าน Thunder</label></p>
  <p><label><input type="checkbox" checked={inbox} disabled={!enabled} onChange={e=>setInbox(e.target.checked)}/> ตรวจรูปสลิปจาก Facebook Inbox อัตโนมัติ</label></p>
  {cfg.keyConfigured&&<p><label><input type="checkbox" checked={clear} onChange={e=>{setClear(e.target.checked);if(e.target.checked){setEnabled(false);setInbox(false);setApiKey('')}}}/> ลบ API Key เดิม</label></p>}
  <p className="muted small">เมื่อเปิดใช้งาน การส่งตรวจอาจใช้โควตา Thunder ต้องลงทะเบียนบัญชีรับเงินกับ Thunder ก่อน</p>
  <div className="providerActions"><button className="smallbtn" disabled={busy} onClick={save}>{busy?'กำลังบันทึก…':'บันทึกการตั้งค่า Thunder'}</button></div></>}
  {message&&<div className="testresult">{message}{!cfg&&<div className="providerActions"><a className="smallbtn" href="/login">เข้าสู่ระบบ</a><button className="smallbtn" onClick={()=>setReload(v=>v+1)}>ตรวจอีกครั้ง</button></div>}</div>}
 </div>;
}