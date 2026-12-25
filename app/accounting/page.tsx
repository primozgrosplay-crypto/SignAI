'use client';
import {useEffect,useMemo,useState} from 'react';
import {FileText,ShoppingBag,Wallet,Percent,ChartNoAxesCombined,Landmark,Settings,ChevronDown,Plus,Search} from 'lucide-react';
import QuotesPage from '../quotes/page';
import BillDocumentEditor from '../../components/bill-document-editor';
import InvoiceList from '../../components/invoice-list';

const groups=[
 {id:'sales',label:'ขาย',icon:FileText,docs:[['quote','ใบเสนอราคา'],['invoice','ใบส่งสินค้า / ใบแจ้งหนี้'],['tax-invoice','ใบกำกับภาษี'],['receipt','ใบเสร็จรับเงิน'],['cash-sale','ขายเงินสด'],['credit-note','ใบลดหนี้'],['debit-note','ใบเพิ่มหนี้']]},
 {id:'purchases',label:'ซื้อ',icon:ShoppingBag,docs:[['purchase-order','ใบสั่งซื้อ'],['purchase-bill','ใบรับสินค้า / ใบแจ้งหนี้ซื้อ'],['purchase-payment','จ่ายชำระเจ้าหนี้']]},
 {id:'expenses',label:'รายจ่าย',icon:Wallet,docs:[['expense','บันทึกรายจ่าย']]},
 {id:'tax',label:'ภาษี',icon:Percent,docs:[['output-vat','ภาษีขาย'],['input-vat','ภาษีซื้อ'],['vat-summary','สรุป VAT']]},
 {id:'reports',label:'รายงาน',icon:ChartNoAxesCombined,docs:[['receivables','ลูกหนี้คงค้าง'],['payables','เจ้าหนี้คงค้าง'],['sales-report','สรุปยอดขาย']]},
 {id:'statements',label:'งบการเงิน',icon:Landmark,docs:[['income','งบกำไรขาดทุน'],['balance','งบแสดงฐานะการเงิน']]},
 {id:'settings',label:'ตั้งค่า',icon:Settings,docs:[['company','ข้อมูลร้านและเอกสาร']]}
] as const;
type Draft={sourceId?:string;status?:string;quoteId?:string;number?:string;details?:any;billMode?:string;id:string;doc:string;customer:string;job:string;date:string;due:string;amount:number;vatMode:'inclusive'|'exclusive';note:string};
const storage='signai-accounting-prototype-v1';
const money=(n:number)=>n.toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const fresh=(doc:string):Draft=>({id:'',doc,customer:'',job:'',date:today(),due:'',amount:0,vatMode:'inclusive',note:''});
export default function AccountingPage(){
 const [group,setGroup]=useState('sales'),[doc,setDoc]=useState('quote'),[menu,setMenu]=useState(''),[drafts,setDrafts]=useState<Draft[]>([]),[ready,setReady]=useState(false),[form,setForm]=useState<Draft|null>(null),[search,setSearch]=useState(''),[status,setStatus]=useState('');
 const [creatingBill,setCreatingBill]=useState(false);
 const [quoteFilter,setQuoteFilter]=useState(''),[editingBill,setEditingBill]=useState<Draft|null>(null),[billPreview,setBillPreview]=useState(false),[conversion,setConversion]=useState<{source:Draft;kind:string;existing?:Draft}|null>(null);
 const current=groups.find(g=>g.id===group)||groups[0];
 const label=current.docs.find(d=>d[0]===doc)?.[1]||current.docs[0][1];
 function choose(g:string,d:string){setGroup(g);setDoc(d);setMenu('');setSearch('');setStatus('');setForm(null);setQuoteFilter('');const u=new URL(window.location.href);u.searchParams.set('section',g);u.searchParams.set('doc',d);u.searchParams.delete('quote');window.history.pushState(null,'',u)}
 useEffect(()=>{
  function readUrl(){const p=new URLSearchParams(window.location.search),g=groups.find(x=>x.id===p.get('section'))||groups[0];setGroup(g.id);setDoc(g.docs.some(d=>d[0]===p.get('doc'))?p.get('doc')!:g.docs[0][0]);setMenu('');setQuoteFilter(p.get('quote')||'')}
  readUrl();window.addEventListener('popstate',readUrl);
  try{const data=JSON.parse(localStorage.getItem(storage)||'[]');if(Array.isArray(data)){
   setDrafts(data);
   const id=new URLSearchParams(location.search).get('openBill'),target=data.find((d:Draft)=>d.id===id);
   if(target){setBillPreview(false);setEditingBill(target);const u=new URL(location.href);u.searchParams.delete('openBill');history.replaceState(null,'',u)}
  }}catch{}setReady(true);
  return()=>window.removeEventListener('popstate',readUrl);
 },[]);
 useEffect(()=>{
  function dismiss(e:PointerEvent){if(!(e.target as Element).closest('.accounting-rail-item'))setMenu('')}
  function escape(e:KeyboardEvent){if(e.key==='Escape')setMenu('')}
  document.addEventListener('pointerdown',dismiss);document.addEventListener('keydown',escape);
  return()=>{document.removeEventListener('pointerdown',dismiss);document.removeEventListener('keydown',escape)}
 },[]);
 function persist(next:Draft[]){try{localStorage.setItem(storage,JSON.stringify(next));setDrafts(next);return true}catch{setStatus('บันทึกข้อมูลในเบราว์เซอร์ไม่ได้');return false}}
 const rows=useMemo(()=>drafts.filter(d=>d.doc===doc&&(!quoteFilter||d.quoteId===quoteFilter)&&[d.customer,d.job,d.id,d.number||''].join(' ').toLowerCase().includes(search.toLowerCase())),[drafts,doc,search,quoteFilter]);
 function save(){if(!form||!form.customer.trim()||!Number.isFinite(form.amount)||form.amount<=0){setStatus('กรุณาระบุชื่อและยอดเงินมากกว่า 0');return}
  const item={...form,id:form.id||crypto.randomUUID(),customer:form.customer.trim()};
  if(persist([item,...drafts.filter(d=>d.id!==item.id)])){setForm(null);setStatus('บันทึกร่างในเบราว์เซอร์แล้ว')}
 }
 function remove(id:string){if(window.confirm('ลบร่างนี้จากเบราว์เซอร์?')&&persist(drafts.filter(d=>d.id!==id)))setStatus('ลบร่างแล้ว')}
 const total=rows.reduce((s,d)=>s+(d.vatMode==='inclusive'?d.amount:Math.round(d.amount*1.07*100)/100),0);
 const subtotal=form?(form.vatMode==='inclusive'?Math.round(form.amount/1.07*100)/100:form.amount):0;
 const vat=form?(form.vatMode==='inclusive'?Math.round((form.amount-subtotal)*100)/100:Math.round(form.amount*.07*100)/100):0;
 return <section className="accounting-page">
  <div className="accounting-layout">
   <aside className="accounting-rail" aria-label="หมวดบัญชี"><div className="accounting-rail-title">เมนูบัญชี</div>
    {groups.map(g=><div className="accounting-rail-item" key={g.id} onPointerEnter={e=>{if(e.pointerType==='mouse' && g.id==='sales')setMenu(g.id)}} onPointerLeave={e=>{if(e.pointerType==='mouse')setMenu(m=>m===g.id?'':m)}} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setMenu('')}}>
     <button className={group===g.id?'selected':''} aria-expanded={g.id==='sales'?menu===g.id:undefined} onClick={()=>{if(g.id!=='sales'){choose(g.id,g.docs[0][0]);return}setMenu(m=>window.matchMedia('(hover: hover)').matches?g.id:m===g.id?'':g.id)}} onKeyDown={e=>{if(e.key==='ArrowDown' && g.id==='sales'){e.preventDefault();setMenu(g.id)}}}><g.icon size={21}/><span>{g.label}</span><ChevronDown size={13}/></button>
     {g.id==='sales'&&menu===g.id&&<div className="accounting-flyout"><strong>{g.label}</strong>{g.docs.map(([id,name])=><button key={id} className={doc===id?'selected':''} onClick={()=>choose(g.id,id)}>{name}</button>)}</div>}
    </div>)}
   </aside>
   <div className="accounting-content">
    <div className="accounting-breadcrumb">{current.label} <span>›</span> <b>{label}</b></div>
    {doc==='quote'?<QuotesPage/>:group==='sales'?<InvoiceList documentLabel={label} documentType={doc} rows={rows} quoteFilter={quoteFilter} onClear={()=>{setQuoteFilter('');const u=new URL(location.href);u.searchParams.delete('quote');history.replaceState(null,'',u)}} onEdit={(d,preview=false)=>{setBillPreview(preview);setEditingBill(d)}} onCreate={()=>setCreatingBill(true)} onStatus={(d,s)=>{if(persist(drafts.map(x=>x.id===d.id?{...x,status:s}:x)))setStatus('บันทึกสถานะแล้ว')}} onRemove={remove} onConvert={(d,kind)=>{
   const existing=drafts.find(x=>x.sourceId===d.id&&x.doc===kind);
   setStatus('');if(existing){setBillPreview(false);setEditingBill(existing)}else setConversion({source:d,kind});
  }}/>:<>
     <div className="accounting-heading"><div><small>{current.label}</small><h2>{label}</h2></div>{group!=='tax'&&group!=='reports'&&group!=='statements'&&group!=='settings'&&<button className="primary-btn" onClick={()=>{setForm(fresh(doc));setStatus('')}}><Plus size={16}/> สร้างร่างใหม่</button>}</div>
     {group==='settings'?<div className="accounting-notice">จัดการชื่อร้าน ที่อยู่ เลขผู้เสียภาษี และโลโก้ได้ที่ <a href="/settings">ตั้งค่าระบบ</a></div>:
      group==='tax'||group==='reports'||group==='statements'?<div className="accounting-notice"><b>พื้นที่ต้นแบบ {label}</b><p>รายงานจะแสดงจากเอกสารที่ผ่านการบันทึกบัญชีเมื่อเชื่อมระบบจริง</p></div>:
      <><div className="accounting-notice">ต้นแบบออฟไลน์ · ร่างเก็บในเบราว์เซอร์นี้ ยังไม่ออกเอกสารภาษีจริง</div>
       <div className="accounting-toolbar">{quoteFilter&&<button className="smallbtn" onClick={()=>{setQuoteFilter('');const u=new URL(location.href);u.searchParams.delete('quote');history.replaceState(null,'',u)}}>แสดงบิลทั้งหมด</button>}<label><Search size={16}/><input placeholder="ค้นหาชื่อลูกค้า / งาน" value={search} onChange={e=>setSearch(e.target.value)}/></label><span>{rows.length} ร่าง · ฿{money(total)}</span></div>
       <div className="accounting-table-wrap"><table className="accounting-table"><thead><tr><th>วันที่</th><th>เลขที่เอกสาร</th><th>ลูกค้า / ผู้ติดต่อ</th><th>งาน</th><th>ยอดรวมสุทธิ</th><th>สถานะ</th><th>จัดการ</th></tr></thead><tbody>{rows.map(d=><tr key={d.id}><td>{d.date}</td><td>{d.number||'—'}</td><td>{d.customer}</td><td>{d.job||'—'}</td><td>฿{money(d.vatMode==='inclusive'?d.amount:Math.round(d.amount*1.07*100)/100)}</td><td><span className="badge">ร่าง</span></td><td><button className="smallbtn" onClick={()=>{if(d.quoteId&&d.details)setEditingBill(d);else setForm(d);setStatus('')}}>แก้ไข</button> <button className="smallbtn" onClick={()=>remove(d.id)}>ลบ</button></td></tr>)}</tbody></table>
       {ready&&!rows.length&&<div className="empty">ยังไม่มีร่างในหมวดนี้</div>}</div></>}
    </>}
    {status&&<p role="status" className="accounting-notice">{status}</p>}
   </div>
  </div>
    {conversion&&(()=>{
   const {source:d,kind,existing}=conversion;
   const prefix=kind==='tax-invoice'?'TX':'ABB',stem=prefix+'-'+String(d.date).slice(0,7).replace('-','')+'-';
   const seq=Math.max(0,...drafts.filter(x=>x.number?.startsWith(stem)).map(x=>Number(x.number?.slice(stem.length))||0))+1;
   const number=existing?.number||stem+String(seq).padStart(4,'0');
   const original=d.details||{};
   const lines=Array.isArray(original.lines)?original.lines.map((l:any)=>({...l,price:!original.inclusive&&original.vatRate&&l.vat==='seven'?Math.round(Number(l.price)*(1+Number(original.vatRate)/100)*100)/100:l.price})):undefined;
   const seed=existing?{...existing,number,details:{...(existing.details||original),reference:d.number||original.reference}}:{...d,number,details:{...original,customer:d.customer,reference:d.number||original.reference,lines,inclusive:!!lines?.length}};
   return <BillDocumentEditor key={kind+"-"+d.id+"-"+(existing?.id||"new")} onNavigate={id=>{
    if(id.startsWith('quote:')){location.href='/accounting?section=sales&doc=quote&openQuote='+encodeURIComponent(id.slice(6));return}
    const target=drafts.find(x=>x.id===id);if(target){setConversion(null);setBillPreview(false);setEditingBill(target)}
   }} converting={!existing} initialDraft={seed} quote={{id:d.quoteId,quote_no:d.details?.reference||'',jobs:{title:d.job},customers:{display_name:d.customer}}} docName={kind==='tax-invoice'?'ใบกำกับภาษี':'ใบกำกับภาษีอย่างย่อ/ใบเสร็จรับเงิน (เงินสด)'} amount={d.amount} date={d.date} due={d.due} maxCents={Math.round(d.amount*100)} onBack={()=>setConversion(null)} onClose={()=>setConversion(null)} onSave={v=>{

    const next={...seed,id:existing?.id||crypto.randomUUID(),sourceId:d.id,doc:kind,amount:v.cents/100,date:v.date,due:v.due,details:v.details,customer:v.details.customer,status:kind==='tax-invoice'?'ออกเอกสารแล้ว':'เก็บเงินแล้ว',vatMode:'inclusive' as const};
    if(persist([next,...drafts.filter(x=>x.id!==next.id)])){setConversion(null);setStatus('บันทึกเอกสารเชื่อมในเบราว์เซอร์แล้ว')}
   }}/>;
  })()}
  {creatingBill&&<BillDocumentEditor quote={{quote_no:'',customers:{},jobs:{}}} docName={doc==='cash-sale'?'ใบกำกับภาษีอย่างย่อ/ใบเสร็จรับเงิน (เงินสด)':label} amount={0} date={today()} due="" maxCents={99999999999} onBack={()=>setCreatingBill(false)} onClose={()=>setCreatingBill(false)} onSave={v=>{
   const prefix:Record<string,string>={'invoice':'DO','tax-invoice':'TX','receipt':'RC','cash-sale':'ABB','credit-note':'CN','debit-note':'DN'};
   const stem=(prefix[doc]||'DOC')+'-'+v.date.slice(0,7).replace('-','')+'-';
   const seq=Math.max(0,...drafts.filter(x=>x.number?.startsWith(stem)).map(x=>Number(x.number?.slice(stem.length))||0))+1;
   const item:Draft={id:crypto.randomUUID(),number:stem+String(seq).padStart(4,'0'),doc,customer:v.details.customer,job:v.details.project||'',date:v.date,due:v.due,amount:v.cents/100,vatMode:'inclusive',note:v.details.note||'',details:v.details,status:doc==='invoice'?'วางบิลแล้ว':doc==='cash-sale'||doc==='receipt'?'เก็บเงินแล้ว':'บันทึกแล้ว'};
   if(persist([item,...drafts])){setCreatingBill(false);setStatus('บันทึกเอกสารในเบราว์เซอร์แล้ว')}
  }}/>}
  {editingBill&&<BillDocumentEditor key={editingBill.id} onNavigate={id=>{
   if(id.startsWith('quote:')){location.href='/accounting?section=sales&doc=quote&openQuote='+encodeURIComponent(id.slice(6));return}
   const target=drafts.find(x=>x.id===id);if(target){setBillPreview(false);setEditingBill(target)}
  }} initialPreview={billPreview} initialDraft={editingBill} quote={{id:editingBill.quoteId,quote_no:editingBill.details?.reference||'',jobs:{title:editingBill.job},customers:{display_name:editingBill.customer}}} docName={groups[0].docs.find(([id])=>id===editingBill.doc)?.[1]||'ใบแจ้งหนี้'} amount={editingBill.amount} date={editingBill.date} due={editingBill.due} maxCents={Math.round(editingBill.amount*100)} onBack={()=>setEditingBill(null)} onClose={()=>setEditingBill(null)} onSave={v=>{
   const prefix:Record<string,string>={'invoice':'DO','tax-invoice':'TX','receipt':'RC','cash-sale':'ABB','credit-note':'CN','debit-note':'DN'};
   const stem=(prefix[editingBill.doc]||'DOC')+'-'+v.date.slice(0,7).replace('-','')+'-';
   const seq=Math.max(0,...drafts.filter(x=>x.number?.startsWith(stem)).map(x=>Number(x.number?.slice(stem.length))||0))+1;
   const updated={...editingBill,number:editingBill.number||stem+String(seq).padStart(4,'0'),amount:v.cents/100,date:v.date,due:v.due,details:v.details,customer:v.details.customer};
   if(persist(drafts.map(d=>d.id===updated.id?updated:d))){setEditingBill(null);setStatus('บันทึกบิลเดิมแล้ว')}
  }}/>}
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