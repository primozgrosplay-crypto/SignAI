'use client';
import {useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import {A4Preview,A4Data} from './a4-document';
const money=(n:number)=>n.toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
type Line={description:string;quantity:string;unit_price:string};
export default function QuoteDocumentEditor({quote:q,onClose,onSaved}:{quote:any;onClose:()=>void;onSaved:()=>void}){
 const [linked,setLinked]=useState<any[]>([]);
 useEffect(()=>{try{const all=JSON.parse(localStorage.getItem('signai-accounting-prototype-v1')||'[]');if(Array.isArray(all))setLinked(all.filter(x=>x.quoteId===q.id))}catch{}},[q.id]);
 const [lines,setLines]=useState<Line[]>(()=>{const a=[...(q.quote_items||[])].sort((a,b)=>a.position-b.position).map(l=>({description:String(l.description||''),quantity:String(l.quantity??1),unit_price:String(l.unit_price??'')}));return a.length?a:[{description:q.jobs?.title||'',quantity:'1',unit_price:''}]});
 const [mode,setMode]=useState(q.price_mode||'exclusive'),[due,setDue]=useState(q.valid_until||''),[note,setNote]=useState(q.note||''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[locked,setLocked]=useState(false),[preview,setPreview]=useState(false),[company,setCompany]=useState<A4Data['company']>();
 useEffect(()=>{fetch('/api/quote-company',{cache:'no-store'}).then(r=>r.json()).then(d=>{if(!d.error)setCompany(d)}).catch(()=>{})},[]);
 const raw=Math.round(lines.reduce((s,l)=>s+(Number(l.quantity)||0)*(Number(l.unit_price)||0),0)*100)/100;
 const subtotal=mode==='inclusive'?Math.round(raw/1.07*100)/100:raw;
 const vat=mode==='inclusive'?Math.round((raw-subtotal)*100)/100:Math.round(raw*.07*100)/100;
 const total=mode==='inclusive'?raw:Math.round((raw+vat)*100)/100;
 function update(i:number,patch:Partial<Line>){setLines(a=>a.map((l,k)=>i===k?{...l,...patch}:l))}
 async function save(){
  if(!q.job_id||lines.some(l=>!l.description.trim()||!Number.isFinite(Number(l.quantity))||Number(l.quantity)<=0||!Number.isFinite(Number(l.unit_price))||Number(l.unit_price)<0||l.unit_price==='')){setError('กรุณากรอกรายการ จำนวน และราคาให้ครบ');return}
  setBusy(true);setError('');
  try{const r=await fetch('/api/data',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:q.duplicate?'create_quote':'update_quote',id:q.id,job_id:q.job_id,price_mode:mode,items:lines.map(l=>({...l,quantity:Number(l.quantity),unit_price:Number(l.unit_price)})),valid_until:due||null,note})});const d=await r.json();if(!r.ok)throw Error(d.error||'บันทึกไม่ได้');onSaved()}catch(e:any){setError(e.message||'บันทึกไม่ได้')}finally{setBusy(false)}
 }
 const data:A4Data={title:'ใบเสนอราคา',number:q.quote_no,date:String(q.created_at||'').slice(0,10),due,customer:q.customers?.display_name||'',address:q.customers?.billing_address,taxId:q.customers?.tax_id,branch:q.customers?.tax_branch,project:q.jobs?.title,company,lines:lines.map(l=>({name:l.description,qty:Number(l.quantity)||0,unit:'รายการ',price:Number(l.unit_price)||0,total:Math.round(Number(l.quantity)*Number(l.unit_price)*100)/100})),subtotal,vat,vatRate:7,total,note};
 return createPortal(<div className="quote-editor-screen" role="dialog" aria-modal="true" aria-label="แก้ไขใบเสนอราคา">
  <header><div><h2>{q.duplicate?'สร้างซ้ำใบเสนอราคา':'แก้ไขใบเสนอราคา'} {q.quote_no}</h2><small>งาน {q.jobs?.title||'—'}</small></div><div>{locked?<><button onClick={()=>setPreview(true)}>พิมพ์ / PDF</button><button className="primary-btn" onClick={()=>setLocked(false)}>ปลดล็อกแก้ไข</button></>:<button className="primary-btn" disabled={busy} onClick={()=>void save()}>{busy?'กำลังบันทึก…':'บันทึก'}</button>}<button onClick={onClose}>ปิดหน้าต่าง</button></div></header>
  {!!linked.length&&<div className="bill-linked-bar bill-document-chain"><span>♧ สายเอกสารเชื่อมโยง</span><b className="bill-chain-current">{q.quote_no}</b>{linked.map(d=><span className="bill-chain-step" key={d.id}><span>→</span><button onClick={()=>{location.href='/accounting?section=sales&doc='+encodeURIComponent(d.doc)+'&openBill='+encodeURIComponent(d.id)}}>{d.number||'ใบแจ้งหนี้'} · {d.status||'บันทึกแล้ว'}</button></span>)}</div>}
 <main className="quote-editor-content">{error&&<p role="alert" className="dash-error">{error}</p>}<fieldset disabled={locked} className="bill-editor-body">
   <div className="bill-editor-top"><div className="bill-editor-fields">
    <label>ชื่อลูกค้า<input readOnly value={q.customers?.display_name||''}/></label>
    <label>ที่อยู่<textarea readOnly value={q.customers?.billing_address||''}/></label>
    <div className="bill-editor-inline"><label>รหัสไปรษณีย์<input readOnly value={q.customers?.postcode||''}/></label><label>เลขประจำตัวผู้เสียภาษี<input readOnly value={q.customers?.tax_id||''}/></label><label>สาขา<input readOnly value={q.customers?.tax_branch||''}/></label></div>
   </div><div className="bill-editor-fields"><div className="bill-editor-total">จำนวนเงินรวมทั้งสิ้น <b>{money(total)}</b></div>
    <label>วันที่<input type="date" readOnly value={String(q.created_at||'').slice(0,10)}/></label>
    <label>ใช้ได้ถึง<input type="date" value={due} onChange={e=>setDue(e.target.value)}/></label>
    <label>สกุลเงิน<select defaultValue="THB"><option value="THB">THB - บาท</option></select></label>
   </div></div>
   <div className="bill-editor-inline bill-editor-fields"><label>ชื่องาน<input readOnly value={q.jobs?.title||''}/></label><label>เลขที่เอกสาร<input readOnly value={q.quote_no}/></label><label>ราคาสินค้า<select value={mode} onChange={e=>setMode(e.target.value)}><option value="exclusive">ราคาไม่รวมภาษี</option><option value="inclusive">ราคารวมภาษี</option></select></label></div>
   <div className="bill-editor-lines quote-editor-lines"><div className="quote-editor-line-head"><span>สินค้า / รายละเอียด</span><span>จำนวน</span><span>ราคาต่อหน่วย</span><span>รวม</span><span/></div>
    {lines.map((l,i)=><div className="quote-editor-line" key={i}><input aria-label="รายการ" value={l.description} onChange={e=>update(i,{description:e.target.value})}/><input aria-label="จำนวน" type="number" min=".01" step=".01" value={l.quantity} onChange={e=>update(i,{quantity:e.target.value})}/><input aria-label="ราคาต่อหน่วย" type="number" min="0" step=".01" value={l.unit_price} onChange={e=>update(i,{unit_price:e.target.value})}/><b>{money((Number(l.quantity)||0)*(Number(l.unit_price)||0))}</b><button disabled={lines.length===1} onClick={()=>setLines(a=>a.filter((_,k)=>k!==i))}>ลบ</button></div>)}
    <button onClick={()=>setLines(a=>[...a,{description:'',quantity:'1',unit_price:''}])}>＋ เพิ่มรายการ</button>
   </div>
   <div className="bill-editor-bottom"><div className="bill-editor-fields"><label>หมายเหตุ<textarea value={note} onChange={e=>setNote(e.target.value)}/></label></div>
    <div className="bill-editor-totals"><p>รวมเป็นเงิน <b>{money(subtotal)}</b></p><p>ภาษีมูลค่าเพิ่ม 7% <b>{money(vat)}</b></p><p><strong>จำนวนเงินรวมทั้งสิ้น</strong><b>{money(total)}</b></p></div>
   </div>
  </fieldset><p>บันทึกเป็นเวอร์ชันใหม่โดยเก็บเอกสารเดิมไว้</p></main>
  {preview&&<A4Preview data={data} onClose={()=>setPreview(false)}/>}
 </div>,document.body);
}
