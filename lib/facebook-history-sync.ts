import {facebookMedia} from './facebook-media';
import {createClient} from '@supabase/supabase-js';
import {loadFacebookConfig} from './facebook-config';
import {processSlipInboxJob} from './slip-inbox';
export type SyncJob={id:string;page_id:string;facebook_conversation_id:string|null;psid:string|null;local_conversation_id:string|null;job_type:'backfill_latest'|'customer_history';attempts:number;page_cursor:string|null};
export function syncDb(){const url=process.env.NEXT_PUBLIC_SUPABASE_URL||'',key=process.env.SUPABASE_SERVICE_ROLE_KEY||'';if(!url||!key)throw new Error('worker_not_configured');return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}})}
async function graph(url:string,token?:string){const r=await fetch(url,{cache:'no-store',headers:token?{Authorization:'Bearer '+token}:{},signal:AbortSignal.timeout(15000)});const j=await r.json();if(!r.ok||j?.error)throw new Error(j?.error?.message||'Graph API '+r.status);return j}
async function ensureConversation(s:any,pageId:string,psid:string,token:string,participantName?:string){
 let {data:ch,error}=await s.from('channels').select('id,default_ai_mode').eq('type','facebook').eq('external_id',pageId).maybeSingle();if(error)throw error;
 if(!ch){const r=await s.from('channels').insert({type:'facebook',name:'Facebook Messenger',external_id:pageId,default_ai_mode:'observe'}).select('id,default_ai_mode').single();if(r.error)throw r.error;ch=r.data}
 let {data:link,error:linkError}=await s.from('customer_channels').select('customer_id').eq('channel_id',ch.id).eq('external_user_id',psid).maybeSingle();if(linkError)throw linkError;
 let customerId=link?.customer_id;
 if(!customerId){let name=participantName||'Facebook Customer',avatar=null;try{const p=await graph(`https://graph.facebook.com/v24.0/${encodeURIComponent(psid)}?fields=name,picture.type(square).width(160).height(160)`,token);name=p.name||name;avatar=p.picture?.data?.url||null}catch{}const c=await s.from('customers').insert({display_name:name,avatar_url:avatar}).select('id').single();if(c.error)throw c.error;customerId=c.data.id;const l=await s.from('customer_channels').insert({customer_id:customerId,channel_id:ch.id,external_user_id:psid});if(l.error&&l.error.code!=='23505')throw l.error;if(l.error){const again=await s.from('customer_channels').select('customer_id').eq('channel_id',ch.id).eq('external_user_id',psid).single();if(again.error)throw again.error;customerId=again.data.customer_id}}
 if(participantName&&customerId){const {error:e}=await s.from('customers').update({display_name:participantName}).eq('id',customerId).eq('display_name','Facebook Customer');if(e)throw e;}
 let {data:conv,error:convError}=await s.from('conversations').select('id').eq('customer_id',customerId).eq('channel_id',ch.id).neq('status','closed').order('created_at',{ascending:false}).limit(1).maybeSingle();if(convError)throw convError;
 if(!conv){const mode=ch.default_ai_mode||'observe';const n=await s.from('conversations').insert({customer_id:customerId,channel_id:ch.id,status:'open',ai_mode:mode,ai_enabled:mode==='auto_reply'}).select('id').single();if(n.error)throw n.error;conv=n.data}
 return conv.id as string;
}

