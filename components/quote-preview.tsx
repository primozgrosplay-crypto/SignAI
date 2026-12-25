'use client';
import {createPortal} from 'react-dom';
import {useEffect,useState} from 'react';
import {A4Preview} from './a4-document';
const money=(n:any)=>Number(n||0).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
export default function QuotePreview({quote:q,history,onSelect,onClose,onEdit,startA4=false}:{quote:any;history:any[];startA4?:boolean;onSelect:(q:any)=>void;onClose:()=>void;onEdit:()=>void}){
 const [a4,setA4]=useState(startA4);
 const [company,setCompany]=useState<any>({name:'SignAI'}),[error,setError]=useState(''),[sending,setSending]=useState(false);
 useEffect(()=>{fetch('/api/quote-company',{cache:'no-store'}).then(r=>r.json()).then(d=>{if(d.error)setError(d.error);else setCompany(d)}).catch(()=>setError('โหลดข้อมูลร้านไม่ได้'))},[]);
 async function send(){
  const id=q.jobs?.conversation_id;
  if(!id){setError('งานนี้ไม่มีบทสนทนาที่เชื่อมไว้');return}
  if(!window.confirm('ส่งสรุปใบเสนอราคานี้ไปยัง Facebook จริงใช่ไหม?'))return;
  setSending(true);
  try{const body='ใบเสนอราคา '+q.quote_no+'\nงาน '+(q.jobs?.title||'')+'\nยอดรวม '+money(q.total)+' บาท'+(q.valid_until?'\nใช้ได้ถึง '+q.valid_until:'');
   const r=await fetch('/api/facebook/send',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({conversation_id:id,body})});
   const d=await r.json();setError(r.ok?'ส่งสรุปผ่าน Facebook แล้ว':d.error||'ส่งไม่สำเร็จ');
  }catch{setError('ส่งไม่สำเร็จ')}finally{setSending(false)}
 }
 return createPortal(<div className="quote-overlay" id="quote-print-root"><div className="quote-preview-shell">
  <div className="quote-preview-tools">{history.length>1&&<select aria-label="ประวัติเวอร์ชัน" value={q.id} onChange={e=>onSelect(history.find(x=>x.id===e.target.value))}>{[...history].sort((a,b)=>b.version-a.version).map(x=><option key={x.id} value={x.id}>เวอร์ชัน {x.version} · {x.quote_no}</option>)}</select>}{q.status==='accepted'&&<a className="secondary-btn" href={'/finance?'+new URLSearchParams({job:q.job_id,quote:q.quote_no}).toString()}>บันทึกรับเงิน / มัดจำ</a>}<button className="secondary-btn" onClick={onClose}>ปิด</button><button className="secondary-btn" onClick={()=>setA4(true)}>ดาวน์โหลด</button><button className="primary-btn" onClick={()=>setA4(true)}>พิมพ์ / บันทึก PDF</button><button className="secondary-btn" onClick={onEdit}>สร้างเวอร์ชันแก้ไข</button><button className="secondary-btn" disabled={sending||!q.jobs?.conversation_id} onClick={send}>ส่งสรุปผ่าน Facebook</button></div>
  {error&&<p className="quote-preview-message">{error}</p>}
  <article className="quote-paper"><div className="quote-paper-head"><div>{/^https:\/\//i.test(company.logo_url||'')&&<img src={company.logo_url} alt="โลโก้ร้าน"/>}<h2>{company.name}</h2><p>{company.address}</p><p>{company.tax_id&&'เลขผู้เสียภาษี '+company.tax_id} {company.phone&&'โทร. '+company.phone}</p></div><div><h1>ใบเสนอราคา</h1><p>{q.quote_no}</p><p>เวอร์ชัน {q.version}</p></div></div>
  <hr/><div className="quote-paper-head"><div><b>ลูกค้า</b><p>{q.customers?.display_name||'—'}</p><p>{q.customers?.billing_address}</p><p>{q.customers?.tax_id&&'เลขผู้เสียภาษี '+q.customers.tax_id}</p><p>งาน {q.jobs?.title}</p></div><div><p>วันที่ {new Date(q.created_at).toLocaleDateString('th-TH')}</p><p>ใช้ได้ถึง {q.valid_until?new Date(q.valid_until+'T12:00:00').toLocaleDateString('th-TH'):'—'}</p></div></div>
  <table><thead><tr><th>รายการ</th><th>จำนวน</th><th>ราคา/หน่วย</th><th>รวม</th></tr></thead><tbody>{[...(q.quote_items||[])].sort((a,b)=>a.position-b.position).map((l,i)=><tr key={l.id||i}><td>{l.description}</td><td>{l.quantity}</td><td>{money(l.unit_price)}</td><td>{money(l.line_total)}</td></tr>)}</tbody></table>
  <div className="quote-paper-totals"><p>ก่อน VAT {money(q.subtotal)}</p><p>VAT {q.vat_rate}% {money(q.vat_amount)}</p><b>ยอดรวม {money(q.total)} บาท</b></div>
  {q.note&&<p>หมายเหตุ {q.note}</p>}<div className="quote-signature">ลงชื่อ ______________________<p>{company.signer||'ผู้เสนอราคา'}</p></div></article>
  {a4&&<A4Preview onClose={()=>setA4(false)} data={{title:'ใบเสนอราคา',number:q.quote_no,date:String(q.created_at||'').slice(0,10),due:q.valid_until,customer:q.customers?.display_name||'',address:q.customers?.billing_address,taxId:q.customers?.tax_id,project:q.jobs?.title,company,lines:[...(q.quote_items||[])].sort((a,b)=>a.position-b.position).map(l=>({name:l.description,qty:Number(l.quantity),unit:'รายการ',price:Number(l.unit_price),total:Number(l.line_total)})),subtotal:Number(q.subtotal),vat:Number(q.vat_amount),vatRate:Number(q.vat_rate||0),total:Number(q.total),note:q.note}}/>}
 </div></div>,document.body);
}