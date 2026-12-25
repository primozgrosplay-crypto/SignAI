import fs from 'fs';
import path from 'path';
export type SupabaseConfig={url:string;anonKey:string;updatedAt:string};
const file=path.join(process.cwd(),'data','supabase-settings.json');
export function loadSupabaseConfig():SupabaseConfig{
  if(process.env.SIGNAI_OFFLINE_PREVIEW==='1')return {url:'',anonKey:'',updatedAt:''};
  try{const x=JSON.parse(fs.readFileSync(file,'utf8'));if(x.url&&x.anonKey)return x}catch{}
  return {url:process.env.NEXT_PUBLIC_SUPABASE_URL||'',anonKey:process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||'',updatedAt:''};
}
export function saveSupabaseConfig(url:string,anonKey:string){
  if(process.env.SIGNAI_OFFLINE_PREVIEW==='1')throw new Error('Supabase is disabled in offline preview');
  fs.mkdirSync(path.dirname(file),{recursive:true});const x={url:url.trim().replace(/\/$/,''),anonKey:anonKey.trim(),updatedAt:new Date().toISOString()};fs.writeFileSync(file,JSON.stringify(x,null,2),'utf8');return x;
}
export function maskKey(s:string){return s?`••••••${s.slice(-6)}`:''}
export function encodeConfigCookie(c:{url:string;anonKey:string}){return Buffer.from(JSON.stringify(c)).toString('base64url')}
