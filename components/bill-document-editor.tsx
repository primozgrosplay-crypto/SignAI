'use client';
import {useEffect,useRef,useState} from 'react';
import {A4Preview,A4Data} from './a4-document';
type Line={name:string;description:string;qty:number;unit:string;price:number;discount:number;vat:"seven"|"zero"|"exempt"};
type Edited={cents:number;date:string;due:string;details:any};
const round=(n:number)=>Math.round((n+Number.EPSILON)*100)/100;
const money=(n:number)=>n.toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
export default function BillDocumentEditor({quote,docName,amount,date:initialDate,due:initialDue,onBack,onClose,onSave,maxCents,saveError,initialDraft,initialPreview=false,converting=false,onNavigate}:{quote:any;docName:string;amount:number;date:string;due:string;onBack:()=>void;onClose:()=>void;onSave:(data:Edited)=>void;maxCents:number;saveError?:string;initialDraft?:any;initialPreview?:boolean;converting?:boolean;onNavigate?:(id:string)=>void}){
 const fileInput=useRef<HTMLInputElement>(null);
 const [dragging,setDragging]=useState(false);
 const [locked,setLocked]=useState(!!initialDraft&&!converting&&['tax-invoice','cash-sale'].includes(initialDraft.doc));
 const [confirming,setConfirming]=useState(false);
 const [preview,setPreview]=useState(initialPreview),[company,setCompany]=useState<A4Data['company']>();
 useEffect(()=>{fetch('/api/quote-company',{cache:'no-store'}).then(r=>r.json()).then(d=>{if(!d.error)setCompany(d)}).catch(()=>{})},[]);
 const [ancestors,setAncestors]=useState<any[]>([]),[children,setChildren]=useState<any[]>([]);
 useEffect(()=>{
  try{
   const all=JSON.parse(localStorage.getItem('signai-accounting-prototype-v1')||'[]');
   if(!Array.isArray(all)){setAncestors([]);return}
   let id=converting?initialDraft?.id:initialDraft?.sourceId;
   const chain:any[]=[],seen=new Set<string>();
   while(id&&!seen.has(id)){seen.add(id);const d=all.find((x:any)=>x.id===id);if(!d)break;chain.unshift(d);id=d.sourceId}
   setAncestors(chain);
   const descendants:any[]=[];
   const visited=new Set<string>([initialDraft?.id,...chain.map(x=>x.id)].filter(Boolean));
   function walk(parent:string){for(const child of all){if(child.sourceId===parent&&!visited.has(child.id)){visited.add(child.id);descendants.push(child);walk(child.id)}}}
   if(!converting&&initialDraft?.id)walk(initialDraft.id);
   setChildren(descendants);
  }catch{setAncestors([])}
 },[initialDraft,converting]);
 const quoteId=initialDraft?.quoteId||quote.id;
 const quoteNumber=String(quote.quote_no||'').startsWith('QT')?quote.quote_no:ancestors.map(a=>a.details?.reference).find(n=>String(n||'').startsWith('QT'))||initialDraft?.details?.reference;
 const rate=7;
 const saved=initialDraft?.details||{};
 const [customer,setCustomer]=useState(saved.customer||quote.customers?.display_name||''),[address,setAddress]=useState(saved.address||quote.customers?.billing_address||''),[postcode,setPostcode]=useState(saved.postcode||''),[taxId,setTaxId]=useState(saved.taxId||quote.customers?.tax_id||''),[branch,setBranch]=useState(saved.branch||'สำนักงานใหญ่');
 const [date,setDate]=useState(initialDate),[due,setDue]=useState(initialDue),[credit,setCredit]=useState(saved.credit??0),[hideDate,setHideDate]=useState(saved.hideDate??false),[language,setLanguage]=useState(saved.language||'th'),[salesperson,setSalesperson]=useState(saved.salesperson||''),[project,setProject]=useState(saved.project||quote.jobs?.title||''),[reference,setReference]=useState(saved.reference||quote.quote_no),[warehouse,setWarehouse]=useState(saved.warehouse||'คลังสินค้า');
 const [note,setNote]=useState(saved.note||quote.note||''),[internal,setInternal]=useState(saved.internal||''),[signature,setSignature]=useState(saved.signature??true),[vat,setVat]=useState(initialDraft?saved.vatRate!==0:true),[inclusive,setInclusive]=useState(saved.inclusive??false),[withholding,setWithholding]=useState(saved.withholding??false),[whtRate,setWhtRate]=useState(saved.whtRate??3),[images,setImages]=useState<string[]>(saved.images||[]),[tools,setTools]=useState(false),[more,setMore]=useState(false),[error,setError]=useState('');
 const [lines,setLines]=useState<Line[]>(()=>{
  if(Array.isArray(saved.lines)&&saved.lines.length)return saved.lines;
  const items=Array.isArray(quote.quote_items)?[...quote.quote_items].sort((a:any,b:any)=>a.position-b.position):[];
  if(items.length&&Number(quote.vat_amount||0)>0&&Math.abs(amount-Number(quote.total))<0.005)return items.map((l:any)=>({name:l.description,description:'',qty:Number(l.quantity),unit:'รายการ',price:round(Number(l.unit_price)/(quote.price_mode==='inclusive'?1+rate/100:1)),discount:0,vat:"seven"}));
  return [{name:quote.jobs?.title||'',description:quote.quote_no?'อ้างอิง '+quote.quote_no:'',qty:1,unit:'รายการ',price:round(amount/(1+rate/100)),discount:0,vat:"seven"}];
 });
 const lineBase=(l:Line)=>round(l.qty*l.price*(1-l.discount/100));
 const subtotal=round(lines.reduce((s,l)=>s+lineBase(l),0));
 const baseFor=(kind:Line['vat'])=>round(lines.filter(l=>l.vat===kind).reduce((s,l)=>s+lineBase(l),0));
 const seven=baseFor('seven'),zero=baseFor('zero'),exempt=baseFor('exempt');
 const taxableBase=inclusive?round(seven/(1+rate/100)):seven;
 const vatAmount=vat?round(inclusive?seven-taxableBase:seven*rate/100):0;
 const total=round(subtotal+(inclusive?0:vatAmount)),wht=withholding?round((subtotal-(inclusive?vatAmount:0))*whtRate/100):0;
 function update(i:number,patch:Partial<Line>){setLines(xs=>xs.map((x,k)=>k===i?{...x,...patch}:x))}
 function changePriceMode(next:boolean){
  if(next===inclusive)return;
  setLines(xs=>xs.map(l=>({...l,price:l.vat!=='seven'?l.price:round(next?l.price*(1+rate/100):l.price/(1+rate/100))})));setInclusive(next);
 }
 function changeCredit(n:number){setCredit(n);if(!date||!Number.isInteger(n)||n<0||n>3650)return;const d=new Date(date+'T12:00:00');d.setDate(d.getDate()+n);setDue([d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'))}
 async function addImages(files:FileList|null){
  if(!files)return;
  const selected=Array.from(files);
  if(images.length+selected.length>10||selected.some(f=>!f.type.startsWith('image/')||f.size>500000)){setError('แนบรูปได้ไม่เกิน 10 รูป รูปละ 500 KB');return}
  try{const data=await Promise.all(selected.map(f=>new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=reject;r.readAsDataURL(f)})));setImages(x=>[...x,...data]);setError('')}catch{setError('อ่านรูปไม่ได้')}
 }
 function save(){
  const cents=Math.round(total*100);
  if(!customer.trim()||!date||due&&due<date||!Number.isFinite(whtRate)||whtRate<0||whtRate>100||lines.some(l=>!l.name.trim()||!Number.isFinite(l.qty)||l.qty<=0||!Number.isFinite(l.price)||l.price<0||l.discount<0||l.discount>100)||cents<=0||cents>maxCents){setError('ตรวจสอบข้อมูลลูกค้า วันที่ รายการ ส่วนลด และยอดรวมที่ต้องไม่เกินยอดคงเหลือ');return}
  setConfirming(true);
 }
 function commit(){
  const cents=Math.round(total*100);
  setConfirming(false);
  onSave({cents,date,due,details:{customer,address,postcode,taxId,branch,lines,vatRate:vat?rate:0,note,internal,signature,reference,credit,hideDate,language,salesperson,project,warehouse,inclusive,withholding,whtRate,wht,images}});
 }
 const escapeHtml=(v:unknown)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]||c));
 function documentHtml(){
  return '<!doctype html><html lang="th"><meta charset="utf-8"><title>'+escapeHtml(docName)+' '+escapeHtml(quote.quote_no)+'</title><style>body{font:16px system-ui,sans-serif;max-width:900px;margin:40px auto;color:#17233b}table{width:100%;border-collapse:collapse}td,th{padding:10px;border-bottom:1px solid #ddd;text-align:left}h1{color:#5036bf}</style><h1>'+escapeHtml(docName)+'</h1><p>'+escapeHtml(quote.quote_no)+' · '+escapeHtml(date)+'</p><h2>'+escapeHtml(customer)+'</h2><p>'+escapeHtml(address)+' '+escapeHtml(postcode)+'</p><p>เลขประจำตัวผู้เสียภาษี '+escapeHtml(taxId)+' · '+escapeHtml(branch)+'</p><table><tr><th>รายการ</th><th>จำนวน</th><th>ราคา</th><th>รวม</th></tr>'+lines.map(l=>'<tr><td>'+escapeHtml(l.name)+'<br>'+escapeHtml(l.description)+'</td><td>'+l.qty+'</td><td>'+money(l.price)+'</td><td>'+money(lineBase(l))+'</td></tr>').join('')+'</table><p>ภาษี '+money(vatAmount)+'</p><h2>รวม '+money(total)+' บาท</h2><p>'+escapeHtml(note)+'</p><small>ร่างเอกสาร</small></html>';
 }
 function download(){
  const url=URL.createObjectURL(new Blob([documentHtml()],{type:'text/html;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download=quote.quote_no+'-draft.html';a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 async function share(){
  const file=new File([documentHtml()],quote.quote_no+'-draft.html',{type:'text/html'});
  if(navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file]})}catch(e){if(!(e instanceof Error&&e.name==='AbortError'))setError('แชร์ไม่ได้ กรุณาดาวน์โหลดเอกสาร')}}else{setError('เบราว์เซอร์นี้ไม่รองรับการแชร์ไฟล์ กรุณาใช้ดาวน์โหลด')}
 }
 return <div className="bill-editor-overlay"><section className="bill-editor" role="dialog" aria-modal="true" aria-label={'ตรวจ'+docName}>
  <header className="bill-editor-header"><div><h2>{converting?'สร้าง':initialDraft?'แก้ไข':'สร้าง'}{docName}{initialDraft?.number?' '+initialDraft.number:''}</h2><small>{quote.quote_no?'อ้างอิง '+quote.quote_no:''}{converting?' · กำลังสร้างเอกสาร':initialDraft?' · บันทึกไว้แล้ว':' · ร่าง'}</small></div><div>
   {locked&&<><button onClick={()=>setPreview(true)}>ดาวน์โหลด</button><button onClick={()=>setPreview(true)}>พิมพ์</button><button onClick={()=>void share()}>แชร์ไฟล์</button></>}
   <button onClick={()=>setTools(!tools)}>เครื่องมือ ▾</button>{tools&&<button onClick={()=>setPreview(true)}>พิมพ์ร่าง</button>}
   <button onClick={onBack}>ย้อนกลับ</button><button onClick={onClose}>ปิดหน้าต่าง</button>{locked?<button className="bill-editor-save" onClick={()=>setLocked(false)}>ปลดล็อกแก้ไข</button>:<button className="bill-editor-save" onClick={save}>บันทึก</button>}</div></header>
  {(initialDraft||converting)&&<div className="bill-linked-bar bill-document-chain">
   <span>♧ สายเอกสารเชื่อมโยง</span>
   {quoteId&&<><button onClick={()=>onNavigate?onNavigate('quote:'+quoteId):onBack()}>{String(quoteNumber||'').startsWith('QT')?quoteNumber:'ใบเสนอราคา'} · ดำเนินการแล้ว</button><span>→</span></>}
   {ancestors.map(a=><span className="bill-chain-step" key={a.id}><button onClick={()=>onNavigate?onNavigate(a.id):onBack()}>{a.number||'ใบแจ้งหนี้'} · {a.status||'วางบิลแล้ว'}</button><span>→</span></span>)}
   <b className="bill-chain-current">{converting?'':initialDraft?.number||''} {converting?'กำลังออกเอกสาร':docName}</b>
   {children.map(a=><span className="bill-chain-step" key={a.id}><span>→</span><button onClick={()=>onNavigate?onNavigate(a.id):onBack()}>{a.number||'เอกสาร'} · {a.status||'บันทึกแล้ว'}</button></span>)}
   <small>คลิกเลขเอกสารเพื่อเปิดเอกสารที่เชื่อมไว้</small>
  </div>}

  <fieldset disabled={locked} className="bill-editor-body">
   <div className="bill-editor-top"><div className="bill-editor-fields">
    <label>ชื่อลูกค้า<input value={customer} onChange={e=>setCustomer(e.target.value)}/></label>
    <label>ที่อยู่<textarea value={address} onChange={e=>setAddress(e.target.value)}/></label>
    <div className="bill-editor-inline"><label>รหัสไปรษณีย์<input value={postcode} onChange={e=>setPostcode(e.target.value)}/></label><label>เลขประจำตัวผู้เสียภาษี<input value={taxId} onChange={e=>setTaxId(e.target.value)}/></label><label>สาขา<input value={branch} onChange={e=>setBranch(e.target.value)}/></label></div>
   </div><div className="bill-editor-fields"><div className="bill-editor-total">จำนวนเงินรวมทั้งสิ้น <b>{money(total)}</b></div>
    <label>วันที่<input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label>
    <label className="bill-check"><input type="checkbox" checked={hideDate} onChange={e=>setHideDate(e.target.checked)}/> ไม่พิมพ์วันที่ในเอกสาร</label>
    <label>ภาษาเอกสาร<select value={language} onChange={e=>setLanguage(e.target.value)}><option value="th">ไทย</option><option value="en">English</option></select></label>
    <label>เครดิต (วัน)<input type="number" min="0" value={credit} onChange={e=>changeCredit(Number(e.target.value))}/></label>
    <label>ครบกำหนด<input type="date" value={due} onChange={e=>setDue(e.target.value)}/></label>
    <label>พนักงานขาย<input value={salesperson} onChange={e=>setSalesperson(e.target.value)}/></label>
    <label>สกุลเงิน<select value="THB" onChange={()=>{}}><option value="THB">THB - บาท</option></select></label>
   </div></div>
   <div className="bill-editor-inline bill-editor-fields"><label>โปรเจ็ค<input value={project} onChange={e=>setProject(e.target.value)}/></label><label>เลขที่อ้างอิง<input value={reference} onChange={e=>setReference(e.target.value)}/></label>
    <label>ราคาสินค้า<select value={inclusive?'in':'ex'} onChange={e=>changePriceMode(e.target.value==='in')}><option value="ex">ราคาไม่รวมภาษี</option><option value="in">ราคารวมภาษี</option></select></label>
    <label>คลังสินค้า<input value={warehouse} onChange={e=>setWarehouse(e.target.value)}/></label>
   </div>
   <div className="bill-editor-lines"><div className="bill-editor-line-head"><span>สินค้า / รายละเอียด</span><span>จำนวน</span><span>หน่วย</span><span>ราคาต่อหน่วย</span><span>ส่วนลด %</span><span>รวม / VAT</span><span/></div>
    {lines.map((l,i)=><div className="bill-editor-line" key={i}><div><input aria-label="ชื่อรายการ" value={l.name} onChange={e=>update(i,{name:e.target.value})}/><textarea aria-label="รายละเอียด" value={l.description} onChange={e=>update(i,{description:e.target.value})}/></div>
     <input aria-label="จำนวน" type="number" min=".01" step=".01" value={l.qty} onChange={e=>update(i,{qty:Number(e.target.value)})}/><input aria-label="หน่วย" value={l.unit} onChange={e=>update(i,{unit:e.target.value})}/>
     <input aria-label="ราคาต่อหน่วย" type="number" min="0" step=".01" value={l.price} onChange={e=>update(i,{price:Number(e.target.value)})}/>
     <input aria-label="ส่วนลด" type="number" min="0" max="100" value={l.discount} onChange={e=>update(i,{discount:Number(e.target.value)})}/>
     <div className="bill-line-total"><b>{money(lineBase(l))}</b><select aria-label="ประเภท VAT รายการ" value={l.vat} onChange={e=>update(i,{vat:e.target.value as Line['vat']})}><option value="seven">VAT 7%</option><option value="zero">VAT 0%</option><option value="exempt">ยกเว้น VAT</option></select></div>
     <button disabled={lines.length===1} onClick={()=>setLines(xs=>xs.filter((_,k)=>k!==i))}>ลบ</button></div>)}
    <button onClick={()=>setLines(xs=>[...xs,{name:'',description:'',qty:1,unit:'รายการ',price:0,discount:0,vat:"seven"}])}>＋ เพิ่มแถวรายการ</button>
   </div>
   <div className="bill-editor-bottom"><div className="bill-editor-fields"><label className="bill-check"><input type="checkbox" checked={signature} onChange={e=>setSignature(e.target.checked)}/> แสดงลายเซ็น / ตราประทับ</label>
    <label>หมายเหตุ<textarea value={note} onChange={e=>setNote(e.target.value)}/></label><label>โน้ตภายในบริษัท<textarea value={internal} onChange={e=>setInternal(e.target.value)}/></label>
   </div><div className="bill-editor-totals"><p>รวมเป็นเงิน <b>{money(round(lines.reduce((s,l)=>s+round(l.qty*l.price),0)))}</b></p>
    <p>ส่วนลดรวม <b>{money(round(lines.reduce((s,l)=>s+round(l.qty*l.price),0)-subtotal))}</b></p>
    <p>ราคาหลังหักส่วนลด <b>{money(subtotal)}</b></p>
    {(zero>0||exempt>0)&&<div className="bill-tax-breakdown"><p>ฐานภาษี 7% (ก่อน VAT) <b>{money(taxableBase)}</b></p><p>ยอดขายอัตรา 0% <b>{money(zero)}</b></p><p>ยอดขายยกเว้น VAT <b>{money(exempt)}</b></p></div>}
    <p><label><input type="checkbox" checked={vat} onChange={e=>setVat(e.target.checked)}/> ภาษีมูลค่าเพิ่ม {rate}%</label><b>{money(vatAmount)}</b></p>
    <p><strong>จำนวนเงินรวมทั้งสิ้น</strong><b>{money(total)}</b></p>
    <p><label><input type="checkbox" checked={withholding} onChange={e=>setWithholding(e.target.checked)}/> หักภาษี ณ ที่จ่าย</label>{withholding&&<select aria-label="อัตราหัก ณ ที่จ่าย" value={whtRate} onChange={e=>setWhtRate(Number(e.target.value))}>{[3,5,0.5,0.75,1,1.5,2,10,15].map(n=><option key={n} value={n}>{n}%</option>)}</select>}</p>
    {withholding&&<p>ยอดชำระ <b>{money(total-wht)}</b></p>}
   </div></div>
   <div className="bill-attachments">
    <div className="bill-attachments-heading"><b>แนบรูปภาพงาน / แบบอาร์ตเวิร์ก</b><small>{images.length}/10 รูป</small></div>
    <div className={'bill-dropzone'+(dragging?' dragging':'')} onDragOver={e=>{e.preventDefault();setDragging(true)}} onDragLeave={()=>setDragging(false)} onDrop={e=>{e.preventDefault();setDragging(false);void addImages(e.dataTransfer.files)}} onPaste={e=>{if(e.clipboardData.files.length){e.preventDefault();void addImages(e.clipboardData.files)}}} tabIndex={0} aria-label="พื้นที่ลากวางรูปภาพ">
     <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 16V4m-5 5 5-5 5 5"/><path d="M4 16v4h16v-4"/></svg>
     <b>ลากรูปมาวางที่นี่</b><span>หรือเลือกรูปจากเครื่อง · วางรูปด้วย Ctrl+V ได้</span>
     <button type="button" onClick={()=>fileInput.current?.click()}>เลือกรูปภาพ</button>
     <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={e=>{void addImages(e.target.files);e.target.value=''}}/>
    </div>
    <small>สูงสุด 10 รูป · รูปละไม่เกิน 500 KB</small>
    {!!images.length&&<div className="bill-attachment-previews">{images.map((src,i)=><span key={i}><img src={src} alt={'รูปแนบ '+(i+1)}/><button aria-label={'ลบรูป '+(i+1)} onClick={()=>setImages(xs=>xs.filter((_,k)=>k!==i))}>×</button></span>)}</div>}
   </div>
   {(error||saveError)&&<p role="alert">{error||saveError}</p>}<small>บันทึกเป็นร่างในเบราว์เซอร์ ยังไม่ออกเอกสารภาษีจริง</small>
  </fieldset>
  {confirming&&<div className="bill-confirm-backdrop"><div role="alertdialog" aria-modal="true" aria-label="ยืนยันการบันทึก"><h3>ยืนยันการบันทึก{docName}</h3><p>{customer} · {money(total)} บาท</p><div><button onClick={()=>setConfirming(false)}>กลับไปตรวจสอบ</button><button className="bill-editor-save" onClick={commit}>ยืนยันบันทึก</button></div></div></div>}
  {preview&&<A4Preview onClose={()=>setPreview(false)} data={{title:docName,number:initialDraft?.number||quote.quote_no,date,due,customer,address,postcode,taxId,branch,project,salesperson,reference,language:language==='en'?'en':'th',lines:lines.map(l=>({...l,total:lineBase(l)})),subtotal,vat:vatAmount,vatRate:vat?rate:0,discount:round(lines.reduce((s,l)=>s+round(l.qty*l.price)-lineBase(l),0)),total,wht,note,images,signature,hideDate,company}}/>}
 </section></div>
}
