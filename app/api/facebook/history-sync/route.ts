import {NextRequest,NextResponse} from 'next/server';
import {createSupabaseServer} from '../../../../lib/supabase-server';
import {loadFacebookConfig} from '../../../../lib/facebook-config';
import {syncDb,runFacebookSync} from '../../../../lib/facebook-history-sync';
export const dynamic='force-dynamic';
export const maxDuration=60;
async function authorized(req?:NextRequest){
 if(req?.headers.get('sec-fetch-site')==='cross-site')return false;
 try{const s=await createSupabaseServer();const {data:{user}}=await s.auth.getUser();if(!user)return false;const {data,error}=await s.rpc('app_has_permission',{required_permission:'settings.manage'});return !error&&data===true}catch{return false}
}
const denied=()=>NextResponse.json({error:'ไม่มีสิทธิ์จัดการการนำเข้า'},{status:403});
async function counts(pageId:string){
 const s=syncDb();
 const result:Record<string,number>={};
 for(const status of ['queued','running','retry','failed','complete']){
  const {count,error}=await s.from('facebook_sync_jobs').select('id',{count:'exact',head:true}).eq('page_id',pageId).eq('status',status);
  if(error)throw error;result[status]=count||0;
 }
 const {data,error}=await s.from('facebook_sync_jobs').select('last_error').eq('page_id',pageId).in('status',['failed','retry']).order('updated_at',{ascending:false}).limit(1).maybeSingle();
 if(error)throw error;
 return {...result,lastError:data?.last_error||''};
}
export async function GET(){
 if(!await authorized())return denied();
 try{const cfg=await loadFacebookConfig();if(!cfg.pageId)return NextResponse.json({error:'กรุณาตั้งค่า Page ID'},{status:400});return NextResponse.json(await counts(cfg.pageId))}
 catch{return NextResponse.json({error:'อ่านคิวไม่ได้ กรุณาตรวจ Migration 015 และ 016'},{status:503})}
}
export async function POST(req:NextRequest){
 if(!await authorized(req))return denied();
 try{
  const cfg=await loadFacebookConfig();if(!cfg.pageId||!cfg.pageAccessToken)return NextResponse.json({error:'กรุณาตั้งค่า Page ID และ Page Access Token'},{status:400});
  const b=await req.json();const s=syncDb();
  if(b.action==='start'){
   const {error}=await s.from('facebook_sync_jobs').insert({page_id:cfg.pageId,job_type:'backfill_latest',full_history:true,status:'queued'});
   if(error&&error.code!=='23505')throw error;
  }else if(b.action==='tick'){
   await runFacebookSync(false);
  }else return NextResponse.json({error:'invalid_action'},{status:400});
  return NextResponse.json(await counts(cfg.pageId));
 }catch(e:any){return NextResponse.json({error:'นำเข้าไม่สำเร็จ ตรวจ Migration 015 และ 016 หรือการตั้งค่า Facebook'},{status:503})}
}
