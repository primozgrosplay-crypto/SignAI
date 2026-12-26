'use client';
import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';

type AnyRow=any;
const statusText:Record<string,string>={open:'กำลังคุย',waiting_customer:'รอลูกค้า',needs_admin:'ต้องให้แอดมินดู',closed:'ปิดการสนทนา'};
const inboxCacheKey='signai-inbox-online-cache-v1';
const messageStamp=(v:any)=>{const n=new Date(v||0).getTime();return Number.isFinite(n)?n:0};
const latestStamp=(c:any)=>Math.max(0,...(c.messages||[]).map((m:any)=>messageStamp(m.created_at)));
const sortConversations=(items:any[])=>[...items].sort((a,b)=>latestStamp(b)-latestStamp(a)||messageStamp(b.updated_at)-messageStamp(a.updated_at));
const dateLabel=(v:any)=>v&&messageStamp(v)?new Date(v).toLocaleDateString('th-TH',{day:'numeric',month:'short',year:'2-digit',timeZone:'Asia/Bangkok'}):'';
const timeLabel=(v:any)=>v&&messageStamp(v)?new Date(v).toLocaleTimeString('th-TH',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Bangkok'}):'';
function readInboxCache(){if(typeof window==='undefined'||!document.cookie.split(';').some(x=>x.trim()==='signai-app-mode=online'))return null;try{const value=localStorage.getItem(inboxCacheKey);return value?JSON.parse(value):null}catch{return null}}
const Avatar=({customer,large=false,facebook=false}:{customer:any,large?:boolean,facebook?:boolean})=>{const name=customer?.display_name||'ลูกค้า',src=facebook&&customer?.id?'/api/facebook/media?customer='+encodeURIComponent(customer.id):customer?.avatar_url||'';return <div className={'avatar '+(large?'large':'')}>{src?<img src={src} alt={name} loading={large?"eager":"lazy"} decoding="async" referrerPolicy="no-referrer" onError={e=>{e.currentTarget.style.display='none';const n=e.currentTarget.nextElementSibling as HTMLElement|null;if(n)n.style.display='grid'}}/>:null}<span style={{display:src?'none':'grid'}}>{name.slice(0,1)}</span></div>};
function MessageMedia({message:m}:{message:any}){
 const [failed,setFailed]=useState<Record<number,number>>({});
 const media=Array.isArray(m.facebook_media)?m.facebook_media:[];
 const list=media.length?media:(m.body==='[Attachment]'?[{kind:'image'}]:[]);
 return <>{list.map((item:any,i:number)=>{
  const tries=failed[i]||0;
  const src='/api/facebook/media?message='+encodeURIComponent(m.id)+'&index='+i+(tries?'&refresh=1':'');
  const retry=()=>setFailed(x=>({...x,[i]:(x[i]||0)+1}));
  if(tries>=2)return <span key={i} className="muted small">ไม่สามารถโหลดไฟล์แนบได้</span>;
  if(item.kind==='image')return <a key={i} href={src} target="_blank" rel="noopener noreferrer"><img className="inbox-media" src={src} alt="รูปภาพในแชท" onError={retry}/></a>;
  if(item.kind==='video')return <video key={i} className="inbox-media" src={src} controls onError={retry}/>;
  if(item.kind==='audio')return <audio key={i} src={src} controls onError={retry}/>;
  return <a key={i} href={src} target="_blank" rel="noopener noreferrer">เปิดไฟล์แนบ</a>;
 })}</>;
}
export default function Page(){
 const cached=readInboxCache();const [items,setItems]=useState<AnyRow[]>(()=>cached?.items||[]),[sel,setSel]=useState<string>(()=>{const requested=typeof window==='undefined'?'':new URLSearchParams(window.location.search).get('conversation')||'';return requested||cached?.selected||cached?.items?.[0]?.id||''}),[text,setText]=useState(''),[q,setQ]=useState(''),[filter,setFilter]=useState('all'),[busy,setBusy]=useState(false),[tab,setTab]=useState<'customer'|'ai'>('ai');
 async function load(){const r=await fetch('/api/data?view=inbox'+(new URLSearchParams(window.location.search).get('demo')==='1'?'&demo=1':'' ),{cache:'no-store'}),d=await r.json();if(!r.ok)throw new Error(d.error||'โหลด Inbox ไม่สำเร็จ');const ordered=sortConversations(d.items||[]);setItems(ordered);d.items=ordered;const requested=new URLSearchParams(window.location.search).get('conversation');setSel(old=>old&&d.items?.some((x:any)=>x.id===old)?old:(requested&&d.items?.some((x:any)=>x.id===requested)?requested:(d.items?.[0]?.id||'')))}
 useEffect(()=>{void load().catch(()=>{});const t=window.setInterval(()=>{void load().catch(()=>{})},15000);return()=>window.clearInterval(t)},[]);
 useEffect(()=>{if(document.cookie.split(';').some(x=>x.trim()==='signai-app-mode=online'))try{localStorage.setItem(inboxCacheKey,JSON.stringify({items,selected:sel}))}catch{}},[items,sel]);
 const c=useMemo(()=>items.find(x=>x.id===sel),[items,sel]);
 const currentMode=(row:any)=>(row?.ai_mode||(!row?.ai_enabled?'human':'observe'));
 const threadMessages=useMemo(()=>{const src=c?.messages||[];const seen=new Set<string>();return [...src].sort((a:any,b:any)=>messageStamp(a.created_at)-messageStamp(b.created_at)).filter((m:any)=>{const key=m.id?`id:${m.id}`:`msg:${m.sender_type||''}:${m.body||''}:${m.created_at||''}`;if(seen.has(key))return false;seen.add(key);return true})},[c]);
 const threadRef=useRef<HTMLDivElement>(null);
 const followThread=useRef(true);
 const previousThread=useRef('');
 const lastMessage=threadMessages.at(-1);
 const lastMessageKey=lastMessage?.id||lastMessage?.created_at||'';
 useLayoutEffect(()=>{
  const el=threadRef.current;
  if(!el)return;
  if(previousThread.current!==sel){followThread.current=true;previousThread.current=sel}
  if(followThread.current)el.scrollTop=el.scrollHeight;
 },[sel,lastMessageKey]);
 const bangkokDay=(v:Date)=>v.toLocaleDateString('sv-SE',{timeZone:'Asia/Bangkok'});
 const messageTime=(v:any)=>{if(!v||!messageStamp(v))return '';const today=bangkokDay(new Date(v))===bangkokDay(new Date());return [today?'':dateLabel(v),timeLabel(v)].filter(Boolean).join(' · ')};
 const shown=items.filter(x=>{const name=(x.customers?.display_name||'').toLowerCase(),qq=q.toLowerCase();if(qq&&!name.includes(qq)&&!(x.messages||[]).some((m:any)=>(m.body||'').toLowerCase().includes(qq)))return false;if(filter==='needs')return x.status==='needs_admin';if(filter==='human')return (x.ai_mode||(!x.ai_enabled?'human':'observe'))==='human';return true});
 async function post(body:any){setBusy(true);try{const r=await fetch('/api/data',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)alert(d.error||'เกิดข้อผิดพลาด');await load();return d}finally{setBusy(false)}}
 async function send(){if(!c||!text.trim())return;if(c.channels?.type==='facebook'){setBusy(true);try{const r=await fetch('/api/facebook/send',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({conversation_id:c.id,body:text,sender_type:'admin'})});const d=await r.json();if(!r.ok){alert(d.error||'ส่ง Facebook ไม่สำเร็จ');return}setText('');await load()}finally{setBusy(false)}}else{await post({action:'send_message',conversation_id:c.id,sender_type:'admin',body:text});setText('')}}
 async function setMode(mode:string){if(!c)return;if(mode==='auto_reply'&&!confirm('เปิด AI ตอบลูกค้า สำหรับลูกค้ารายนี้? AI จะได้รับอนุญาตให้ตอบลูกค้าจริงเมื่อระบบ Facebook Reply เชื่อมใช้งานแล้ว'))return;await post({action:'set_ai_mode',id:c.id,mode})}
 async function learnThisChat(){if(!c)return;if(!confirm('ให้ NOVA อ่านประวัติแชทนี้และสร้างรายการ Learning ที่รอคุณตรวจ? ระบบจะไม่ส่งข้อความหาลูกค้า'))return;const d=await post({action:'observe_history',id:c.id});if(d?.ok)alert(`อ่าน ${d.messages||0} ข้อความ · พบคู่คำถาม/คำตอบ ${d.pairs||0} · ส่งเข้า Learning ${d.learned||0} รายการ`)}
 async function setChannelDefault(mode:string){if(!c?.channels?.id)return;if(mode==='auto_reply'&&!confirm('ตั้ง AI ตอบลูกค้า เป็นค่าเริ่มต้นของช่องทางนี้? ลูกค้าใหม่ในอนาคตจะเริ่มด้วย AI ตอบลูกค้า'))return;await post({action:'set_channel_default_mode',id:c.channels.id,mode})}
 async function setStatus(status:string){if(c)await post({action:'update_conversation',id:c.id,patch:{status}})}
 return <section className="inbox-page"><header className="pagehead"><div><h1>Inbox</h1><p>ดูแลข้อความจากเพจ Mod ให้ AI เรียนรู้จากบทสนทนา และช่วยแอดมินตอบลูกค้า</p></div><div className="headpill">{items.length} บทสนทนา</div></header>
 <div className="inboxgrid premium workflow">
  <aside className="inboxlist"><div className="searchbox">⌕ <input value={q} onChange={e=>setQ(e.target.value)} placeholder="ค้นหาลูกค้า / ข้อความ..."/></div><div className="filterchips"><button className={filter==='all'?'active':''} onClick={()=>setFilter('all')}>ทั้งหมด</button><button className={filter==='needs'?'active':''} onClick={()=>setFilter('needs')}>ต้องดู</button><button className={filter==='human'?'active':''} onClick={()=>setFilter('human')}>แอดมินตอบเอง</button></div>{shown.length===0&&<div className="empty">ยังไม่มี Conversation</div>}{shown.map(x=>{const last=[...(x.messages||[])].sort((a:any,b:any)=>messageStamp(b.created_at)-messageStamp(a.created_at))[0];return <button className={'chatitem chatbutton '+(x.id===sel?'selected':'')} key={x.id} onClick={()=>setSel(x.id)}><Avatar customer={x.customers} facebook={x.channels?.type==='facebook'}/><div className="chatcopy"><div className="chatline"><strong>{x.customers?.display_name||'ลูกค้า'}</strong><time>{messageTime(last?.created_at)}</time></div><span>{last?.body||'ยังไม่มีข้อความ'}</span><small className={(x.ai_mode||(!x.ai_enabled?'human':'observe'))==='human'?'humantext':x.status==='needs_admin'?'needtext':''}>{(x.ai_mode||(!x.ai_enabled?'human':'observe'))==='observe'?'● ดูอย่างเดียว · AI เก็บข้อมูล ไม่ตอบ':(x.ai_mode||(!x.ai_enabled?'human':'observe'))==='auto_reply'?'● AI ตอบลูกค้า': '● แอดมินตอบเอง'}</small></div></button>})}</aside>
  <main className="chatpanel"><div className="chathead"><Avatar customer={c?.customers} facebook={c?.channels?.type==='facebook'}/><div className="grow"><b>{c?.customers?.display_name||'เลือก Conversation'}</b><small>{currentMode(c)==='observe'?'● ดูอย่างเดียว · วิเคราะห์และเก็บข้อมูลเท่านั้น':currentMode(c)==='auto_reply'?'● AI ตอบลูกค้า · AI ตอบลูกค้าได้':'● แอดมินตอบเอง · AI หยุดตอบ'}</small></div>{c&&<div className="chathead-actions"><select className="statusselect" value={c.status} onChange={e=>setStatus(e.target.value)} disabled={busy} aria-label="สถานะบทสนทนา"><option value="open">กำลังคุย</option><option value="waiting_customer">รอลูกค้า</option><option value="needs_admin">ต้องให้แอดมินดู</option><option value="closed">ปิด</option></select><div className="inbox-ai-controls" role="group" aria-label="โหมดการตอบลูกค้า"><button className={currentMode(c)==='observe'?'active observe':''} onClick={()=>setMode('observe')} disabled={busy}>👁 ดูอย่างเดียว</button><button className={currentMode(c)==='auto_reply'?'active auto':''} onClick={()=>setMode('auto_reply')} disabled={busy}>🤖 AI ตอบลูกค้า</button><button className={currentMode(c)==='human'?'active human':''} onClick={()=>setMode('human')} disabled={busy}>👤 แอดมินตอบเอง</button></div></div>}</div>
   <div className="thread messenger-thread" ref={threadRef} tabIndex={0} role="region" aria-label="ประวัติข้อความ" onScroll={e=>{const el=e.currentTarget;followThread.current=el.scrollHeight-el.scrollTop-el.clientHeight<48}}>{!c&&<div className="empty">เลือกลูกค้าเพื่อเปิดบทสนทนา</div>}{threadMessages.map((m:any,index:number)=>{const side=m.sender_type==='customer'?'customer':m.sender_type==='admin'?'admin':'ai';return <div key={m.id||`${m.sender_type}-${m.created_at||index}-${index}`} className={'message-row '+side}><div className={'bubble '+side}><small>{side==='customer'?(c?.customers?.display_name||'ลูกค้า'):side==='admin'?'Admin':'SignAI'}</small><div className="message-body">{m.body==='[Attachment]'?null:m.body}</div><MessageMedia message={m}/><time dateTime={m.created_at||undefined}>{messageTime(m.created_at)}</time></div></div>})}</div>{c&&<div className="chatcomposer premiumcomposer"><textarea value={text} onChange={e=>setText(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}}} placeholder="พิมพ์ข้อความ... (Enter เพื่อส่ง)"/><button onClick={send} disabled={busy||!text.trim()}>➤</button></div>}
  </main>
  <aside className="detailpanel"><div className="detailtabs"><button className={tab==='ai'?'active':''} onClick={()=>setTab('ai')}>สรุปโดย AI</button><button className={tab==='customer'?'active':''} onClick={()=>setTab('customer')}>ข้อมูลลูกค้า</button></div>{c?<>{tab==='customer'?<><div className="customerhero"><Avatar customer={c.customers} large facebook={c?.channels?.type==='facebook'}/><h2>{c.customers?.display_name||'ลูกค้า'}</h2><p>{c.channels?.name||'Facebook'}</p></div><div className="infobox"><h3>สถานะบทสนทนา</h3><span className="badge">{statusText[c.status]||c.status}</span><div className="infoitem"><span>โหมดปัจจุบัน</span><b>{currentMode(c)==='observe'?'AI ดูอย่างเดียว':currentMode(c)==='auto_reply'?'AI ตอบลูกค้า':'แอดมินตอบเอง'}</b></div></div><div className="infobox observebox"><h3>🧠 การเรียนรู้จากแชท</h3><p className="muted small">ให้ NOVA อ่านประวัติการคุย เพื่อเรียนรู้คำถามเกี่ยวกับเกม ม็อด การติดตั้ง ปัญหา และแนวทางตอบของแอดมิน โดยไม่ส่งข้อความหาลูกค้า</p><p className="muted small">ระบบวิเคราะห์อัตโนมัติเมื่อมีข้อความใหม่ และเก็บรายการไว้รออนุมัติ</p><button className="primary-btn fullbtn" onClick={learnThisChat} disabled={busy}>🧠 ตรวจวิเคราะห์อีกครั้ง</button><div className="channel-default"><span>ค่าเริ่มต้นลูกค้าใหม่ของเพจนี้</span><select value={c.channels?.default_ai_mode||'observe'} onChange={e=>setChannelDefault(e.target.value)} disabled={busy}><option value="observe">👁 ดูอย่างเดียว (แนะนำช่วงทดสอบ)</option><option value="auto_reply">🤖 AI ตอบลูกค้า</option><option value="human">👤 แอดมินตอบเอง</option></select></div></div></>:<><div className="workflowtop"><div><span>NOVA · Mod Page</span><b>{currentMode(c)==='observe'?'กำลังสังเกตและเรียนรู้':currentMode(c)==='auto_reply'?'AI พร้อมตอบลูกค้า':'แอดมินกำลังดูแล'}</b></div></div><div className="infobox"><h3>💬 บทสนทนานี้</h3><div className="infoitem"><span>ลูกค้า</span><b>{c.customers?.display_name||'ลูกค้า'}</b></div><div className="infoitem"><span>ช่องทาง</span><b>{c.channels?.name||'Facebook'}</b></div><div className="infoitem"><span>จำนวนข้อความ</span><b>{threadMessages.length}</b></div><div className="infoitem"><span>สถานะ</span><b>{statusText[c.status]||c.status}</b></div></div><div className="infobox observebox"><h3>✨ AI Learning</h3><p className="muted small">ช่วงทดสอบ NOVA จะเน้นเรียนรู้เรื่องเกม ม็อด วิธีดาวน์โหลด/ติดตั้ง ปัญหาที่ลูกค้าพบ และรูปแบบการตอบของแอดมินก่อน ยังไม่มีระบบ Job หรือ Requirement</p><p className="muted small">ระบบวิเคราะห์อัตโนมัติเมื่อมีข้อความใหม่ และเก็บรายการไว้รออนุมัติ</p><button className="primary-btn fullbtn" onClick={learnThisChat} disabled={busy}>🧠 ตรวจวิเคราะห์อีกครั้ง</button></div><div className="infobox"><h3>🛡️ โหมดทดสอบ</h3><p className="muted small">แนะนำให้ใช้ “ดูอย่างเดียว” ก่อน เพื่อให้ AI เก็บข้อมูลโดยไม่ตอบลูกค้าจริง เมื่อมั่นใจแล้วค่อยเปิด AI ตอบลูกค้าเป็นรายบทสนทนา</p></div></>}</>:<div className="empty">ยังไม่ได้เลือกลูกค้า</div>}</aside>
 </div>
 <style jsx global>{`
body:has(.inbox-page) .main{max-width:none!important;width:100%!important;margin:0!important;padding:20px 22px 18px!important}
.inbox-page{width:100%;max-width:none;margin:0}
.inbox-page .pagehead{margin-bottom:14px}
.inbox-page .inboxgrid.premium.workflow{width:100%;grid-template-columns:380px minmax(420px,1fr) 340px;height:calc(100vh - 104px);min-height:680px}
.inbox-page .inboxlist{padding:12px}
.inbox-page .avatar{width:42px!important;height:42px!important;min-width:42px!important;min-height:42px!important;max-width:42px!important;max-height:42px!important;border-radius:50%!important;overflow:hidden!important;display:grid!important;place-items:center!important;flex:0 0 42px!important}
.inbox-page .avatar img{display:block!important;width:100%!important;height:100%!important;max-width:100%!important;max-height:100%!important;object-fit:cover!important;border-radius:50%!important}
.inbox-page .avatar span{width:100%;height:100%;place-items:center}
.inbox-page .avatar.large{width:64px!important;height:64px!important;min-width:64px!important;min-height:64px!important;max-width:64px!important;max-height:64px!important;flex-basis:64px!important}
.inbox-page .inbox-media{display:block;max-width:min(300px,100%);max-height:320px;object-fit:contain;border-radius:10px;margin:6px 0}.inbox-page .avatar img[style*='display: none']{display:none!important}
.inbox-page .chatpanel .message-row .bubble:has(.inbox-media){max-width:min(72%,332px)!important}
.inbox-page .message-row .bubble time{display:block;font-size:10px;line-height:1.3;opacity:.72;margin-top:4px}
.inbox-page .message-row.admin .bubble time,.inbox-page .message-row.ai .bubble time{text-align:right}
.inbox-page .chatline time{font-size:9px;line-height:1.25;white-space:normal;text-align:right;flex-shrink:0;max-width:74px}
.inbox-page .thread{padding:18px}
.inbox-page .detailpanel{font-size:13px}
.inbox-page .detailtabs{height:56px;padding:0 18px;gap:22px;font-size:13px}
.inbox-page .detailtabs button{height:56px;font-size:13px}
.inbox-page .workflowtop{padding:18px 18px 12px}
.inbox-page .workflowtop span{font-size:12px}
.inbox-page .workflowtop b{font-size:15px}
.inbox-page .infobox{margin:0 16px 14px;padding:15px;border-radius:12px}
.inbox-page .infobox h3{font-size:14px;margin-bottom:12px}
.inbox-page .infoitem{font-size:12.5px;padding-top:11px;line-height:1.45}
.inbox-page .infobox .muted.small{font-size:13px!important;line-height:1.7}
.inbox-page .fullbtn{font-size:13px;padding:11px 12px}
.inbox-page .customerhero h2{font-size:17px}
.inbox-page .customerhero p{font-size:12px}
.inbox-page .channel-default span,.inbox-page .channel-default select{font-size:12px}
@media(max-width:1400px){.inbox-page .inboxgrid.premium.workflow{grid-template-columns:340px minmax(400px,1fr) 320px}}
@media(max-width:1200px){body:has(.inbox-page) .main{padding:18px!important}.inbox-page .inboxgrid.premium.workflow{grid-template-columns:300px minmax(360px,1fr) 300px}}
@media(max-width:1050px){.inbox-page .inboxgrid.premium.workflow{grid-template-columns:280px 1fr}.inbox-page .detailpanel{display:none}}
@media(max-width:900px){body:has(.inbox-page) .main{padding:16px!important}.inbox-page .inboxgrid.premium.workflow{height:auto;min-height:700px}}
@media(max-width:650px){.inbox-page .inboxgrid.premium.workflow{grid-template-columns:1fr}}
 `}</style>
 </section>}
