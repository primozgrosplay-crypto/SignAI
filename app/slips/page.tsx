'use client';
import {useMemo,useState} from 'react';
import {Check,ChevronDown,FileImage,Info,Search,Trash2} from 'lucide-react';

type SlipStatus='passed'|'pending'|'failed'|'duplicate'|'unreviewed';
type Slip={id:string,name:string,bank:string,amount:number,date:string,ref:string,status:SlipStatus,jobType:string,note:string,income:boolean,saved:boolean};
const initial:Slip[]=[
 {id:'DEMO-SLIP-0003',name:'คุณปาล์ม',bank:'กรุงไทย (KTB)',amount:1440,date:'2026-12-22T04:35:00+07:00',ref:'DEMO-SLIP-0003',status:'passed',jobType:'ไม่ระบุ',note:'ชื่อผู้โอนไม่ตรงกับบัญชีร้าน รอแอดมินตรวจ (ข้อมูลตัวอย่าง)',income:false,saved:false},
 {id:'DEMO-SLIP-0001',name:'คุณสมชาย',bank:'กสิกรไทย (KBANK)',amount:540,date:'2026-12-21T00:35:00+07:00',ref:'DEMO-SLIP-0001',status:'passed',jobType:'ป้ายไวนิล',note:'ตรวจสอบสลิปผ่าน (ข้อมูลตัวอย่าง)',income:false,saved:false},
 {id:'DEMO-SLIP-0002',name:'คุณธนา',bank:'กรุงเทพ (BBL)',amount:4350,date:'2026-12-19T18:35:00+07:00',ref:'DEMO-SLIP-0002',status:'passed',jobType:'อักษร 3 มิติ',note:'มัดจำ 50% (ข้อมูลตัวอย่าง)',income:false,saved:false},
];
const tabs:[string,string][]=[['all','ทั้งหมด'],['unreviewed','ยังไม่อนุมัติ'],['passed','ผ่านแล้ว'],['pending','รอตรวจ'],['failed','ไม่ผ่าน'],['duplicate','ซ้ำ'],['check','เช็ก']];
const statusText:Record<SlipStatus,string>={passed:'ผ่าน',pending:'รอตรวจ',failed:'ไม่ผ่าน',duplicate:'ซ้ำ',unreviewed:'ยังไม่อนุมัติ'};
const money=(n:number)=>new Intl.NumberFormat('th-TH',{style:'currency',currency:'THB',maximumFractionDigits:0}).format(n);
const dateText=(s:string)=>new Intl.DateTimeFormat('th-TH',{dateStyle:'medium',timeStyle:'short'}).format(new Date(s));
export default function SlipsPage(){
 const [slips,setSlips]=useState(initial),[tab,setTab]=useState('all'),[from,setFrom]=useState(''),[to,setTo]=useState(''),[bank,setBank]=useState('all'),[applied,setApplied]=useState({from:'',to:'',bank:'all'}),[message,setMessage]=useState('');
 const visible=useMemo(()=>slips.filter(s=>{const d=s.date.slice(0,10);const statusMatch=tab==='all'||(tab==='check'?s.status==='pending'||s.status==='unreviewed':s.status===tab);return statusMatch&&(!applied.from||d>=applied.from)&&(!applied.to||d<=applied.to)&&(applied.bank==='all'||s.bank===applied.bank)}),[slips,tab,applied]);
 const update=(id:string,patch:Partial<Slip>)=>setSlips(v=>v.map(s=>s.id===id?{...s,...patch}:s));
 const preset=(kind:string)=>{const now=new Date(),end=now.toISOString().slice(0,10);let start=end;if(kind==='7d'){const d=new Date(now);d.setDate(d.getDate()-6);start=d.toISOString().slice(0,10)}else if(kind==='month'){start=new Date(now.getFullYear(),now.getMonth(),1).toISOString().slice(0,10)}else if(kind==='prev'){start=new Date(now.getFullYear(),now.getMonth()-1,1).toISOString().slice(0,10);const d=new Date(now.getFullYear(),now.getMonth(),0);setTo(d.toISOString().slice(0,10));setFrom(start);setApplied({from:start,to:d.toISOString().slice(0,10),bank});return}else if(kind==='year'){start=new Date(now.getFullYear(),0,1).toISOString().slice(0,10)}setFrom(start);setTo(end);setApplied({from:start,to:end,bank})};
 const total=visible.filter(s=>s.status==='passed').reduce((n,s)=>n+s.amount,0);
 return <section className="slips-page">
  <header className="pagehead slips-head"><div><div className="eyebrow"><span/> PAYMENT SLIPS · DEMO</div><h1>สลิปโอนเงิน</h1><p>รายการสลิปตัวอย่าง · ใช้ดูหน้าตาและลองตัวกรองเท่านั้น</p></div><span className="slip-demo-pill"><Info size={15}/> ข้อมูลตัวอย่าง</span></header>
  <div className="slip-summary"><div><span>สลิปที่แสดง</span><b>{visible.length}</b><small>รายการตามตัวกรอง</small></div><div><span>ผ่านแล้ว</span><b>{visible.filter(s=>s.status==='passed').length}</b><small>สถานะตัวอย่าง</small></div><div><span>ยอดที่ผ่านแล้ว</span><b>{money(total)}</b><small>ยังไม่บันทึกเป็นรายรับ</small></div><div><span>รอตรวจ / ไม่ผ่าน</span><b>{visible.filter(s=>s.status==='pending'||s.status==='unreviewed'||s.status==='failed').length}</b><small>รายการตัวอย่าง</small></div></div>
  <div className="panel slips-filter"><div className="slip-tabs">{tabs.map(([id,label])=><button key={id} className={tab===id?'active':''} onClick={()=>setTab(id)}>{label}{id==='all'&&<small>{slips.length}</small>}</button>)}</div>
   <div className="slip-filter-row"><label>ตั้งแต่วันที่<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>ถึงวันที่<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label><label>ธนาคาร<select value={bank} onChange={e=>setBank(e.target.value)}><option value="all">ทุกธนาคาร</option>{[...new Set(slips.map(s=>s.bank))].map(x=><option key={x}>{x}</option>)}</select></label><button className="slip-apply" onClick={()=>{setApplied({from,to,bank});setMessage('ใช้ตัวกรองแล้ว')}}><Search size={15}/> กรอง</button><button className="slip-clear" onClick={()=>{setFrom('');setTo('');setBank('all');setApplied({from:'',to:'',bank:'all'});setMessage('ล้างตัวกรองแล้ว')}}>ล้างตัวกรอง</button></div>
   <details className="slip-quick"><summary>ช่วงวันที่ด่วน</summary><div className="slip-presets">{[['today','วันนี้'],['7d','7 วันล่าสุด'],['month','เดือนนี้'],['prev','เดือนที่แล้ว'],['year','ปีนี้']].map(([k,l])=><button key={k} onClick={()=>preset(k)}>{l}</button>)}</div></details><div className="slip-filter-foot">แสดง {visible.length} รายการ{message&&<small>{message}</small>}</div>
  </div>
  <div className="slips-list-head"><h2>รายการสลิป <span>({visible.length})</span></h2></div>
  {visible.length? <div className="slip-grid">{visible.map(s=><article className="panel slip-card" key={s.id}><div className="slip-card-top"><div className="slip-thumb"><FileImage size={22}/><span>ไม่มีรูป</span></div><div className="slip-card-main"><div className="slip-customer">{s.name}<span className={`slip-status ${s.status}`}>{statusText[s.status]}</span></div><b className="slip-amount">{money(s.amount)}</b><small>จาก {s.bank}</small></div><button className="slip-delete" aria-label={`ลบ ${s.ref}`} onClick={()=>setSlips(v=>v.filter(x=>x.id!==s.id))}><Trash2 size={16}/></button></div>
   <div className="slip-meta"><span>{dateText(s.date)}</span><span>อ้างอิง {s.ref}</span></div><p className="slip-note">{s.note}</p>
   <div className="slip-edit-grid"><label>ยอดเงิน (บาท)<input type="number" min="0" value={s.amount} onChange={e=>update(s.id,{amount:Number(e.target.value)})}/></label><label>ประเภทงาน<select value={s.jobType} onChange={e=>update(s.id,{jobType:e.target.value})}>{['ไม่ระบุ','ป้ายไวนิล','อักษร 3 มิติ','กล่องไฟ','ป้ายไฟ'].map(v=><option key={v}>{v}</option>)}</select></label></div>
   <div className="slip-card-actions"><button onClick={()=>{update(s.id,{saved:true});setMessage(`บันทึกตัวอย่าง ${s.ref} แล้ว`)}}>{s.saved?'บันทึกแล้ว':'บันทึก'}</button><button onClick={()=>{update(s.id,{income:!s.income});setMessage(s.income?'ยกเลิกตัวอย่างการบันทึกรายรับ':'ทำเครื่องหมายเป็นรายรับตัวอย่าง')}}>{s.income?'เป็นรายรับตัวอย่างแล้ว':'ไม่บันทึกเป็นรายได้'}</button><span>{s.income&&<Check size={14}/>} {s.income?'ทำเครื่องหมายแล้ว':'ยังไม่บันทึกเป็นรายรับ'}</span></div>
  </article>)}</div>:<div className="panel slip-empty">ไม่พบสลิปที่ตรงกับตัวกรองนี้</div>}
 </section>
}
