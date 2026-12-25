'use client';
import {useRef,useState} from 'react';
import {createPortal} from 'react-dom';
export type A4Data={color?:string;language?:"th"|"en";paymentQr?:string;delivery?:A4Data;paymentInfo?:string;title:string;number:string;reference?:string;postcode?:string;date:string;due?:string;customer:string;address?:string;taxId?:string;branch?:string;project?:string;salesperson?:string;lines:{name:string;description?:string;qty:number;unit:string;price:number;total:number;discount?:number;vat?:string}[];vatRate?:number;discount?:number;subtotal:number;vat:number;total:number;wht?:number;note?:string;images?:string[];signature?:boolean;hideDate?:boolean;company?:{name?:string;address?:string;tax_id?:string;phone?:string;email?:string;logo_url?:string;signer?:string}};
const money=(n:number)=>Number(n||0).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
export function thaiBaht(value:number):string{
 const digits=['ศูนย์','หนึ่ง','สอง','สาม','สี่','ห้า','หก','เจ็ด','แปด','เก้า'];
 function read(n:number):string{
  if(n>=1000000){const rest=n%1000000;return read(Math.floor(n/1000000))+'ล้าน'+(rest?read(rest):'')}
  const units=['','สิบ','ร้อย','พัน','หมื่น','แสน'];let out='';
  for(let i=5;i>=0;i--){const v=Math.floor(n/10**i)%10;if(!v)continue;
   out+=(i===1?(v===1?'':v===2?'ยี่':digits[v]):i===0&&v===1&&n>1?'เอ็ด':digits[v])+units[i];
  }return out;
 }
 const cents=Math.round(Math.abs(value)*100), baht=Math.floor(cents/100), satang=cents%100;
 return (value<0?'ลบ':'')+(baht?read(baht):'ศูนย์')+'บาท'+(satang?read(satang)+'สตางค์':'ถ้วน');
}
export function encodeA4(data:A4Data){const bytes=new TextEncoder().encode(JSON.stringify(data));let s='';for(const b of bytes)s+=String.fromCharCode(b);return btoa(s).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')}
export function decodeA4(s:string):A4Data{const bytes=Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));return JSON.parse(new TextDecoder().decode(bytes))}
export function A4Paper({data:d,copy=false,showImages=true,signature=true,hideDate=false}:{data:A4Data;copy?:boolean;showImages?:boolean;signature?:boolean;hideDate?:boolean}){
 const en=d.language==='en',t=(th:string,eng:string)=>en?eng:th;
 const titles:Record<string,string>={'ใบเสนอราคา':'Quotation','ใบแจ้งหนี้':'Invoice','ใบกำกับภาษี':'Tax Invoice','ขายเงินสด':'Cash Sale','ใบส่งสินค้า':'Delivery Note'};
 return <article className="a4-paper" style={{'--document-color':/^#[0-9a-f]{6}$/i.test(d.color||'')?d.color:'#5540df'} as React.CSSProperties}><div className="a4-paper-top"><div>{/^https:\/\//i.test(d.company?.logo_url||'')&&<img className="a4-company-logo" src={d.company?.logo_url} alt=""/>}<h2>{d.company?.name||'SignAI'}</h2><p>{d.company?.address}</p><p>{d.company?.tax_id&&'เลขประจำตัวผู้เสียภาษี '+d.company.tax_id}</p><p>{d.company?.phone&&t('โทร. ','Tel. ')+d.company.phone}</p><p>{d.company?.email}</p></div><div><h1>{(en?titles[d.title]||d.title:d.title)}</h1><small>{copy?t('สำเนา','Copy'):t('ต้นฉบับ','Original')}</small><p>{t('เลขที่','No.')} {d.number}</p>{!hideDate&&!d.hideDate&&<p>{t('วันที่','Date')} {d.date}</p>}{d.due&&<p>{t('ครบกำหนด','Due')} {d.due}</p>}{d.salesperson&&<p>{t('ผู้ขาย','Salesperson')} {d.salesperson}</p>}{d.project&&<p>{t('ชื่องาน','Project')} {d.project}</p>}{d.reference&&<p>{t('อ้างอิง','Reference')} {d.reference}</p>}</div></div>
  <div className="a4-customer"><b>{t('ลูกค้า','Customer')}</b><p>{d.customer} {d.branch}</p><p>{d.address} {d.postcode}</p>{d.taxId&&<p>{t('เลขผู้เสียภาษี','Tax ID')} {d.taxId}</p>}</div>
  <table><thead><tr><th>#</th><th>{t('รายละเอียด','Description')}</th><th>{t('จำนวน','Qty')}</th><th>{t('ราคาต่อหน่วย','Unit price')}</th><th>{t('ยอดรวม','Amount')}</th></tr></thead><tbody>{d.lines.map((l,i)=><tr key={i}><td>{i+1}</td><td>{l.name}{l.description&&<small>{l.description}</small>}{!!l.discount&&<small>{t('ส่วนลด','Discount')} {l.discount}%</small>}</td><td>{l.qty} {l.unit}</td><td>{money(l.price)}</td><td>{money(l.total)}</td></tr>)}</tbody></table>
  <div className="a4-paper-bottom"><div>{!en&&<p>({thaiBaht(d.total)})</p>}{d.note&&<><b>{t('หมายเหตุ','Notes')}</b><p>{d.note}</p></>}</div><div><p>{t('รวมเป็นเงิน','Subtotal')} <b>{money(d.subtotal)}</b></p>{!!d.discount&&<p>{t('ส่วนลดรวม','Discount')} <b>{money(d.discount)}</b></p>}<p>{t('ภาษีมูลค่าเพิ่ม','VAT')}{d.vatRate!=null?' '+d.vatRate+'%':''} <b>{money(d.vat)}</b></p><p><b>{t('จำนวนเงินรวมทั้งสิ้น','Total')}</b><b>{money(d.total)}</b></p>{!!d.wht&&<><p>{t('หัก ณ ที่จ่าย','Withholding tax')} <b>{money(d.wht)}</b></p><p>{t('ยอดชำระ','Amount payable')} <b>{money(d.total-d.wht)}</b></p></>}</div></div>
  {d.paymentInfo&&<p>{t('ข้อมูลการรับชำระ','Payment details')}: {d.paymentInfo}</p>}
  {d.paymentQr&&/^data:image\/(png|jpeg|webp);base64,/i.test(d.paymentQr)&&<div className="a4-payment-qr"><img src={d.paymentQr} alt="Payment QR"/></div>}
  {showImages&&d.images?.length? <div className="a4-images">{d.images.filter(x=>/^data:image\//.test(x)).map((x,i)=><img key={i} src={x} alt={'รูปงาน '+(i+1)}/>)}</div>:null}
  {signature&&!copy&&<div className="a4-signatures"><span>____________________<small>{t('ผู้รับเอกสาร','Received by')}</small></span><span>____________________<small>{d.company?.signer||t('ผู้อนุมัติ','Approved by')}</small></span></div>}
 </article>
}
export function A4Preview({data,onClose}:{data:A4Data;onClose:()=>void}){
 const fileInput=useRef<HTMLInputElement>(null);
 const [design,setDesign]=useState(false),[color,setColor]=useState(data.color||'#5540df'),[language,setLanguage]=useState<'th'|'en'>(data.language||'th'),[extraImages,setExtraImages]=useState<string[]>([]),[qr,setQr]=useState(false),[delivery,setDelivery]=useState(false),[payment,setPayment]=useState(true);
 const [zoom,setZoom]=useState(70),[original,setOriginal]=useState(true),[copies,setCopies]=useState(0),[images,setImages]=useState(true),[signature,setSignature]=useState(true),[hideDate,setHideDate]=useState(false),[message,setMessage]=useState('');
 async function share(){
  const payload=encodeA4({...data,color,language,images:images?[...(data.images||[]),...extraImages]:[],signature,hideDate,paymentQr:qr?data.paymentQr:undefined,paymentInfo:payment?data.paymentInfo:undefined,delivery:delivery?data.delivery:undefined});
  if(payload.length>60000){setMessage('ไฟล์แนบใหญ่เกินสำหรับลิงก์ กรุณาปิดรูปแนบแล้วลองใหม่');return}
  const url=location.origin+'/a4-preview#'+payload;
  try{await navigator.clipboard.writeText(url);setMessage('คัดลอกลิงก์ A4 แล้ว ลิงก์ใช้ได้เมื่อเข้าถึงเว็บไซต์นี้ได้')}catch{setMessage('คัดลอกลิงก์ไม่ได้');}
 }
 function addFiles(files:FileList|null){
  if(!files)return;
  const selected=Array.from(files);
  if((data.images?.length||0)+extraImages.length+selected.length>10||selected.some(f=>!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>500000)){setMessage('แนบได้ไม่เกิน 10 รูป รูปละ 500 KB');return}
  Promise.all(selected.map(f=>new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=reject;r.readAsDataURL(f)}))).then(xs=>{setExtraImages(old=>[...old,...xs]);setImages(true);setMessage('')}).catch(()=>setMessage('อ่านรูปไม่ได้'));
 }
 const displayData={...data,color,language,images:[...(data.images||[]),...extraImages],paymentQr:qr?data.paymentQr:undefined,paymentInfo:payment?data.paymentInfo:undefined};
 const paperProps={data:displayData,showImages:images,signature,hideDate};
 return createPortal(<div id="a4-print-preview" className="a4-preview">
  <header className="a4-toolbar"><b>{data.title} · กระดาษ A4 (210 × 297 มม.)</b><div><button onClick={()=>setZoom(z=>Math.max(30,z-10))}>−</button><span>ซูม {zoom}%</span><button onClick={()=>setZoom(z=>Math.min(120,z+10))}>+</button><button onClick={()=>void share()}>ส่งลิงก์ A4</button><button onClick={onClose}>ปิดหน้าต่าง</button><button className="a4-primary" disabled={!original&&!copies} onClick={()=>window.print()}>พิมพ์ A4 / บันทึก PDF</button></div></header>
  <div className="a4-workspace"><aside className="a4-sidebar"><details className="a4-design"><summary>ดีไซน์และสีเฉพาะใบนี้</summary><label>สีเอกสาร <input type="color" value={color} onChange={e=>setColor(e.target.value)}/></label>{['#5540df','#d50083','#176cbd','#16734d','#222222'].map(c=><button key={c} aria-label={'สี '+c} style={{background:c}} onClick={()=>setColor(c)}/>)}</details><b>{data.title}</b>
   <label><input type="checkbox" checked={original} onChange={e=>setOriginal(e.target.checked)}/> ต้นฉบับ</label>
   <label><input type="checkbox" checked={copies>0} onChange={e=>setCopies(e.target.checked?1:0)}/> สำเนา</label>
   {copies>0&&<label>จำนวนสำเนา <input type="number" min="1" max="10" value={copies} onChange={e=>setCopies(Math.max(1,Math.min(10,Number(e.target.value)||1)))}/></label>}
   <div className="a4-option-card"><label><input type="checkbox" disabled={!data.paymentQr} checked={qr} onChange={e=>setQr(e.target.checked)}/> แสดง QR ชำระเงินท้ายหมายเหตุ</label>{!data.paymentQr&&<small>ยังไม่มี QR ชำระเงินที่ตั้งค่าไว้</small>}</div>
   <div className="a4-option-card"><label><input type="checkbox" checked={images} onChange={e=>setImages(e.target.checked)}/> แสดงรูปภาพงาน ({(data.images?.length||0)+extraImages.length})</label><button onClick={()=>fileInput.current?.click()}>＋ แนบรูป</button><input hidden ref={fileInput} type="file" multiple accept="image/png,image/jpeg,image/webp" onChange={e=>{addFiles(e.target.files);e.target.value=''}}/><small>รูปละไม่เกิน 500 KB</small></div>
   <label><input type="checkbox" disabled={!data.delivery} checked={delivery} onChange={e=>setDelivery(e.target.checked)}/> พิมพ์พ่วงใบส่งของ</label>
   <label><input type="checkbox" disabled={!data.paymentInfo} checked={payment&&!!data.paymentInfo} onChange={e=>setPayment(e.target.checked)}/> ข้อมูลการรับชำระในใบเสร็จ</label>
   <label><input type="checkbox" checked={signature} onChange={e=>setSignature(e.target.checked)}/> แสดงลายเซ็น / ตราประทับ</label>
   <label><input type="checkbox" checked={hideDate} onChange={e=>setHideDate(e.target.checked)}/> ไม่พิมพ์วันที่</label>
   <hr/><label className="a4-language">ภาษาเอกสาร<select value={language} onChange={e=>setLanguage(e.target.value as 'th'|'en')}><option value="th">TH ไทย</option><option value="en">EN English</option></select></label>
   {message&&<p role="status">{message}</p>}
  </aside><main className="a4-stage"><div className="a4-scaled" style={{zoom:zoom/100}}>{original&&<A4Paper {...paperProps}/ >}{delivery&&data.delivery&&<A4Paper data={{...data.delivery,color,language}} signature={signature} hideDate={hideDate}/ >}{Array.from({length:copies},(_,i)=><A4Paper key={i} {...paperProps} copy/>)}</div></main></div>
 </div>,document.body)
}
