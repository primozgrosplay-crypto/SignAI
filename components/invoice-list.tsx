'use client';
import {useMemo,useState} from 'react';
import {CalendarDays,ChartNoAxesColumn,Search,Plus} from 'lucide-react';
const money=(n:number)=>Number(n||0).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
const dateText=(s:string)=>s?s.split('-').reverse().join('-'):'—';
const states=['วางบิลแล้ว','รอชำระ','ชำระแล้ว','ยกเลิก'];
export default function InvoiceList({documentLabel='ใบส่งสินค้า/ใบแจ้งหนี้',documentType='invoice',rows,quoteFilter,onClear,onEdit,onCreate,onStatus,onRemove,onConvert}:{documentLabel?:string;documentType?:string;rows:any[];quoteFilter:string;onClear:()=>void;onEdit:(d:any,preview?:boolean)=>void;onCreate:()=>void;onStatus:(d:any,s:string)=>void;onRemove:(id:string)=>void;onConvert:(d:any,kind:string)=>void}){
 const [status,setStatus]=useState('all'),[kind,setKind]=useState('all'),[search,setSearch]=useState(''),[from,setFrom]=useState(''),[to,setTo]=useState(''),[dates,setDates]=useState(false),[summary,setSummary]=useState(false),[page,setPage]=useState(1),[size,setSize]=useState(20),[selected,setSelected]=useState<string[]>([]);
 const filtered=useMemo(()=>rows.filter(d=>(status==='all'||(d.status||states[0])===status)&&(kind==='all'||(d.billMode||'full')===kind)&&(!from||d.date>=from)&&(!to||d.date<=to)&&[d.number,d.customer,d.job,d.details?.reference].join(' ').toLowerCase().includes(search.toLowerCase())).sort((a,b)=>String(b.date).localeCompare(String(a.date))),[rows,status,kind,from,to,search]);
 const pages=Math.max(1,Math.ceil(filtered.length/size)),current=Math.min(page,pages),visible=filtered.slice((current-1)*size,current*size);
 function toggle(id:string){setSelected(a=>a.includes(id)?a.filter(x=>x!==id):[...a,id])}
 function action(e:React.SyntheticEvent,fn:()=>void){e.currentTarget.closest('details')?.removeAttribute('open');fn()}
 return <section className="invoice-list">
  <header><h2>{documentLabel}</h2><div><button className="invoice-primary" onClick={onCreate}><Plus size={16}/> สร้างใหม่</button></div></header>
  <div className="invoice-filters"><select aria-label="สถานะ" value={status} onChange={e=>{setStatus(e.target.value);setPage(1)}}><option value="all">แสดงทั้งหมด</option>{states.map(s=><option key={s}>{s}</option>)}</select>
   <button onClick={()=>setDates(!dates)}><CalendarDays size={16}/> {from||to?'ช่วงวันที่':'ทุกวันที่ออกเอกสาร'}</button>
   <button onClick={()=>setSummary(!summary)}><ChartNoAxesColumn size={16}/> สรุปยอด</button>
   <label className="invoice-search"><Search size={17}/><input placeholder="ค้นหาลูกค้า เลขที่เอกสาร หรืองาน" value={search} onChange={e=>{setSearch(e.target.value);setPage(1)}}/></label>
  </div>
  {dates&&<div className="invoice-dates"><label>ตั้งแต่ <input type="date" value={from} onChange={e=>{setFrom(e.target.value);setPage(1)}}/></label><label>ถึง <input type="date" value={to} onChange={e=>{setTo(e.target.value);setPage(1)}}/></label><button onClick={()=>{setFrom('');setTo('')}}>ล้างวันที่</button></div>}
  <select className="invoice-kind" aria-label="ประเภทบิล" value={kind} onChange={e=>{setKind(e.target.value);setPage(1)}}><option value="all">ทุกประเภท</option><option value="full">เต็มบิล</option><option value="deposit">มัดจำ</option><option value="installments">แบ่งงวด</option><option value="final">งวดสุดท้าย</option></select>
  {quoteFilter&&<button className="invoice-filter-clear" onClick={onClear}>แสดงบิลทั้งหมด</button>}
  <div className="invoice-table-wrap"><table><thead><tr><th><input type="checkbox" aria-label="เลือกทั้งหมดในหน้า" checked={!!visible.length&&visible.every(d=>selected.includes(d.id))} onChange={e=>setSelected(e.target.checked?visible.map(d=>d.id):[])}/></th><th>วันที่</th><th>เลขที่เอกสาร</th><th>ชื่อลูกค้า/ชื่อโปรเจ็ค</th><th>วันครบกำหนด</th><th>ยอดรวมสุทธิ</th><th>สถานะ</th><th/></tr></thead>
   <tbody>{visible.map(d=><tr key={d.id}><td><input type="checkbox" aria-label={'เลือก '+(d.number||d.customer)} checked={selected.includes(d.id)} onChange={()=>toggle(d.id)}/></td><td>{dateText(d.date)}</td>
    <td><button className="invoice-link" onClick={()=>onEdit(d)}>{d.number||'บิลที่บันทึกไว้'}</button>{d.quoteId&&<a className="invoice-ref" href={'/accounting?section=sales&doc=quote&openQuote='+encodeURIComponent(d.quoteId)}>♧ {d.details?.reference||'ใบเสนอราคา'}</a>}</td>
    <td><b>{d.customer}</b><small>{d.job||d.details?.project}</small></td><td>{dateText(d.due)}</td><td className="invoice-amount">{money(d.vatMode==='exclusive'?d.amount*1.07:d.amount)}</td>
    <td><details className={'invoice-state-menu '+(d.status==='ยกเลิก'?'state-cancelled':d.status==='ชำระแล้ว'?'state-paid':'state-billed')}><summary>{d.status||states[0]} <span>▼</span></summary><div>
     {documentType==='invoice'&&d.status!=='ยกเลิก'&&<><button onClick={e=>action(e,()=>onConvert(d,'tax-invoice'))}>สร้างใบกำกับภาษี <span>→</span></button>
     <button onClick={e=>action(e,()=>onConvert(d,'cash-sale'))}>สร้างใบกำกับภาษีอย่างย่อ/ใบเสร็จรับเงิน (เงินสด) <span>→</span></button>
     <button onClick={e=>action(e,()=>onEdit(d))}>เปิดบิลที่บันทึกไว้</button></>}
     <hr/><button className="invoice-danger" onClick={e=>action(e,()=>{if(window.confirm('ยกเลิกบิลนี้?'))onStatus(d,'ยกเลิก')})}>ยกเลิก</button>
     <button onClick={e=>action(e,()=>{if(window.confirm('รีเซ็ตสถานะเป็นวางบิลแล้ว?'))onStatus(d,'วางบิลแล้ว')})}>รีเซ็ต</button>
    </div></details></td>
    <td><details className="invoice-more"><summary aria-label="เมนูบิล">⋯</summary><div><button onClick={e=>action(e,()=>onEdit(d))}>แก้ไข</button><button onClick={e=>action(e,()=>onEdit(d,true))}>พิมพ์</button><button onClick={e=>action(e,()=>onEdit(d,true))}>ดาวน์โหลด / แชร์ลิงก์ A4</button><button onClick={e=>action(e,()=>onRemove(d.id))}>ลบ / ยกเลิก</button></div></details></td>
   </tr>)}</tbody></table>
   {!visible.length&&<p className="invoice-empty">ยังไม่มีรายการ{documentLabel}</p>}
   <footer><div>{[['หน้าแรก',1],['ก่อนหน้า',current-1],['ถัดไป',current+1],['หน้าสุดท้าย',pages]].map(([label,n],i)=><button key={label} disabled={i<2?current===1:current===pages} onClick={()=>setPage(Number(n))}>{label}</button>)}<span>หน้า {current} / {pages} · {filtered.length} รายการ</span></div>
    <label>รายการต่อหน้า <select value={size} onChange={e=>{setSize(Number(e.target.value));setPage(1)}}>{[20,50,100].map(n=><option key={n}>{n}</option>)}</select></label></footer>
  </div>
  {summary&&<p className="invoice-summary">ยอดรวมทั้งหมด {money(filtered.reduce((s,d)=>s+Number(d.amount)*(d.vatMode==='exclusive'?1.07:1),0))} บาท</p>}
  {!!selected.length&&<p>เลือก {selected.length} รายการ <button onClick={()=>setSelected([])}>ล้างที่เลือก</button></p>}
 </section>
}