function cursor(j:any,current:string|null):string|null{
 if(!j.paging?.next)return null;
 const next=new URL(j.paging.next);
 if(next.hostname!=='graph.facebook.com')throw new Error('invalid_paging_host');
 const after=next.searchParams.get('after')||j.paging?.cursors?.after;
 if(!after||after===current)throw new Error('invalid_paging_cursor');
 return after;
}
function endpoint(path:string,params:Record<string,string>,after:string|null){
 const u=new URL('https://graph.facebook.com/v24.0/'+path);
 for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);
 if(after)u.searchParams.set('after',after);
 return u.toString();
}
async function processPage(s:any,job:SyncJob,token:string):Promise<string|null>{
 if(job.job_type==='backfill_latest'){
  const j=await graph(endpoint(encodeURIComponent(job.page_id)+'/conversations',{platform:'messenger',fields:'id,participants,updated_time',limit:'5'},job.page_cursor),token);
  for(const fb of j.data||[]){
   const person=(fb.participants?.data||[]).find((p:any)=>String(p.id)!==job.page_id);
   if(!person?.id||!fb.id)continue;
   const psid=String(person.id),localId=await ensureConversation(s,job.page_id,psid,token,person.name);
   const {error}=await s.from('facebook_sync_jobs').insert({page_id:job.page_id,job_type:'customer_history',facebook_conversation_id:String(fb.id),psid,local_conversation_id:localId,status:'queued'});
   if(error&&error.code!=='23505')throw error;
  }
  return cursor(j,job.page_cursor);
 }
 let fbId=job.facebook_conversation_id;
 if(!fbId&&job.psid){
  const found=await graph(endpoint(encodeURIComponent(job.page_id)+'/conversations',{platform:'messenger',user_id:job.psid,fields:'id',limit:'10'},null),token);
  fbId=found.data?.[0]?.id||null;
 }
 if(!fbId||!job.local_conversation_id)throw new Error('facebook_conversation_not_found');
 const j=await graph(endpoint(encodeURIComponent(fbId)+'/messages',{fields:'id,message,from,created_time,attachments',limit:'50'},job.page_cursor),token);
 const rows=[];
 for(const m of j.data||[]){
  if(!m.id)continue;
  const body=String(m.message||'').trim()||((m.attachments?.data||[]).length?'[Attachment]':'');
  if(!body)continue;
  rows.push({conversation_id:job.local_conversation_id,sender_type:String(m.from?.id||'')===job.page_id?'admin':'customer',body,external_message_id:String(m.id),is_test:false,...(m.created_time?{created_at:m.created_time}:{})});
 }
 if(rows.length){
  const sender=(j.data||[]).find((m:any)=>m.from?.name&&String(m.from.id)!==job.page_id);
  if(sender){const {data:conv,error:ce}=await s.from('conversations').select('customer_id').eq('id',job.local_conversation_id).maybeSingle();if(ce)throw ce;if(conv){const {error:ne}=await s.from('customers').update({display_name:String(sender.from.name)}).eq('id',conv.customer_id).eq('display_name','Facebook Customer');if(ne)throw ne;}}
 }
 if(rows.length){
  const {error}=await s.from('messages').upsert(rows,{onConflict:'external_message_id',ignoreDuplicates:true});if(error)throw error;
  // Existing messages also need their media references restored.
  const mediaRows=(j.data||[]).map((m:any)=>({id:String(m.id||''),media:facebookMedia(m.attachments)})).filter((m:any)=>m.id&&m.media.length);
  const writes=await Promise.all(mediaRows.map((m:any)=>s.from('messages').update({facebook_media:m.media}).eq('external_message_id',m.id).eq('conversation_id',job.local_conversation_id)));
  for(const w of writes)if(w.error)throw w.error;
 }
 return cursor(j,job.page_cursor);
}
export async function runFacebookSync(includeSlips=true){
 const s=syncDb();
 // Keep the existing slip queue serviced without starving the history queue.
 const slipProcessed=includeSlips?await processSlipInboxJob(s):false;
 const cfg=await loadFacebookConfig();
 if(!cfg.pageAccessToken)throw new Error('facebook_not_configured');
 const {data:jobs,error}=await s.rpc('claim_facebook_sync_jobs',{batch_size:1});if(error)throw error;
 for(const job of (jobs||[]) as SyncJob[]){
  try{
   const next=await processPage(s,job,cfg.pageAccessToken);
   const {error:e}=await s.from('facebook_sync_jobs').update({status:next?'queued':'complete',page_cursor:next,attempts:0,locked_at:null,last_error:null,available_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq('id',job.id);
   if(e)throw e;
  }catch(e:any){
   const status=job.attempts>=5?'failed':'retry';
   const delay=Math.min(3600,30*2**Math.min(job.attempts,7));
   // Graph errors may contain request details. Keep tokens out of stored errors.
   const message=String(e?.message||'sync_failed').split(cfg.pageAccessToken).join('[redacted]').slice(0,500);
   const {error:writeError}=await s.from('facebook_sync_jobs').update({status,locked_at:null,last_error:message,available_at:new Date(Date.now()+delay*1000).toISOString(),updated_at:new Date().toISOString()}).eq('id',job.id);
   if(writeError)throw writeError;
  }
 }
 return {processed:jobs?.length||0,slipProcessed};
}
