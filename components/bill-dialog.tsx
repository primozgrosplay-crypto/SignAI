'use client';
import {useEffect,useState} from 'react';
import BillDocumentEditor from './bill-document-editor';
type Mode='full'|'deposit'|'installments'|'final';
type Doc='invoice'|'tax-invoice'|'cash-sale';
const modes:{id:Mode;title:string;description:string}[]=[
 {id:'full',title:'เต็มบิล',description:'เก็บครั้งเดียวทั้งยอด'},
 {id:'deposit',title:'มัดจำ',description:'เก็บก่อนบางส่วน งวดสุดท้ายหักให้'},
 {id:'installments',title:'แบ่งงวด',description:'ส่งงานและเก็บเงินทีละงวด'},
 {id:'final',title:'งวดสุดท้าย',description:'หักมัดจำและยอดที่บันทึกแล้ว'}
];
const docs:{id:Doc;title:string;description:string}[]=[
 {id:'invoice',title:'ใบแจ้งหนี้',description:'แจ้งยอดให้ลูกค้าก่อน'},
 {id:'tax-invoice',title:'ใบกำกับภาษี',description:'ร่างเอกสารภาษีขาย'},
 {id:'cash-sale',title:'ใบกำกับภาษีอย่างย่อ/ใบเสร็จรับเงิน (เงินสด)',description:'ร่างเอกสารขายเงินสด'}
];
const money=(n:number)=>n.toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
const key='signai-accounting-prototype-v1';
export default function BillDialog({quote,onClose,onSaved,openDocumentId}:{quote:any;onClose:()=>void;onSaved:()=>void;openDocumentId?:string}){
 const [mode,setMode]=useState<Mode>('full'),[doc,setDoc]=useState<Doc>('invoice'),[percent,setPercent]=useState(50),[unit,setUnit]=useState<'percent'|'baht'>('percent'),[value,setValue]=useState('50'),[date,setDate]=useState(()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}),[due,setDue]=useState(''),[existing,setExisting]=useState<any[]>([]),[review,setReview]=useState(false),[editing,setEditing]=useState<any>(null),[revision,setRevision]=useState(0),[message,setMessage]=useState('');
 useEffect(()=>{try{const d=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(d)){const linked=d.filter(x=>x.quoteId===quote.id&&!x.sourceId);setExisting(linked);const target=linked.find(x=>x.id===openDocumentId);if(target){setEditing(target);setDoc(target.doc||'invoice');setMode(target.billMode||'full');setReview(true)}}}catch{setMessage('อ่านร่างบิลเดิมไม่ได้')}},[quote.id,openDocumentId]);
 useEffect(()=>{const fn=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose()};window.addEventListener('keydown',fn);return()=>window.removeEventListener('keydown',fn)},[onClose]);
 const total=Math.round(Number(quote.total||0)*100),reserved=existing.reduce((s,d)=>s+Math.round(Number(d.amount||0)*100),0),remaining=Math.max(0,total-reserved),hasDeposit=existing.some(d=>d.billMode==='deposit');
 const editLimit=remaining+Math.round(Number(editing?.amount||0)*100);
 const partial=mode==='deposit'||mode==='installments';
 const amount=partial?(unit==='percent'?Math.round(total*Number(value)/100):Math.round(Number(value)*100)):remaining;
 const valid=remaining>0&&!!date&&(!due||due>=date)&&Number.isFinite(amount)&&amount>0&&amount<=remaining&&(!partial||unit!=='percent'||Number(value)<=100)&&(mode!=='final'||hasDeposit);
 const preset=(n:number)=>{setUnit('percent');setValue(String(n))};
 const useRemaining=()=>{setUnit('baht');setValue((remaining/100).toFixed(2))};
 const selectMode=(m:Mode)=>{setMode(m);setReview(false);setMessage('');setUnit('percent');setValue('50')};
 function confirm(edited?:{cents:number;date:string;due:string;details:any}){
  if((!editing&&!valid)||edited&&(edited.cents<=0||edited.cents>editLimit))return;
  try{
   const all=JSON.parse(localStorage.getItem(key)||'[]');if(!Array.isArray(all))throw Error();
   const current=all.filter((d:any)=>d.quoteId===quote.id&&!d.sourceId);
   const currentCents=current.reduce((s:number,d:any)=>s+Math.round(Number(d.amount||0)*100),0);
   if(currentCents!==reserved){setMessage('ยอดร่างเปลี่ยนแล้ว กรุณาปิดและเปิดใหม่');setReview(false);return}
   const n=1,part=edited?.cents??amount;
   const prefix=doc==='invoice'?'DO':doc==='tax-invoice'?'TX':'ABB';
   const period=(edited?.date||date).slice(0,7).replace('-','');
   const stem=prefix+'-'+period+'-';
   const seq=Math.max(0,...all.map((d:any)=>String(d.number||'').startsWith(stem)?Number(String(d.number).slice(stem.length))||0:0))+1;
   const number=editing?.number||stem+String(seq).padStart(4,'0');
   const rows=Array.from({length:n},(_,i)=>({id:editing?.id||crypto.randomUUID(),number,quoteId:quote.id,billMode:mode,doc,customer:edited?.details?.customer||quote.customers?.display_name||'ไม่ระบุลูกค้า',job:quote.jobs?.title||'',date:edited?.date||date,due:edited?.due??due,details:edited?.details,amount:part/100,vatMode:'inclusive',note:'จาก '+quote.quote_no+' · '+modes.find(m=>m.id===mode)?.title+(n>1?' '+(i+1)+'/'+n:'')}));
   const next=[...rows,...all.filter((d:any)=>d.id!==editing?.id)];
   localStorage.setItem(key,JSON.stringify(next));
   setExisting(next.filter((d:any)=>d.quoteId===quote.id&&!d.sourceId));setEditing(rows[0]);setRevision(r=>r+1);setReview(true);setMessage('');onSaved();
  }catch{setMessage('บันทึกร่างไม่ได้')}
 }
 const docName=docs.find(d=>d.id===doc)!.title;
 if(review)return <BillDocumentEditor key={(editing?.id||"new")+"-"+revision} initialDraft={editing} quote={quote} docName={docName} amount={editing?Number(editing.amount):amount/100} date={editing?.date||date} due={editing?.due??due} onBack={()=>{setReview(false);setEditing(null);setMessage('')}} onClose={onClose} onSave={edited=>confirm(edited)} maxCents={editLimit} saveError={message}/>;
 return <div className="accounting-modal" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><div className="bill-dialog" role="dialog" aria-modal="true" aria-label="ออกบิล">
  <header className="bill-dialog-head"><div><h2>ออกบิลจาก {quote.quote_no}</h2><small>{quote.customers?.display_name||'ไม่ระบุลูกค้า'}</small></div><button onClick={onClose} aria-label="ปิด">×</button></header>
  <div className="bill-dialog-body">
   <div className="bill-summary">{[['ยอดใบเสนอราคา',total],['บันทึกแล้ว',reserved],['เหลือ',remaining]].map(([label,value])=><div key={label}><small>{label}</small><b>{money(Number(value)/100)}</b></div>)}</div>
   {!!existing.length&&<div className="bill-existing"><h3>บิลที่บันทึกไว้</h3>{existing.map(d=><div key={d.id}><span><b>{docs.find(x=>x.id===d.doc)?.title||'ใบแจ้งหนี้'}</b><small>{modes.find(x=>x.id===d.billMode)?.title||'ร่าง'} · {d.date}</small></span><strong>{money(Number(d.amount||0))}</strong><button onClick={()=>{setEditing(d);setDoc(d.doc||'invoice');setMode(d.billMode||'full');setMessage('');setReview(true)}}>ดู / แก้ไข</button></div>)}</div>}
   {review?<div className="bill-review"><h3>ตรวจ{docName}</h3><p>{modes.find(m=>m.id===mode)?.title} · {money(amount/100)} บาท</p><p>บันทึกเป็นร่างในเบราว์เซอร์ ยังไม่ออกเอกสารจริง</p></div>:<>
    <h3>เก็บเงินแบบไหน</h3><div className="bill-options">{modes.map(m=><button key={m.id} disabled={remaining===0||m.id==='final'&&!hasDeposit} className={mode===m.id?'selected':''} onClick={()=>selectMode(m.id)}><b>{m.title}</b><small>{m.id==='final'&&!hasDeposit?'ยังไม่มีมัดจำให้หัก':m.description}</small></button>)}</div>
    {partial&&<div className="bill-amount-field"><h3>{mode==='deposit'?'มัดจำเท่าไหร่':'งวดนี้เท่าไหร่'} <small>(รวม VAT)</small></h3>
     <div className="bill-amount-controls"><input aria-label="จำนวนเงินหรือเปอร์เซ็นต์" type="number" min="0" step="0.01" value={value} onChange={e=>setValue(e.target.value)}/>
      <div className="bill-unit">{(['percent','baht'] as const).map(u=><button key={u} className={unit===u?'selected':''} onClick={()=>setUnit(u)}>{u==='percent'?'%':'บาท'}</button>)}</div>
      {[30,50,70].map(n=><button className="bill-preset" key={n} onClick={()=>preset(n)}>{n}%</button>)}
      {mode==='installments'&&<button className="bill-preset" onClick={useRemaining}>ที่เหลือทั้งหมด</button>}
     </div></div>}
    <h3>ออกเป็นเอกสารอะไร</h3><div className="bill-options bill-docs">{docs.map(d=><button key={d.id} className={doc===d.id?'selected':''} onClick={()=>setDoc(d.id)}><b>{d.title}</b><small>{d.description}</small></button>)}</div>
    <div className="bill-dates"><label>วันที่เอกสาร<input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label><label>ครบกำหนด <small>(ไม่บังคับ)</small><input type="date" value={due} onChange={e=>setDue(e.target.value)}/></label></div>
   </>}
   {message&&<p role="alert">{message}</p>}
  </div>
  <footer className="bill-dialog-foot"><div><small>บิลใบนี้</small><b>{money((Number.isFinite(amount)?amount:0)/100)} บาท</b>{partial&&valid&&<small>เหลืออีก {money(remaining-amount>0?(remaining-amount)/100:0)}</small>}</div><button disabled={!valid} onClick={()=>{setEditing(null);setMessage('');setReview(true)}}>{review?'บันทึกร่าง':('ตรวจ'+docName+({full:'เต็มบิล',deposit:'มัดจำ',installments:'แบ่งงวด',final:'งวดสุดท้าย'}[mode]))}</button>{review&&<button onClick={()=>setReview(false)}>กลับ</button>}</footer>
 </div></div>
}
