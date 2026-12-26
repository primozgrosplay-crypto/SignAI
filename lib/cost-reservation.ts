import {createClient} from '@supabase/supabase-js';
import {allowedFreeRoute} from './cost-guard.mjs';
import {verifyGeminiUnbilled} from './gemini-billing-guard';
import type {ProviderSetting} from './provider-settings';

export async function reserveFreeRequest(id: string, config: ProviderSetting | undefined) {
  if((id==='gemini'||id==='openrouter')&&!config?.apiKey)return {ok:false,reason:'API_KEY_NOT_CONFIGURED'};
  if (!allowedFreeRoute(id, config)) return {ok:false, reason:'PAID_OR_UNVERIFIED_BLOCKED'};
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key || process.env.SIGNAI_OFFLINE_PREVIEW==='1') return {ok:false, reason:'COST_GUARD_UNAVAILABLE'};
  if(id==='gemini'){
    const verified=await verifyGeminiUnbilled(config!.apiKey!);
    if(!verified.ok)return verified;
  }
  try {
    const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
    const {data,error}=await db.rpc('reserve_ai_free_request',{});
    if(error || !data) return {ok:false,reason:'COST_GUARD_UNAVAILABLE'};
    return {ok:data.allowed===true,reason:data.allowed===true?'OK':String(data.reason||'REQUEST_LIMIT_REACHED')};
  } catch {return {ok:false,reason:'COST_GUARD_UNAVAILABLE'};}
}
