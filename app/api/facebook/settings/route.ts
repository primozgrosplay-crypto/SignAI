import {NextRequest,NextResponse} from 'next/server';
import crypto from 'crypto';
import {createClient} from '@supabase/supabase-js';

export const dynamic='force-dynamic';

function db(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL||'';
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY||'';
 if(!url||!key)throw new Error('ต้องตั้ง NEXT_PUBLIC_SUPABASE_URL และ SUPABASE_SERVICE_ROLE_KEY บน Vercel');
 return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
}
const mask=(s:string)=>s?`••••••${s.slice(-6)}`:'';

async function ensureTable(s:any){
 const {error}=await s.from('app_settings').select('key').limit(1);
 if(error)throw new Error(`ยังไม่มีตาราง app_settings: ${error.message}`);
}

async function readConfig(){
 const s=db();
 await ensureTable(s);
 const {data,error}=await s.from('app_settings').select('key,value').in('key',[
  'facebook_verify_token','facebook_page_access_token','facebook_page_id','facebook_page_name'
 ]);
 if(error)throw error;
 const x:Object=Object.fromEntries((data||[]).map((r:any)=>[r.key,r.value||'']));
 const m=x as Record<string,string>;
 return {
  verifyToken:m.facebook_verify_token||process.env.FACEBOOK_VERIFY_TOKEN||'',
  pageAccessToken:m.facebook_page_access_token||process.env.FACEBOOK_PAGE_ACCESS_TOKEN||'',
  pageId:m.facebook_page_id||process.env.FACEBOOK_PAGE_ID||'',
  pageName:m.facebook_page_name||process.env.FACEBOOK_PAGE_NAME||''
 };
}

async function put(s:any,key:string,value:string){
 const {error}=await s.from('app_settings').upsert({key,value,updated_at:new Date().toISOString()},{onConflict:'key'});
 if(error)throw error;
}

export async function GET(req:NextRequest){
 try{
  const c=await readConfig();
  return NextResponse.json({
   configured:Boolean(c.verifyToken&&c.pageAccessToken&&c.pageId),
   verifyToken:c.verifyToken,
   tokenMasked:mask(c.pageAccessToken),
   pageId:c.pageId,
   pageName:c.pageName,
   callbackPath:'/api/facebook/webhook',
   callbackUrl:new URL('/api/facebook/webhook',req.url).toString()
  });
 }catch(e:any){
  return NextResponse.json({error:e?.message||'อ่าน Facebook settings ไม่สำเร็จ'},{status:500});
 }
}

export async function POST(req:NextRequest){
 try{
  const b=await req.json();
  const old=await readConfig();
  const verifyToken=String(b.verifyToken||old.verifyToken||crypto.randomBytes(18).toString('hex')).trim();
  const pageAccessToken=String(b.pageAccessToken||old.pageAccessToken||'').trim();
  const pageId=String(b.pageId||old.pageId||'').trim();
  const pageName=String(b.pageName||old.pageName||'').trim();

  if(!pageId)return NextResponse.json({error:'กรุณาใส่ Page ID'},{status:400});
  if(!pageAccessToken)return NextResponse.json({error:'กรุณาใส่ Page Access Token'},{status:400});

  const s=db();
  await ensureTable(s);
  await Promise.all([
   put(s,'facebook_verify_token',verifyToken),
   put(s,'facebook_page_access_token',pageAccessToken),
   put(s,'facebook_page_id',pageId),
   put(s,'facebook_page_name',pageName)
  ]);

  return NextResponse.json({
   ok:true,verifyToken,tokenMasked:mask(pageAccessToken),pageId,pageName
  });
 }catch(e:any){
  console.error('facebook settings',e);
  return NextResponse.json({error:e?.message||'บันทึก Facebook settings ไม่สำเร็จ'},{status:500});
 }
}
