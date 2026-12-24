import {NextRequest,NextResponse} from 'next/server';
import {createSupabaseServer} from '../../../lib/supabase-server';
import {thunderSettingsDb} from '../../../lib/thunder-settings';

export const runtime='nodejs';
export const dynamic='force-dynamic';
async function authorization(){
 try{
  const s=await createSupabaseServer();
  const {data:{user},error:authError}=await s.auth.getUser();
  if(authError||!user)return {response:NextResponse.json({error:'กรุณาเข้าสู่ระบบ Supabase อีกครั้งเพื่อแก้ไขการตั้งค่า'},{status:401}),user:null};
  const {data,error}=await s.rpc('app_has_permission',{required_permission:'settings.manage'});
  if(error)return {response:NextResponse.json({error:'ตรวจสิทธิ์ไม่สำเร็จ กรุณาตรวจ Migration 008_role_based_access.sql'},{status:503}),user:null};
  if(data!==true){
   const {data:role}=await s.from('app_staff_roles').select('role,active').eq('user_id',user.id).maybeSingle();
   const reason=!role?'บัญชีนี้ยังไม่ได้รับบทบาทในระบบ':!role.active?'บทบาทของบัญชีนี้ถูกปิดใช้งาน':'บทบาท '+role.role+' ไม่มีสิทธิ์ settings.manage';
   return {response:NextResponse.json({error:reason+' กรุณาให้ Owner หรือ System Creator ตรวจสิทธิ์'},{status:403}),user:null};
  }
  return {response:null,user};
 }catch{return {response:NextResponse.json({error:'ตรวจสอบเซสชันไม่ได้ กรุณาตรวจการเชื่อมต่อ Supabase'},{status:503}),user:null}}
}
const denied=()=>NextResponse.json({error:'ไม่มีสิทธิ์ตั้งค่า'},{status:403});
const unavailable=()=>NextResponse.json({error:'กรุณาตรวจ SUPABASE_SERVICE_ROLE_KEY และติดตั้ง migration 012_slip_provider_settings.sql'},{status:503});
function visible(row:{api_key:string|null;enabled:boolean;auto_inbox:boolean}){
 return {keyConfigured:Boolean(row.api_key),keyMasked:row.api_key?'••••••'+row.api_key.slice(-4):'',enabled:row.enabled,inboxEnabled:row.auto_inbox};
}
export async function GET(){
 const auth=await authorization();if(auth.response)return auth.response;
 try{
  const {data,error}=await thunderSettingsDb().from('slip_provider_settings').select('api_key,enabled,auto_inbox').eq('id',true).single();
  if(error||!data)return unavailable();
  return NextResponse.json(visible(data),{headers:{'Cache-Control':'no-store'}});
 }catch{return unavailable()}
}
export async function POST(req:NextRequest){
 if(req.headers.get('sec-fetch-site')==='cross-site')return denied();
 const auth=await authorization();if(auth.response||!auth.user)return auth.response||denied();const user=auth.user;
 try{
  const b=await req.json();
  if(typeof b.enabled!=='boolean'||typeof b.inboxEnabled!=='boolean'||(b.apiKey!==undefined&&typeof b.apiKey!=='string'))
   return NextResponse.json({error:'ข้อมูลตั้งค่าไม่ถูกต้อง'},{status:400});
  const newKey=String(b.apiKey||'').trim();
  if(newKey.length>512||/\s/.test(newKey))return NextResponse.json({error:'API Key ไม่ถูกต้อง'},{status:400});
  const db=thunderSettingsDb();
  const {data:old,error:readError}=await db.from('slip_provider_settings').select('api_key').eq('id',true).single();
  if(readError||!old)return unavailable();
  const apiKey=b.clearKey===true?null:newKey||old.api_key;
  const enabled=b.clearKey===true?false:b.enabled;
  if(enabled&&!apiKey)return NextResponse.json({error:'กรุณาใส่ API Key ก่อนเปิดใช้งาน'},{status:400});
  if(b.inboxEnabled&&!enabled&&b.clearKey!==true)return NextResponse.json({error:'กรุณาเปิด Thunder ก่อนตรวจจาก Inbox'},{status:400});
  const {data,error}=await db.from('slip_provider_settings').update({api_key:apiKey,enabled,auto_inbox:enabled&&b.inboxEnabled,updated_by:user.id,updated_at:new Date().toISOString()}).eq('id',true).select('api_key,enabled,auto_inbox').single();
  if(error||!data)return unavailable();
  return NextResponse.json({ok:true,...visible(data)});
 }catch{return unavailable()}
}