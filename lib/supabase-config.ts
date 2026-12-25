import fs from 'fs';
import path from 'path';
export type SupabaseConfig={url:string;anonKey:string;updatedAt:string};
const file=path.join(process.cwd(),'data','supabase-settings.json');
export function loadSupabaseConfig():SupabaseConfig{
  if(process.env.SIGNAI_LOCAL_DEV==='1'){
    const url=process.env.NEXT_PUBLIC_SUPABASE_URL||'',anonKey=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||'';
    if(!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url)||!anonKey)throw new Error('Local Supabase configuration required');
    return {url,anonKey,updatedAt:''};
  }
  try{const x=JSON.parse(fs.readFileSync(file,'utf8'));if(x.url&&x.anonKey)return x}catch{}
  return {url:process.env.NEXT_PUBLIC_SUPABASE_URL||'',anonKey:process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||'',updatedAt:''};
}
export function saveSupabaseConfig(url:string,anonKey:string){
  if(process.env.SIGNAI_LOCAL_DEV==='1')throw new Error('Local configuration is managed by local-dev.ps1');
  fs.mkdirSync(path.dirname(file),{recursive:true});const x={url:url.trim().replace(/\/$/,''),anonKey:anonKey.trim(),updatedAt:new Date().toISOString()};fs.writeFileSync(file,JSON.stringify(x,null,2),'utf8');return x;
}
export function maskKey(s:string){return s?`••••••${s.slice(-6)}`:''}
export function encodeConfigCookie(c:{url:string;anonKey:string}){return Buffer.from(JSON.stringify(c)).toString('base64url')}
