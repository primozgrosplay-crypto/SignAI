import {NextResponse} from 'next/server';
import {loadProviderConfig, type ProviderId} from '../../../lib/provider-settings';
import {reserveFreeRequest} from '../../../lib/cost-reservation';
import {freeRouterBody} from '../../../lib/cost-guard.mjs';
export const dynamic='force-dynamic';
export async function POST(req:Request){
  const {id}=await req.json();
  const cfg=loadProviderConfig();
  const p=cfg.providers[id as ProviderId];
  const guard=await reserveFreeRequest(String(id),p);
  if(!guard.ok)return NextResponse.json({ok:false,reason:guard.reason,message:guard.reason==='PAID_OR_UNVERIFIED_BLOCKED'?'Cost Guard บล็อก Provider ที่ยืนยันความฟรีไม่ได้ กรุณาใช้ OpenRouter':guard.reason==='REQUEST_LIMIT_REACHED'?'ถึงโควตาคำขอแล้ว':'Cost Guard ยังไม่พร้อม ตรวจสอบ Supabase migration 022'});
  try{
    const r=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+p?.apiKey},body:JSON.stringify(freeRouterBody([{role:'user',content:'Reply OK only'}],8)),signal:AbortSignal.timeout(20000)});
    return NextResponse.json({ok:r.ok,message:r.ok?'เชื่อมต่อสำเร็จผ่าน Free Router':`เชื่อมต่อไม่สำเร็จ (HTTP ${r.status})`});
  }catch{return NextResponse.json({ok:false,message:'เชื่อมต่อไม่ได้'});}
}
