'use client';
import {useEffect,useState} from 'react';
const fields=[['name','ชื่อร้าน'],['address','ที่อยู่ร้าน'],['tax_id','เลขผู้เสียภาษี'],['phone','โทรศัพท์'],['email','อีเมล'],['logo_url','URL โลโก้ HTTPS'],['signer','ชื่อผู้ลงนาม']];
export default function QuoteCompanySettings(){
 const [form,setForm]=useState<Record<string,string>>({}),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false),[migration,setMigration]=useState(false);
 useEffect(()=>{fetch('/api/quote-company',{cache:'no-store'}).then(r=>r.json()).then(d=>d.error?(setMsg(d.error),setMigration(!!d.migration)):setForm(d)).catch(()=>setMsg('โหลดข้อมูลร้านไม่ได้'))},[]);
 async function save(){setBusy(true);try{const r=await fetch('/api/quote-company',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(form)});const d=await r.json();setMsg(r.ok?'บันทึกข้อมูลร้านแล้ว':d.error);setMigration(!!d.migration)}catch{setMsg('บันทึกไม่ได้')}finally{setBusy(false)}}
 async function copyMigration(){
  try{const r=await fetch('/api/migration-sql?scope=quote-company',{cache:'no-store'});if(!r.ok)throw Error();await navigator.clipboard.writeText(await r.text());setMsg('คัดลอก SQL 013 และ 014 แล้ว ให้นำไป Run ใน Supabase SQL Editor จากนั้นรีเฟรชหน้านี้')}catch{setMsg('คัดลอก SQL ไม่สำเร็จ กรุณาใช้ไฟล์ใน supabase/migrations')}
 }
 return <div className="panel"><h2>ข้อมูลร้านสำหรับใบเสนอราคา</h2><p className="muted">แสดงบนเอกสารที่พิมพ์และบันทึก PDF</p><div className="formgrid">{fields.map(([k,label])=><label key={k}>{label}<input value={form[k]||''} onChange={e=>setForm({...form,[k]:e.target.value})}/></label>)}</div><div className="providerActions"><button className="smallbtn" disabled={busy} onClick={save}>บันทึกข้อมูลร้าน</button></div>{msg&&<p className="testresult" role="status">{msg}</p>}{migration&&<button className="smallbtn" onClick={()=>void copyMigration()}>คัดลอก SQL 013 และ 014</button>}</div>
}