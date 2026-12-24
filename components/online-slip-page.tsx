'use client';
import Link from 'next/link';
import {useEffect,useRef,useState} from 'react';
import {FileCheck2,Info,Upload} from 'lucide-react';

type InboxIssue={id:string;conversation_id:string;created_at:string};
type Verification={id:string;status:string;bank_name:string|null;sender_name:string|null;amount:number|null;expected_amount:number|null;transaction_ref:string|null;transaction_at:string|null;note:string|null;created_at:string;account_matched:boolean|null;source_conversation_id:string|null};
const labels:Record<string,string>={verifying:'กำลังตรวจ',passed:'ผ่าน',review:'รอตรวจสอบ',failed:'ไม่ผ่าน',duplicate:'ซ้ำ'};
const money=(n:number|null)=>n==null?'—':new Intl.NumberFormat('th-TH',{style:'currency',currency:'THB'}).format(n);
const date=(s:string|null)=>s&&Number.isFinite(Date.parse(s))?new Date(s).toLocaleString('th-TH'):'—';

export default function OnlineSlipPage(){
 const [enabled,setEnabled]=useState(false),[inboxEnabled,setInboxEnabled]=useState(false),[items,setItems]=useState<Verification[]>([]),[issues,setIssues]=useState<InboxIssue[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false),[file,setFile]=useState<File|null>(null),[amount,setAmount]=useState(''),[reviewAmounts,setReviewAmounts]=useState<Record<string,string>>({});
 const fileInput=useRef<HTMLInputElement>(null);
 async function load(){
  try{
   const r=await fetch('/api/slips',{cache:'no-store'}),d=await r.json();
   setEnabled(Boolean(d.enabled));setInboxEnabled(Boolean(d.inboxEnabled));setItems(d.items||[]);setIssues(d.issues||[]);setError(r.ok?'':d.error||'โหลดรายการไม่สำเร็จ');
  }catch{setError('โหลดรายการไม่สำเร็จ')}
 }
 useEffect(()=>{void load()},[]);
 async function verify(){
  if(!enabled||busy||!file)return;
  const expected=Number(amount);
  if(!Number.isFinite(expected)||expected<=0||file.size>4*1024*1024){setError('กรุณาระบุยอดเงินและเลือกรูปไม่เกิน 4 MB');return}
  setBusy(true);setError('');
  try{
   const form=new FormData();form.append('image',file);form.append('expectedAmount',amount);
   const r=await fetch('/api/slips',{method:'POST',body:form}),d=await r.json();
   if(!r.ok){setError(d.error||'ตรวจสลิปไม่สำเร็จ');return}
   setFile(null);setAmount('');if(fileInput.current)fileInput.current.value='';await load();
  }catch{setError('ติดต่อระบบไม่สำเร็จ กรุณาดูประวัติก่อนส่งซ้ำ')}
  finally{setBusy(false)}
 }
 async function confirm(id:string){
  if(busy)return;
  setBusy(true);setError('');
  try{
   const r=await fetch('/api/slips',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,expectedAmount:reviewAmounts[id]})}),d=await r.json();
   if(!r.ok){setError(d.error||'ยืนยันไม่สำเร็จ');return}
   await load();
  }catch{setError('ยืนยันไม่สำเร็จ กรุณาโหลดรายการอีกครั้ง')}
  finally{setBusy(false)}
 }
 return <section className="slips-page">
  <header className="pagehead slips-head"><div><div className="eyebrow"><span/> PAYMENT SLIPS · ONLINE</div><h1>สลิปโอนเงิน</h1><p>ตรวจสอบสลิปและดูประวัติผลตรวจ</p></div><span className="slip-demo-pill"><Info size={15}/> ข้อมูลระบบจริง</span></header>
  <section className="panel slip-verification-panel">
   <div className="panelhead"><div><h2><FileCheck2 size={19}/> ตรวจสลิปอัตโนมัติ</h2><p>บริการ Thunder API</p></div><span className={enabled?'statusok':'statusoff'}>{enabled?'เปิดใช้งาน':'ปิดใช้งาน'}</span></div>
   {enabled?<><p className="muted">ระบุยอดที่คาดว่าจะได้รับ แล้วเลือกรูปสลิปเพื่อส่งตรวจผู้รับและรายการซ้ำ</p>
    <p className="muted">รับสลิปจาก Facebook Inbox {inboxEnabled?'เปิดใช้งาน':'ปิดใช้งาน'}</p>
    <div className="slip-verification-fields"><label>ยอดที่คาดหวัง (บาท)<input type="number" min="0.01" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)}/></label>
    <label>รูปสลิป (ไม่เกิน 4 MB)<input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setFile(e.target.files?.[0]||null)}/></label>
    <button className="primary-btn" disabled={busy||!file||!amount} onClick={verify}><Upload size={16}/> {busy?'กำลังตรวจ…':'ส่งตรวจสลิป'}</button></div></>:<p className="muted">ยังไม่เปิดใช้งาน Thunder ไม่มีการส่งรูปหรือตรวจผ่าน API จนกว่าจะตั้งค่าฝั่งเซิร์ฟเวอร์และเปิดใช้งาน</p>}
   {error&&<p className="warning" role="status">{error}</p>}
  </section>
  {!!issues.length&&<section className="panel slip-verification-panel"><h2>รูปจาก Inbox ที่ต้องตรวจสอบ</h2>
   {issues.map(x=><p key={x.id}><Link href={'/inbox?conversation='+encodeURIComponent(x.conversation_id)}>เปิดบทสนทนา</Link> · {date(x.created_at)} · ประมวลผลรูปไม่สำเร็จ</p>)}
  </section>}
  <section className="panel slip-verification-panel"><h2>ประวัติผลตรวจ</h2>
   {!items.length?<p className="muted">ยังไม่มีผลตรวจสลิป</p>:<div className="slip-verification-list">{items.map(x=><article key={x.id}>
    <div><b>{x.sender_name||'ไม่ระบุผู้โอน'}</b> <span className={'slip-status '+(x.status==='review'?'pending':x.status)}>{labels[x.status]||x.status}</span></div>
    <strong>{money(x.amount)}</strong><small>{x.bank_name||'—'} · {date(x.transaction_at||x.created_at)}</small>
    {x.transaction_ref&&<small>อ้างอิง {x.transaction_ref}</small>}{x.note&&<small>{x.note}</small>}
    {x.source_conversation_id&&<Link href={'/inbox?conversation='+encodeURIComponent(x.source_conversation_id)}>เปิดบทสนทนา</Link>}
    {x.status==='review'&&x.account_matched&&x.transaction_ref&&<div className="slip-verification-fields">
     <label>ยอดที่คาดหวัง<input type="number" min="0.01" step="0.01" value={reviewAmounts[x.id]||''} onChange={e=>setReviewAmounts(v=>({...v,[x.id]:e.target.value}))}/></label>
     <button className="primary-btn" disabled={busy||!reviewAmounts[x.id]} onClick={()=>confirm(x.id)}>ยืนยันยอด</button>
    </div>}
   </article>)}</div>}
  </section>
 </section>
}

