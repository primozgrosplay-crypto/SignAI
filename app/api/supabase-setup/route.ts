import {NextResponse} from 'next/server';
import {loadSupabaseConfig,maskKey,saveSupabaseConfig,encodeConfigCookie} from '../../../lib/supabase-config';
import {createSupabaseServer} from '../../../lib/supabase-server';

export const dynamic='force-dynamic';
const tables=['channels','customers','customer_channels','conversations','messages','attachments','jobs','job_requirements','customer_memories','knowledge','learning_candidates','ai_runs','app_settings'];

async function inspectAuthenticated(){
 const s=await createSupabaseServer();
 const {data:{user},error:userError}=await s.auth.getUser();
 if(userError||!user){
  return {connected:true,authenticated:false,checks:[],features:[],ready:false,done:0,total:tables.length,error:userError?.message||'ไม่พบ Admin session — กรุณา Login ใหม่'};
 }
 const checks:any[]=[];
 for(const table of tables){
  try{
   // limit(1) is intentionally used instead of HEAD/count. We only need to prove
   // that PostgREST can resolve the relation for the authenticated admin.
   const {error}=await s.from(table).select('id').limit(1);
   checks.push({table,ok:!error,error:error?`${error.code||''} ${error.message||''}`.trim():''});
  }catch(e:any){checks.push({table,ok:false,error:e?.message||String(e)})}
 }
 let aiMode:any={name:'conversations.ai_mode',ok:false,error:''};
 try{
  const {error}=await s.from('conversations').select('ai_mode').limit(1);
  aiMode={name:'conversations.ai_mode',ok:!error,error:error?`${error.code||''} ${error.message||''}`.trim():''};
 }catch(e:any){aiMode={name:'conversations.ai_mode',ok:false,error:e?.message||String(e)}}
 const features=[aiMode];
 const done=checks.filter(x=>x.ok).length;
 return {connected:true,authenticated:true,adminEmail:user.email||'',checks,features,ready:done===tables.length&&features.every(x=>x.ok),done,total:tables.length};
}

async function testConnection(url:string,key:string){
 try{const r=await fetch(`${url}/auth/v1/settings`,{headers:{apikey:key},cache:'no-store'});return r.ok}catch{return false}
}

export async function GET(){
 const c=loadSupabaseConfig();
 if(!c.url||!c.anonKey)return NextResponse.json({configured:false,url:'',anonKeyMasked:'',connected:false,ready:false,checks:[],features:[],done:0,total:tables.length});
 try{
  const connected=await testConnection(c.url,c.anonKey);
  if(!connected)return NextResponse.json({configured:true,url:c.url,anonKeyMasked:maskKey(c.anonKey),connected:false,ready:false,checks:[],features:[],done:0,total:tables.length,error:'เชื่อมต่อ Supabase ไม่สำเร็จ'});
  const result=await inspectAuthenticated();
  return NextResponse.json({configured:true,url:c.url,anonKeyMasked:maskKey(c.anonKey),...result});
 }catch(e:any){
  return NextResponse.json({configured:true,url:c.url,anonKeyMasked:maskKey(c.anonKey),connected:true,ready:false,checks:[],features:[],done:0,total:tables.length,error:e?.message||String(e)});
 }
}

export async function POST(req:Request){
 try{
  const b=await req.json();const url=String(b.url||'').trim().replace(/\/$/,'');const anonKey=String(b.anonKey||'').trim();
  if(!/^https:\/\/.+\.supabase\.co$/.test(url))return NextResponse.json({ok:false,message:'Project URL ไม่ถูกต้อง'},{status:400});
  if(anonKey.length<20)return NextResponse.json({ok:false,message:'Anon Key ไม่ถูกต้อง'},{status:400});
  if(!(await testConnection(url,anonKey)))return NextResponse.json({ok:false,message:'เชื่อมต่อ Supabase ไม่สำเร็จ กรุณาตรวจ URL / Anon Key'},{status:400});
  const c=saveSupabaseConfig(url,anonKey);
  const res=NextResponse.json({ok:true,message:'บันทึก Connection แล้ว — กดตรวจ Database ใหม่หลัง Login Admin',url:c.url,anonKeyMasked:maskKey(c.anonKey),connected:true,ready:false,checks:[],features:[],done:0,total:tables.length});
  res.cookies.set('signai-supabase-config',encodeConfigCookie(c),{httpOnly:true,sameSite:'lax',path:'/',maxAge:60*60*24*365});return res;
 }catch(e:any){return NextResponse.json({ok:false,message:e?.message||String(e)},{status:500})}
}
