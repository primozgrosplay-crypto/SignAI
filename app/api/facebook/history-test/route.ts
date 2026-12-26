import {NextRequest,NextResponse} from 'next/server';
import {createClient} from '@supabase/supabase-js';
import {loadFacebookConfig} from '../../../../lib/facebook-config';

export const dynamic='force-dynamic';
export const maxDuration=60;

function db(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL||'';
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY||'';
 if(!url||!key)throw new Error('Webhook ต้องตั้ง NEXT_PUBLIC_SUPABASE_URL และ SUPABASE_SERVICE_ROLE_KEY ใน .env.local');
 return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
}

async function graph(url:string){
 const r=await fetch(url,{cache:'no-store'});
 const j=await r.json();
 if(!r.ok||j?.error)throw new Error(j?.error?.message||`Facebook Graph API error ${r.status}`);
 return j;
}

async function ensureConversation(s:any,pageId:string,psid:string){
 let {data:ch}=await s.from('channels').select('id,default_ai_mode').eq('type','facebook').eq('external_id',pageId).maybeSingle();
 if(!ch){
  const {data:n,error}=await s.from('channels').insert({type:'facebook',name:'Facebook Messenger',external_id:pageId,default_ai_mode:'observe'}).select('id,default_ai_mode').single();
  if(error||!n)throw new Error(`สร้าง Facebook channel ไม่สำเร็จ: ${error?.message||'ไม่พบข้อมูล channel หลัง insert'}`);
  ch=n;
 }
 let {data:cc}=await s.from('customer_channels').select('customer_id').eq('channel_id',ch.id).eq('external_user_id',psid).maybeSingle();
 let customerId=cc?.customer_id;
 let displayName='Facebook Customer',avatarUrl='';
 try{
  const cfg=await loadFacebookConfig();
  const r=await fetch(`https://graph.facebook.com/v24.0/${encodeURIComponent(psid)}?fields=name,picture.type(square).width(160).height(160)&access_token=${encodeURIComponent(cfg.pageAccessToken)}`,{cache:'no-store'});
  const j=await r.json();
  if(j?.name)displayName=j.name;
  if(j?.picture?.data?.url)avatarUrl=j.picture.data.url;
 }catch{}
 if(!customerId){
  const {data:c,error:customerError}=await s.from('customers').insert({display_name:displayName,avatar_url:avatarUrl||null}).select('id').single();
  if(customerError||!c)throw new Error(`สร้าง customer ไม่สำเร็จ: ${customerError?.message||'ไม่พบข้อมูล customer หลัง insert'}`);
  customerId=c.id;
  const {error:linkError}=await s.from('customer_channels').insert({customer_id:customerId,channel_id:ch.id,external_user_id:psid});
  if(linkError)throw new Error(`ผูก Facebook customer ไม่สำเร็จ: ${linkError.message}`);
 }else{
  const patch:any={};
  if(displayName&&displayName!=='Facebook Customer')patch.display_name=displayName;
  if(avatarUrl)patch.avatar_url=avatarUrl;
  if(Object.keys(patch).length)await s.from('customers').update(patch).eq('id',customerId);
 }
 let {data:conv}=await s.from('conversations').select('id,ai_mode').eq('customer_id',customerId).eq('channel_id',ch.id).neq('status','closed').order('created_at',{ascending:false}).limit(1).maybeSingle();
 if(!conv){
  const mode=ch.default_ai_mode||'observe';
  const {data:c,error}=await s.from('conversations').insert({customer_id:customerId,channel_id:ch.id,status:'open',ai_mode:mode,ai_enabled:mode==='auto_reply'}).select('id,ai_mode').single();
  if(error||!c)throw new Error(`สร้าง conversation ไม่สำเร็จ: ${error?.message||'ไม่พบข้อมูล conversation หลัง insert'}`);
  conv=c;
 }
 return {...conv,channelId:ch.id,customerId};
}

async function importConversationMessages(s:any,fbConversationId:string,localConversationId:string,pageId:string,token:string){
 let next=`https://graph.facebook.com/v24.0/${encodeURIComponent(fbConversationId)}/messages?fields=id,message,from,to,created_time,attachments&limit=100&access_token=${encodeURIComponent(token)}`;
 let imported=0,skipped=0,pages=0;
 while(next&&pages<50){
  pages++;
  const j=await graph(next);
  for(const m of j.data||[]){
   const externalId=String(m.id||'');
   if(!externalId)continue;
   const {data:existing}=await s.from('messages').select('id').eq('external_message_id',externalId).maybeSingle();
   if(existing){skipped++;continue}
   let body=String(m.message||'').trim();
   if(!body&&(m.attachments?.data||[]).length)body='[ส่งไฟล์/รูปภาพ]';
   if(!body)continue;
   const senderType=String(m.from?.id||'')===String(pageId)?'admin':'customer';
   const row:any={conversation_id:localConversationId,sender_type:senderType,body,external_message_id:externalId,is_test:false};
   if(m.created_time)row.created_at=m.created_time;
   const {error}=await s.from('messages').insert(row);
   if(error)throw error;
   imported++;
  }
  next=j.paging?.next||'';
 }
 return {imported,skipped};
}

async function findFacebookConversationForUser(pageId:string,psid:string,token:string){
 let next=`https://graph.facebook.com/v24.0/${encodeURIComponent(pageId)}/conversations?platform=messenger&user_id=${encodeURIComponent(psid)}&fields=id,participants&limit=10&access_token=${encodeURIComponent(token)}`;
 try{
  const j=await graph(next);
  return j.data?.[0]?.id||'';
 }catch{
  // Some Graph versions/accounts may not support user_id filtering.
  let scan=`https://graph.facebook.com/v24.0/${encodeURIComponent(pageId)}/conversations?platform=messenger&fields=id,participants&limit=100&access_token=${encodeURIComponent(token)}`;
  for(let p=0;scan&&p<10;p++){
   const j=await graph(scan);
   for(const c of j.data||[]){
    if((c.participants?.data||[]).some((x:any)=>String(x.id)===String(psid)))return c.id||'';
   }
   scan=j.paging?.next||'';
  }
  return '';
 }
}

