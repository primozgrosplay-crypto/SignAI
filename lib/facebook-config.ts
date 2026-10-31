import fs from 'fs';
import path from 'path';
export type FacebookConfig={verifyToken:string;pageAccessToken:string;pageId:string;pageName:string;updatedAt:string};
const file=path.join(process.cwd(),'data','facebook-settings.json');
export function loadFacebookConfig():FacebookConfig{
 try{const x=JSON.parse(fs.readFileSync(file,'utf8'));return {verifyToken:x.verifyToken||'',pageAccessToken:x.pageAccessToken||'',pageId:x.pageId||'',pageName:x.pageName||'',updatedAt:x.updatedAt||''}}catch{}
 return {verifyToken:process.env.FACEBOOK_VERIFY_TOKEN||'',pageAccessToken:process.env.FACEBOOK_PAGE_ACCESS_TOKEN||'',pageId:process.env.FACEBOOK_PAGE_ID||'',pageName:process.env.FACEBOOK_PAGE_NAME||'',updatedAt:''};
}
export function saveFacebookConfig(p:Partial<FacebookConfig>){const old=loadFacebookConfig();const x={...old,...p,updatedAt:new Date().toISOString()};fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(x,null,2),'utf8');return x}
export const mask=(s:string)=>s?`••••••${s.slice(-6)}`:'';
