import {NextResponse} from 'next/server';
import {type ProviderId} from '../../../lib/provider-settings';
import {loadRuntimeProviderConfig} from '../../../lib/provider-store';
import {reserveFreeRequest} from '../../../lib/cost-reservation';
import {geminiBillingMessage} from '../../../lib/gemini-billing-guard';
import {freeRouterBody} from '../../../lib/cost-guard.mjs';
export const dynamic='force-dynamic';
export async function POST(req:Request){
  const {id}=await req.json();
  const cfg=await loadRuntimeProviderConfig();
  const p=cfg.providers[id as ProviderId];
  const guard=await reserveFreeRequest(String(id),p);
  if(!guard.ok)return NextResponse.json({ok:false,reason:guard.reason,message:guard.reason==='API_KEY_NOT_CONFIGURED'?'ยังไม่พบ API Key ที่บันทึกไว้ กรุณาบันทึกการตั้งค่าก่อนทดสอบ':guard.reason.startsWith('GEMINI_BILLING_')?geminiBillingMessage(guard.reason):guard.reason==='PAID_OR_UNVERIFIED_BLOCKED'?'Cost Guard บล็อก Provider ที่ยืนยันความฟรีไม่ได้ กรุณาใช้ OpenRouter':guard.reason==='REQUEST_LIMIT_REACHED'?'ถึงโควตาคำขอแล้ว':'Cost Guard ยังไม่พร้อม ตรวจสอบ Supabase migration 022'});
  try{
    if(id==='gemini'){
      const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(p.model)+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':p.apiKey!},body:JSON.stringify({contents:[{parts:[{text:'Reply OK only'}]}],generationConfig:{maxOutputTokens:8}}),signal:AbortSignal.timeout(20000)});
      return NextResponse.json({ok:r.ok,message:r.ok?'Gemini เชื่อมต่อสำเร็จและตรวจ Billing แล้ว':`Gemini เชื่อมต่อไม่สำเร็จ (HTTP ${r.status})`});
    }
    const r=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+p?.apiKey},body:JSON.stringify(freeRouterBody([{role:'user',content:'Reply OK only'}],8)),signal:AbortSignal.timeout(20000)});
    return NextResponse.json({ok:r.ok,message:r.ok?'เชื่อมต่อสำเร็จผ่าน Free Router':`เชื่อมต่อไม่สำเร็จ (HTTP ${r.status})`});
  }catch{return NextResponse.json({ok:false,message:'เชื่อมต่อไม่ได้'});}
}
