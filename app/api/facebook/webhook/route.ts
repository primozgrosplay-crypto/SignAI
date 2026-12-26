import {safelyAnalyzeChat} from '../../../../lib/chat-learning';
import {facebookMedia} from '../../../../lib/facebook-media';
import {after} from 'next/server';
import {safelyDrainFacebookHistory} from '../../../../lib/facebook-auto-sync';
import {checkFacebookAppSecret} from '../../../../lib/facebook-app-check.mjs';
import {NextRequest,NextResponse} from 'next/server';
import {createClient} from '@supabase/supabase-js';
import {loadFacebookConfig} from '../../../../lib/facebook-config';
import {facebookCdnUrl} from '../../../../lib/facebook-media';
import {facebookSignatureStatus} from '../../../../lib/facebook-signature.mjs';
import {enqueueSlipImages} from '../../../../lib/slip-inbox';

export const dynamic='force-dynamic';
export const maxDuration=120;

// Limit diagnostic requests per warm instance after a signature mismatch.
let lastAppCheck=0;

function db(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL||'';
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY||'';
 if(!url||!key)throw new Error('Webhook ต้องตั้ง NEXT_PUBLIC_SUPABASE_URL และ SUPABASE_SERVICE_ROLE_KEY ใน .env.local');
 return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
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
 if(!customerId)try{
  const cfg=await loadFacebookConfig();
  const r=await fetch('https://graph.facebook.com/v24.0/'+encodeURIComponent(psid)+'?fields=name,profile_pic',{headers:{Authorization:'Bearer '+cfg.pageAccessToken},cache:'no-store',signal:AbortSignal.timeout(8000)});
  if(r.ok){const j=await r.json();displayName=j.name||displayName;avatarUrl=facebookCdnUrl(j.profile_pic)}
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

async function enqueueSync(s:any,job:any){
 const {error}=await s.from('facebook_sync_jobs').insert(job);
 // Repeated webhook deliveries may race on the partial unique job index.
 if(error&&error.code!=='23505')throw error;
}

export async function GET(req:NextRequest){
 const u=req.nextUrl.searchParams,c=await loadFacebookConfig();
 if(u.get('hub.mode')==='subscribe'&&u.get('hub.verify_token')===c.verifyToken)return new NextResponse(u.get('hub.challenge')||'',{status:200});
 return new NextResponse('Forbidden',{status:403});
}

export async function POST(req:NextRequest){
 try{
  const rawBody=await req.text();
  if(rawBody.length>1_000_000)return NextResponse.json({ok:false,error:'payload_too_large'},{status:413});
  const appSecret=process.env.META_APP_SECRET;
  const signatureStatus=facebookSignatureStatus(rawBody,req.headers.get('x-hub-signature-256'),appSecret);
  if(signatureStatus!=='valid'){
   console.warn('facebook_webhook_signature', {reason:signatureStatus});
   if(signatureStatus==='signature_mismatch' && appSecret && Date.now()-lastAppCheck>300000){
    lastAppCheck=Date.now();
    const result=await checkFacebookAppSecret('2288443788584767',appSecret);
    console.warn('facebook_app_secret_check', {appId:'2288443788584767',result});
   }
   if(signatureStatus==='secret_missing')return NextResponse.json({ok:false,error:'webhook_not_configured'},{status:503});
   return NextResponse.json({ok:false,error:'invalid_signature'},{status:401});
  }
  const payload=JSON.parse(rawBody);
  if(payload?.object!=='page')return NextResponse.json({ok:true,ignored:true});
  const s=db();
  const cfg=await loadFacebookConfig();
  let saved=0;const analyzeIds=new Set<string>();
  for(const entry of payload.entry||[]){
   for(const ev of entry.messaging||[]){
    const msg=ev.message;
    if(!msg||!ev.sender?.id)continue;
    const echo=!!msg.is_echo;
    const pageId=String(echo?(entry.id||ev.sender.id):(ev.recipient?.id||entry.id||cfg.pageId||''));
    const psid=String(echo?(ev.recipient?.id||''):ev.sender.id);
    if(!psid)continue;
    if(!pageId)continue;
    if(cfg.pageId&&pageId!==cfg.pageId)continue;

    // Detect whether this Facebook user is already known BEFORE ensureConversation creates them.
    let wasKnown=false;
    const {data:ch}=await s.from('channels').select('id').eq('type','facebook').eq('external_id',pageId).maybeSingle();
    if(ch?.id){
     const {data:known}=await s.from('customer_channels').select('customer_id').eq('channel_id',ch.id).eq('external_user_id',psid).maybeSingle();
     wasKnown=!!known?.customer_id;
    }

    const conv=await ensureConversation(s,pageId,psid);

    if(!wasKnown&&cfg.pageAccessToken){
     const {data:historyJob}=await s.from('facebook_sync_jobs').select('id,status').eq('page_id',pageId).eq('job_type','customer_history').eq('psid',psid).limit(1).maybeSingle();
     if(!historyJob)await enqueueSync(s,{page_id:pageId,psid,local_conversation_id:conv.id,job_type:'customer_history',status:'queued'});
     else if(historyJob.status==='failed')await s.from('facebook_sync_jobs').update({status:'retry',attempts:0,available_at:new Date().toISOString(),last_error:null}).eq('id',historyJob.id);
    }

    const body=String(msg.text||((msg.attachments||[]).length?'[ลูกค้าส่งไฟล์/รูปภาพ]':''));
    if(!body)continue;
    const {data:inserted,error:messageError}=await s.from('messages').upsert({conversation_id:conv.id,sender_type:echo?'admin':'customer',body,external_message_id:msg.mid||null,is_test:false,facebook_media:facebookMedia(msg.attachments)},{onConflict:'external_message_id',ignoreDuplicates:true}).select('id').maybeSingle();
    if(messageError)throw new Error(`บันทึกข้อความ Facebook ไม่สำเร็จ: ${messageError.message}`);
    if(!echo&&(msg.attachments||[]).some((a:any)=>a.type==='image')){
     let messageId=inserted?.id;
     if(!messageId&&msg.mid){
      const {data:existing}=await s.from('messages').select('id').eq('external_message_id',msg.mid).maybeSingle();
      messageId=existing?.id;
     }
     if(messageId)await enqueueSlipImages(s,messageId,conv.id,msg.attachments);
    }
    if(!inserted)continue;
    await s.from('conversations').update({updated_at:new Date().toISOString()}).eq('id',conv.id);
    await s.from('ai_runs').insert({conversation_id:conv.id,decision:conv.ai_mode==='auto_reply'?'FACEBOOK_AUTO_REPLY_PENDING':'FACEBOOK_OBSERVE',confidence:1,guard_results:{reply_allowed:conv.ai_mode==='auto_reply',source:'facebook_webhook'}});
    analyzeIds.add(conv.id);saved++;
   }
  }
  if(analyzeIds.size)after(async()=>{for(const id of analyzeIds)await safelyAnalyzeChat(s,id)});
  if(saved>0&&cfg.pageAccessToken)after(safelyDrainFacebookHistory);
  return NextResponse.json({ok:true,saved});
 }catch(e:any){
  console.error('facebook webhook',e);
  return NextResponse.json({ok:false,error:e.message||'webhook error'},{status:500});
 }
}
