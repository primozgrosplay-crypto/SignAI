'use client';
import {useEffect,useMemo,useState} from 'react';
import {FileText,ShoppingBag,Wallet,Percent,ChartNoAxesCombined,Landmark,Settings,ChevronDown,Plus,Search} from 'lucide-react';
import QuotesPage from '../quotes/page';

const groups=[
 {id:'sales',label:'ขาย',icon:FileText,docs:[['quote','ใบเสนอราคา'],['invoice','ใบส่งสินค้า / ใบแจ้งหนี้'],['tax-invoice','ใบกำกับภาษี'],['receipt','ใบเสร็จรับเงิน'],['cash-sale','ขายเงินสด'],['credit-note','ใบลดหนี้'],['debit-note','ใบเพิ่มหนี้']]},
 {id:'purchases',label:'ซื้อ',icon:ShoppingBag,docs:[['purchase-order','ใบสั่งซื้อ'],['purchase-bill','ใบรับสินค้า / ใบแจ้งหนี้ซื้อ'],['purchase-payment','จ่ายชำระเจ้าหนี้']]},
 {id:'expenses',label:'รายจ่าย',icon:Wallet,docs:[['expense','บันทึกรายจ่าย']]},
 {id:'tax',label:'ภาษี',icon:Percent,docs:[['output-vat','ภาษีขาย'],['input-vat','ภาษีซื้อ'],['vat-summary','สรุป VAT']]},
 {id:'reports',label:'รายงาน',icon:ChartNoAxesCombined,docs:[['receivables','ลูกหนี้คงค้าง'],['payables','เจ้าหนี้คงค้าง'],['sales-report','สรุปยอดขาย']]},
 {id:'statements',label:'งบการเงิน',icon:Landmark,docs:[['income','งบกำไรขาดทุน'],['balance','งบแสดงฐานะการเงิน']]},
 {id:'settings',label:'ตั้งค่า',icon:Settings,docs:[['company','ข้อมูลร้านและเอกสาร']]}
] as const;
type Draft={id:string;doc:string;customer:string;job:string;date:string;due:string;amount:number;vatMode:'inclusive'|'exclusive';note:string};
const storage='signai-accounting-prototype-v1';
const money=(n:number)=>n.toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const fresh=(doc:string):Draft=>({id:'',doc,customer:'',job:'',date:today(),due:'',amount:0,vatMode:'inclusive',note:''});
export default function AccountingPage(){
 const [group,setGroup]=useState('sales'),[doc,setDoc]=useState('quote'),[menu,setMenu]=useState(''),[drafts,setDrafts]=useState<Draft[]>([]),[ready,setReady]=useState(false),[form,setForm]=useState<Draft|null>(null),[search,setSearch]=useState(''),[status,setStatus]=useState('');
 const current=groups.find(g=>g.id===group)||groups[0];
 const label=current.docs.find(d=>d[0]===doc)?.[1]||current.docs[0][1];
 function choose(g:string,d:string){setGroup(g);setDoc(d);setMenu('');setSearch('');setStatus('');setForm(null);const u=new URL(window.location.href);u.searchParams.set('section',g);u.searchParams.set('doc',d);window.history.pushState(null,'',u)}
 useEffect(()=>{
  function readUrl(){const p=new URLSearchParams(window.location.search),g=groups.find(x=>x.id===p.get('section'))||groups[0];setGroup(g.id);setDoc(g.docs.some(d=>d[0]===p.get('doc'))?p.get('doc')!:g.docs[0][0]);setMenu('')}
  readUrl();window.addEventListener('popstate',readUrl);
  try{const data=JSON.parse(localStorage.getItem(storage)||'[]');if(Array.isArray(data))setDrafts(data)}catch{}setReady(true);
  return()=>window.removeEventListener('popstate',readUrl);
 },[]);
 useEffect(()=>{
  function dismiss(e:PointerEvent){if(!(e.target as Element).closest('.accounting-rail-item'))setMenu('')}
  function escape(e:KeyboardEvent){if(e.key==='Escape')setMenu('')}
  document.addEventListener('pointerdown',dismiss);document.addEventListener('keydown',escape);
  return()=>{document.removeEventListener('pointerdown',dismiss);document.removeEventListener('keydown',escape)}
 },[]);
 function persist(next:Draft[]){try{localStorage.setItem(storage,JSON.stringify(next));setDrafts(next);return true}catch{setStatus('บันทึกข้อมูลในเบราว์เซอร์ไม่ได้');return false}}
 const rows=useMemo(()=>drafts.filter(d=>d.doc===doc&&[d.customer,d.job,d.id].join(' ').toLowerCase().includes(search.toLowerCase())),[drafts,doc,search]);
 function save(){if(!form||!form.customer.trim()||!Number.isFinite(form.amount)||form.amount<=0){setStatus('กรุณาระบุชื่อและยอดเงินมากกว่า 0');return}
  const item={...form,id:form.id||crypto.randomUUID(),customer:form.customer.trim()};
  if(persist([item,...drafts.filter(d=>d.id!==item.id)])){setForm(null);setStatus('บันทึกร่างในเบราว์เซอร์แล้ว')}
 }
 function remove(id:string){if(window.confirm('ลบร่างนี้จากเบราว์เซอร์?')&&persist(drafts.filter(d=>d.id!==id)))setStatus('ลบร่างแล้ว')}
 const total=rows.reduce((s,d)=>s+(d.vatMode==='inclusive'?d.amount:Math.round(d.amount*1.07*100)/100),0);
 const subtotal=form?(form.vatMode==='inclusive'?Math.round(form.amount/1.07*100)/100:form.amount):0;
 const vat=form?(form.vatMode==='inclusive'?Math.round((form.amount-subtotal)*100)/100:Math.round(form.amount*.07*100)/100):0;
 return <section className="accounting-page">
  <header className="pagehead"><div><div className="eyebrow">ACCOUNTING · TAX</div><h1>บัญชี & ภาษี</h1><p>ศูนย์รวมเอกสารขาย ซื้อ รายจ่าย และภาษี</p></div><span className="headpill">ต้นแบบ</span></header>
  <div className="accounting-layout">
   <aside className="accounting-rail" aria-label="หมวดบัญชี"><div className="accounting-rail-title">เมนูบัญชี</div>
    {groups.map(g=><div className="accounting-rail-item" key={g.id}>
     <button className={group===g.id?'selected':''} aria-expanded={menu===g.id} onClick={()=>{if(group!==g.id)choose(g.id,g.docs[0][0]);setMenu(m=>m===g.id?'':g.id)}}><g.icon size={21}/><span>{g.label}</span><ChevronDown size={13}/></button>
     {menu===g.id&&<div className="accounting-flyout"><strong>{g.label}</strong>{g.docs.map(([id,name])=><button key={id} className={doc===id?'selected':''} onClick={()=>choose(g.id,id)}>{name}</button>)}</div>}
    </div>)}
   </aside>
   <div className="accounting-content">
    <div className="accounting-tabs" aria-label="เอกสารในหมวด">{current.docs.map(([id,name])=><button key={id} className={doc===id?'selected':''} onClick={()=>choose(group,id)}>{name}</button>)}</div>
    {doc==='quote'?<QuotesPage/>:<>
     <div className="accounting-heading"><div><small>{current.label}</small><h2>{label}</h2></div>{group!=='tax'&&group!=='reports'&&group!=='statements'&&group!=='settings'&&<button className="primary-btn" onClick={()=>{setForm(fresh(doc));setStatus('')}}><Plus size={16}/> สร้างร่างใหม่</button>}</div>
     {group==='settings'?<div className="accounting-notice">จัดการชื่อร้าน ที่อยู่ เลขผู้เสียภาษี และโลโก้ได้ที่ <a href="/settings">ตั้งค่าระบบ</a></div>:
      group==='tax'||group==='reports'||group==='statements'?<div className="accounting-notice"><b>พื้นที่ต้นแบบ {label}</b><p>รายงานจะแสดงจากเอกสารที่ผ่านการบันทึกบัญชีเมื่อเชื่อมระบบจริง</p></div>:
      <><div className="accounting-notice">ต้นแบบออฟไลน์ · ร่างเก็บในเบราว์เซอร์นี้ ยังไม่ออกเอกสารภาษีจริง</div>
       <div className="accounting-toolbar"><label><Search size={16}/><input placeholder="ค้นหาชื่อลูกค้า / งาน" value={search} onChange={e=>setSearch(e.target.value)}/></label><span>{rows.length} ร่าง · ฿{money(total)}</span></div>
       <div className="accounting-table-wrap"><table className="accounting-table"><thead><tr><th>วันที่</th><th>ลูกค้า / ผู้ติดต่อ</th><th>งาน</th><th>ยอดรวมสุทธิ</th><th>สถานะ</th><th>จัดการ</th></tr></thead><tbody>{rows.map(d=><tr key={d.id}><td>{d.date}</td><td>{d.customer}</td><td>{d.job||'—'}</td><td>฿{money(d.vatMode==='inclusive'?d.amount:Math.round(d.amount*1.07*100)/100)}</td><td><span className="badge">ร่าง</span></td><td><button className="smallbtn" onClick={()=>{setForm(d);setStatus('')}}>แก้ไข</button> <button className="smallbtn" onClick={()=>remove(d.id)}>ลบ</button></td></tr>)}</tbody></table>
       {ready&&!rows.length&&<div className="empty">ยังไม่มีร่างในหมวดนี้</div>}</div></>}
    </>}
    {status&&<p role="status" className="accounting-notice">{status}</p>}
   </div>
  </div>
  {form&&<div className="accounting-modal" role="dialog" aria-modal="true" aria-label={'ร่าง '+label}><div className="accounting-dialog">
   <div className="accounting-heading"><h2>{form.id?'แก้ไขร่าง':'สร้างร่าง'} {label}</h2><button className="smallbtn" onClick={()=>{setForm(null);setStatus('')}}>ปิด</button></div>
   <div className="formgrid">
    <label>ลูกค้า / ผู้ติดต่อ<input value={form.customer} onChange={e=>setForm({...form,customer:e.target.value})}/></label>
    <label>ชื่องาน<input value={form.job} onChange={e=>setForm({...form,job:e.target.value})}/></label>
    <label>วันที่<input type="date" value={form.date} onChange={e=>setForm({...form,date:e.target.value})}/></label>
    <label>ครบกำหนด<input type="date" value={form.due} onChange={e=>setForm({...form,due:e.target.value})}/></label>
    <label>ยอดเงิน<input type="number" min="0" step="0.01" value={form.amount||''} onChange={e=>setForm({...form,amount:Number(e.target.value)})}/></label>
    <label>รูปแบบ VAT<select value={form.vatMode} onChange={e=>setForm({...form,vatMode:e.target.value as Draft['vatMode']})}><option value="inclusive">รวม VAT 7% แล้ว</option><option value="exclusive">ยังไม่รวม VAT 7%</option></select></label>
   </div>
   <label className="quote-note">หมายเหตุ<textarea value={form.note} onChange={e=>setForm({...form,note:e.target.value})}/></label>
   <div className="quote-totals"><div><span>ก่อน VAT</span><b>฿{money(subtotal)}</b></div><div><span>VAT</span><b>฿{money(vat)}</b></div><div><span>รวม</span><b>฿{money(subtotal+vat)}</b></div></div>
   {status&&<p role="alert">{status}</p>}<button className="primary-btn" onClick={save}>บันทึกร่าง</button>
  </div></div>}
 </section>
}