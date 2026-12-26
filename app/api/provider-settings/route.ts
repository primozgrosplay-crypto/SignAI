import {NextResponse} from 'next/server';
import {publicConfig,type ProviderConfig} from '../../../lib/provider-settings';
import {loadRuntimeProviderConfig,saveRuntimeProviderConfig} from '../../../lib/provider-store';
export const dynamic='force-dynamic';
export async function GET(){return NextResponse.json(publicConfig(await loadRuntimeProviderConfig()),{headers:{'Cache-Control':'no-store'}})}
export async function POST(req:Request){
 try{
  const body=await req.json();
  const next:ProviderConfig=structuredClone(await loadRuntimeProviderConfig(true));
  const ids=['gemini','openrouter','cloudflare','groq','sambanova','cohere','openai'] as const;
  if(Array.isArray(body.order))next.order=[...new Set([...body.order.filter((x:any)=>ids.includes(x)),...ids])] as ProviderConfig['order'];
  for(const id of ids){
   const p=body.providers?.[id];if(!p)continue;
   next.providers[id].enabled=Boolean(p.enabled);next.providers[id].freeOnly=Boolean(p.freeOnly);
   if(typeof p.model==='string'&&p.model.trim())next.providers[id].model=p.model.trim();
   if(typeof p.apiKey==='string'&&p.apiKey.trim())next.providers[id].apiKey=p.apiKey.trim();
   if(p.clearApiKey)delete next.providers[id].apiKey;
   if(id==='cloudflare'){
    if(typeof p.accountId==='string')next.providers[id].accountId=p.accountId.trim();
    if(typeof p.apiToken==='string'&&p.apiToken.trim())next.providers[id].apiToken=p.apiToken.trim();
    if(p.clearApiToken)delete next.providers[id].apiToken;
   }
  }
  const saved=await saveRuntimeProviderConfig(next);
  return NextResponse.json({ok:true,...publicConfig(saved)});
 }catch{return NextResponse.json({ok:false,message:'บันทึกไม่สำเร็จ ตรวจสอบ Supabase migration 023 และการตั้งค่าเซิร์ฟเวอร์'},{status:503});}
}
