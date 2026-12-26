import {facebookCdnUrl} from './facebook-media';

export async function resolveFacebookAvatar(db:any, customerId:string, psid:string, token:string, stored:unknown):Promise<string>{
 const fallback=facebookCdnUrl(stored), key='customer:'+customerId, globalKey='rate_limit';
 const now=new Date().toISOString();
 try{
  const {data:global,error:globalError}=await db.from('facebook_avatar_checks').select('next_attempt').eq('key',globalKey).maybeSingle();
  if(globalError||global?.next_attempt>now)return fallback;
  // Insert a short lease, or acquire an expired lease atomically.
  const lease=new Date(Date.now()+60000).toISOString();
  const inserted=await db.from('facebook_avatar_checks').upsert({key,next_attempt:lease},{onConflict:'key',ignoreDuplicates:true}).select('key');
  if(inserted.error)return fallback;
  if(!inserted.data?.length){
   const acquired=await db.from('facebook_avatar_checks').update({next_attempt:lease}).eq('key',key).lte('next_attempt',now).select('key');
   if(acquired.error||!acquired.data?.length)return fallback;
  }
  let delay=6*60*60*1000;
  try{
   const r=await fetch('https://graph.facebook.com/v24.0/'+encodeURIComponent(psid)+'?fields=profile_pic',{
    headers:{Authorization:'Bearer '+token},cache:'no-store',signal:AbortSignal.timeout(12000)
   });
   const j=await r.json();
   const code=Number(j?.error?.code);
   if([4,17,32,613,80001].includes(code)||r.status===429){
    const until=new Date(Date.now()+15*60*1000).toISOString();
    await db.from('facebook_avatar_checks').upsert({key:globalKey,next_attempt:until},{onConflict:'key'});
    delay=15*60*1000;
   }else if(r.ok){
    const url=facebookCdnUrl(j?.profile_pic);
    if(url){
     const saved=await db.from('customers').update({avatar_url:url}).eq('id',customerId);
     if(!saved.error){delay=45*60*1000;return url}
    }
   }
  }catch{delay=5*60*1000}
  finally{await db.from('facebook_avatar_checks').update({next_attempt:new Date(Date.now()+delay).toISOString()}).eq('key',key)}
 }catch{}
 return fallback;
}
