import fs from 'fs';
import path from 'path';
export type FacebookConfig={verifyToken:string;pageAccessToken:string;pageId:string;pageName:string;updatedAt:string};
const file=path.join(process.cwd(),'data','facebook-settings.json');
function loadLocalFacebookConfig():FacebookConfig{
 try{const x=JSON.parse(fs.readFileSync(file,'utf8'));return {verifyToken:x.verifyToken||'',pageAccessToken:x.pageAccessToken||'',pageId:x.pageId||'',pageName:x.pageName||'',updatedAt:x.updatedAt||''}}catch{}
 return {verifyToken:process.env.FACEBOOK_VERIFY_TOKEN||'',pageAccessToken:process.env.FACEBOOK_PAGE_ACCESS_TOKEN||'',pageId:process.env.FACEBOOK_PAGE_ID||'',pageName:process.env.FACEBOOK_PAGE_NAME||'',updatedAt:''};
}
export function saveFacebookConfig(p:Partial<FacebookConfig>){const old=loadLocalFacebookConfig();const x={...old,...p,updatedAt:new Date().toISOString()};fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(x,null,2),'utf8');return x}
export const mask=(s:string)=>s?`••••••${s.slice(-6)}`:'';

export async function loadFacebookConfig():Promise<FacebookConfig>{
 const {createClient}=await import('@supabase/supabase-js');
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return loadLocalFacebookConfig();
 const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data,error}=await client.from('app_settings').select('key,value').in('key',[
  'facebook_verify_token','facebook_page_access_token','facebook_page_id','facebook_page_name'
 ]);
 if(error)throw new Error('อ่านการตั้งค่า Facebook ไม่สำเร็จ: '+error.message);
 const values=Object.fromEntries((data||[]).map(row=>[row.key,row.value||''])) as Record<string,string>;
 const fallback=loadLocalFacebookConfig();
 return {
  verifyToken:values.facebook_verify_token||fallback.verifyToken,
  pageAccessToken:values.facebook_page_access_token||fallback.pageAccessToken,
  pageId:values.facebook_page_id||fallback.pageId,
  pageName:values.facebook_page_name||fallback.pageName,
  updatedAt:''
 };
}