async function syncOneCustomerHistory(s:any,pageId:string,psid:string,localConversationId:string,token:string){
 const fbConversationId=await findFacebookConversationForUser(pageId,psid,token);
 if(!fbConversationId)return {imported:0,skipped:0};
 return importConversationMessages(s,fbConversationId,localConversationId,pageId,token);
}

/**
 * Import at most 200 most-recent Facebook Messenger conversations.
 * This is intentionally best-effort: webhook delivery must keep working even if
 * Meta does not grant historical-conversation access to the current Page token.
 */
async function initialSyncLatest200(s:any,pageId:string,token:string){
 let next=`https://graph.facebook.com/v24.0/${encodeURIComponent(pageId)}/conversations?platform=messenger&fields=id,participants,updated_time&limit=100&access_token=${encodeURIComponent(token)}`;
 let count=0;
 while(next&&count<200){
  const j=await graph(next);
  for(const fb of j.data||[]){
   if(count>=200)break;
   count++;
   const person=(fb.participants?.data||[]).find((p:any)=>String(p.id)!==String(pageId));
   if(!person?.id)continue;
   const psid=String(person.id);
   const conv=await ensureConversation(s,pageId,psid);
   await importConversationMessages(s,fb.id,conv.id,pageId,token);
  }
  next=j.paging?.next||'';
 }
 return count;
}

let initialSyncStarted=false;
async function maybeInitialSync(s:any,pageId:string,token:string){
 if(initialSyncStarted)return;
 initialSyncStarted=true;
 try{
  // If NOVA already has 200 Facebook-linked customers, no need to backfill again.
  const {data:ch}=await s.from('channels').select('id').eq('type','facebook').eq('external_id',pageId).maybeSingle();
  if(ch?.id){
   const {count}=await s.from('customer_channels').select('customer_id',{count:'exact',head:true}).eq('channel_id',ch.id);
   if((count||0)>=200)return;
  }
  await initialSyncLatest200(s,pageId,token);
 }catch(e){
  console.error('facebook initial history sync',e);
 }
}

export async function GET(req:NextRequest){
 const u=req.nextUrl.searchParams,c=await loadFacebookConfig();
 if(u.get('hub.mode')==='subscribe'&&u.get('hub.verify_token')===c.verifyToken)return new NextResponse(u.get('hub.challenge')||'',{status:200});
 return new NextResponse('Forbidden',{status:403});
}

export async function POST(req:NextRequest){
 try{
  const payload=await req.json();
  if(payload?.object!=='page')return NextResponse.json({ok:true,ignored:true});
  const s=db();
  const cfg=await loadFacebookConfig();
  let saved=0;
  for(const entry of payload.entry||[]){
   for(const ev of entry.messaging||[]){
    const msg=ev.message;
    if(!msg||msg.is_echo||!ev.sender?.id)continue;
    const pageId=String(ev.recipient?.id||entry.id||cfg.pageId||'');
    const psid=String(ev.sender.id);
    if(!pageId)continue;

    // Best-effort initial backfill of the latest 200 chats.
    // It never blocks webhook message saving if historical access is unavailable.
    void maybeInitialSync(s,pageId,cfg.pageAccessToken);

    // Detect whether this Facebook user is already known BEFORE ensureConversation creates them.
    let wasKnown=false;
    const {data:ch}=await s.from('channels').select('id').eq('type','facebook').eq('external_id',pageId).maybeSingle();
    if(ch?.id){
     const {data:known}=await s.from('customer_channels').select('customer_id').eq('channel_id',ch.id).eq('external_user_id',psid).maybeSingle();
     wasKnown=!!known?.customer_id;
    }

    const conv=await ensureConversation(s,pageId,psid);

    // A very old customer outside the initial 200 returns:
    // fetch that person's full available Messenger history once before saving the new event.
    if(!wasKnown&&cfg.pageAccessToken){
     try{await syncOneCustomerHistory(s,pageId,psid,conv.id,cfg.pageAccessToken)}
     catch(e){console.error('facebook lazy customer history sync',e)}
    }

    const body=String(msg.text||((msg.attachments||[]).length?'[ลูกค้าส่งไฟล์/รูปภาพ]':''));
    if(!body)continue;
    const {data:existing}=await s.from('messages').select('id').eq('external_message_id',msg.mid||'').maybeSingle();
    if(existing)continue;
    const {error:messageError}=await s.from('messages').insert({conversation_id:conv.id,sender_type:'customer',body,external_message_id:msg.mid||null,is_test:false});
    if(messageError)throw new Error(`บันทึกข้อความ Facebook ไม่สำเร็จ: ${messageError.message}`);
    await s.from('conversations').update({updated_at:new Date().toISOString()}).eq('id',conv.id);
    await s.from('ai_runs').insert({conversation_id:conv.id,decision:conv.ai_mode==='auto_reply'?'FACEBOOK_AUTO_REPLY_PENDING':'FACEBOOK_OBSERVE',confidence:1,guard_results:{reply_allowed:conv.ai_mode==='auto_reply',source:'facebook_webhook'}});
    saved++;
   }
  }
  return NextResponse.json({ok:true,saved});
 }catch(e:any){
  console.error('facebook webhook',e);
  return NextResponse.json({ok:false,error:e.message||'webhook error'},{status:500});
 }
}
