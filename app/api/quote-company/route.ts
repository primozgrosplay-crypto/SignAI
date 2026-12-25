import {NextRequest,NextResponse} from 'next/server';
import {createSupabaseServer} from '../../../lib/supabase-server';
export const dynamic='force-dynamic';
const empty={name:'SignAI',address:'',tax_id:'',phone:'',email:'',logo_url:'',signer:''};
export async function GET(req:NextRequest){
 if(req.cookies.get('signai-app-mode')?.value!=='online')return NextResponse.json(empty);
 try{
  const s=await createSupabaseServer();const {data:{user}}=await s.auth.getUser();
  if(!user)return NextResponse.json({error:'กรุณาเข้าสู่ระบบ'},{status:401});
  const {data,error}=await s.from('quote_company').select('*').eq('id',true).maybeSingle();
  if(error)return NextResponse.json({error:'กรุณาติดตั้ง Migration 013_quote_company.sql'},{status:503});
  return NextResponse.json(data||empty,{headers:{'Cache-Control':'no-store'}});
 }catch{return NextResponse.json({error:'โหลดข้อมูลร้านไม่ได้'},{status:500})}
}
export async function POST(req:NextRequest){
 if(req.cookies.get('signai-app-mode')?.value!=='online'||req.headers.get('sec-fetch-site')==='cross-site')return NextResponse.json({error:'กรุณาใช้โหมดออนไลน์'},{status:403});
 try{
  const s=await createSupabaseServer();const {data:{user}}=await s.auth.getUser();
  const {data:allowed}=user?await s.rpc('app_has_permission',{required_permission:'settings.manage'}):{data:false};
  if(!allowed)return NextResponse.json({error:'ไม่มีสิทธิ์ตั้งค่า'},{status:403});
  const b=await req.json();const row=Object.fromEntries(Object.keys(empty).map(k=>[k,String(b[k]||'').trim().slice(0,k==='address'?1000:300)]));
  if(!row.name||row.logo_url&&!/^https:\/\//i.test(row.logo_url))return NextResponse.json({error:'กรุณาระบุชื่อร้านและใช้ URL โลโก้แบบ HTTPS'},{status:400});
  if(!row.email)delete row.email;
  const {data,error}=await s.from('quote_company').upsert({...row,id:true,updated_at:new Date().toISOString()},{onConflict:'id'}).select().single();
  if(error)return NextResponse.json({error:'บันทึกไม่ได้ กรุณาตรวจ Migration 013, 014 และสิทธิ์ตั้งค่า'},{status:503});
  return NextResponse.json(data);
 }catch{return NextResponse.json({error:'บันทึกข้อมูลร้านไม่ได้'},{status:500})}
}