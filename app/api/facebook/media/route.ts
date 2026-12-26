import {NextRequest,NextResponse} from 'next/server';
import {createSupabaseServer} from '../../../../lib/supabase-server';
import {loadFacebookConfig} from '../../../../lib/facebook-config';
import {syncDb} from '../../../../lib/facebook-history-sync';
import {facebookCdnUrl,facebookMedia} from '../../../../lib/facebook-media';
export const dynamic='force-dynamic';
const missing=()=>new NextResponse(null,{status:404,headers:{'Cache-Control':'no-store'}});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function redirect(url:string,avatar=false){return NextResponse.redirect(url,{status:302,headers:{'Cache-Control':avatar?'private, max-age=300':'private, no-store'}})}
async function graph(path:string,token:string){
 const r=await fetch('https://graph.facebook.com/v24.0/'+path,{headers:{Authorization:'Bearer '+token},cache:'no-store',signal:AbortSignal.timeout(12000)});
 if(!r.ok)return null;return r.json();
}
export async function GET(req:NextRequest){
 try{
  const s=await createSupabaseServer();const {data:{user}}=await s.auth.getUser();if(!user)return new NextResponse(null,{status:401});
  const q=req.nextUrl.searchParams,customer=q.get('customer')||'',message=q.get('message')||'';
  if(customer&&uuid.test(customer)){
   const {data:visible,error}=await s.from('customers').select('id,avatar_url').eq('id',customer).maybeSingle();if(error||!visible)return missing();
   const cfg=await loadFacebookConfig();if(!cfg.pageId||!cfg.pageAccessToken)return missing();
   const admin=syncDb();
   const {data:channel}=await admin.from('channels').select('id').eq('type','facebook').eq('external_id',cfg.pageId).maybeSingle();if(!channel)return missing();
   const {data:link}=await admin.from('customer_channels').select('external_user_id').eq('customer_id',customer).eq('channel_id',channel.id).maybeSingle();if(!link)return missing();
   let profile:any=null,j:any=null;
   const psid=encodeURIComponent(link.external_user_id);
   try{profile=await graph(psid+'?fields=profile_pic',cfg.pageAccessToken)}catch{}
   let fresh=facebookCdnUrl(profile?.profile_pic);
   if(!fresh){
    try{j=await graph(psid+'/picture?redirect=false&width=160&height=160',cfg.pageAccessToken)}catch{}
    fresh=(!j?.data?.is_silhouette&&facebookCdnUrl(j?.data?.url))||'';
   }
   if(fresh&&fresh!==visible.avatar_url){
    try{await admin.from('customers').update({avatar_url:fresh}).eq('id',customer)}catch{}
   }
   const url=fresh||facebookCdnUrl(visible.avatar_url);return url?redirect(url,true):new NextResponse(null,{status:404,headers:{'Cache-Control':'private, max-age=120'}});
  }
  if(!uuid.test(message))return missing();
  const index=Number(q.get('index')||0);if(!Number.isInteger(index)||index<0||index>99)return missing();
  const {data:m,error}=await s.from('messages').select('external_message_id,facebook_media,conversations(channels(type,external_id))').eq('id',message).maybeSingle();
  const channel=(m?.conversations as any)?.channels;
  if(error||!m?.external_message_id||channel?.type!=='facebook')return missing();
  const cfg=await loadFacebookConfig();if(!cfg.pageAccessToken||String(channel.external_id)!==cfg.pageId)return missing();
  const saved=Array.isArray(m.facebook_media)?m.facebook_media:[];const cached=facebookCdnUrl(saved[index]?.url);
  if(cached&&!q.has('refresh'))return redirect(cached);
  const j=await graph(encodeURIComponent(m.external_message_id)+'?fields=attachments',cfg.pageAccessToken);
  const fresh=facebookMedia(j?.attachments);const url=facebookCdnUrl(fresh[index]?.url);
  return url?redirect(url):missing();
 }catch{return missing()}
}
