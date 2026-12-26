import {createSign} from 'node:crypto';
import {billingIsDisabled} from './cost-guard.mjs';

let cached: {token:string; expires:number}|undefined;
function b64(value:unknown){return Buffer.from(JSON.stringify(value)).toString('base64url');}
type Result = {ok:boolean; reason:string};

// Never expose credentials or raw upstream errors.
async function accessToken():Promise<{token?:string; reason?:string}>{
  if(cached && cached.expires>Date.now()+60000)return {token:cached.token};
  const raw=process.env.GCP_BILLING_CHECK_SERVICE_ACCOUNT_JSON;
  if(!raw)return {reason:'GEMINI_BILLING_CREDENTIAL_MISSING'};
  try{
    const sa=JSON.parse(raw);
    if(typeof sa.client_email!=='string'||typeof sa.private_key!=='string')return {reason:'GEMINI_BILLING_CREDENTIAL_INVALID'};
    const now=Math.floor(Date.now()/1000);
    const input=b64({alg:'RS256',typ:'JWT'})+'.'+b64({
      iss:sa.client_email,scope:'https://www.googleapis.com/auth/cloud-platform',
      aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3600
    });
    const signature=createSign('RSA-SHA256').update(input).sign(sa.private_key,'base64url');
    const response=await fetch('https://oauth2.googleapis.com/token',{
      method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
      body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:input+'.'+signature}),
      signal:AbortSignal.timeout(10000),cache:'no-store'
    });
    if(!response.ok)return {reason:'GEMINI_BILLING_TOKEN_REJECTED'};
    const result=await response.json();
    if(typeof result.access_token!=='string')return {reason:'GEMINI_BILLING_TOKEN_REJECTED'};
    cached={token:result.access_token,expires:Date.now()+Math.min(Number(result.expires_in)||0,3600)*1000};
    return {token:cached.token};
  }catch{return {reason:'GEMINI_BILLING_TOKEN_FAILED'};}
}

async function upstreamReason(response:Response, stage:'KEY'|'BILLING'):Promise<string>{
  try{
    const body=await response.json();
    if(Array.isArray(body?.error?.details)&&body.error.details.some((d:{reason?:string})=>d.reason==='SERVICE_DISABLED'))
      return 'GEMINI_BILLING_'+stage+'_SERVICE_DISABLED';
  }catch{}
  if(response.status===403)return 'GEMINI_BILLING_'+stage+'_PERMISSION';
  if(response.status===404||response.status===400)return 'GEMINI_BILLING_'+stage+'_INVALID';
  return 'GEMINI_BILLING_'+stage+'_HTTP_'+response.status;
}

export async function verifyGeminiUnbilled(apiKey:string):Promise<Result>{
  const auth=await accessToken();
  if(!auth.token)return {ok:false,reason:auth.reason||'GEMINI_BILLING_TOKEN_FAILED'};
  let stage:'KEY'|'BILLING'='KEY';
  try{
    const headers={Authorization:'Bearer '+auth.token};
    const lookup=new URL('https://apikeys.googleapis.com/v2/keys:lookupKey');
    lookup.searchParams.set('keyString',apiKey);
    const keyResponse=await fetch(lookup,{headers,cache:'no-store',signal:AbortSignal.timeout(10000)});
    if(!keyResponse.ok)return {ok:false,reason:await upstreamReason(keyResponse,'KEY')};
    const key=await keyResponse.json();
    const match=typeof key.name==='string' && /^projects\/(\d+)\/locations\/global\/keys\/[^/]+$/.exec(key.name);
    if(!match)return {ok:false,reason:'GEMINI_BILLING_KEY_INVALID'};
    stage='BILLING';
    const billing=await fetch('https://cloudbilling.googleapis.com/v1/projects/'+match[1]+'/billingInfo',{
      headers,cache:'no-store',signal:AbortSignal.timeout(10000)
    });
    if(!billing.ok)return {ok:false,reason:await upstreamReason(billing,'BILLING')};
    const info=await billing.json();
    if(!billingIsDisabled(info))return {ok:false,reason:'GEMINI_BILLING_ENABLED_OR_UNKNOWN'};
    return {ok:true,reason:'OK'};
  }catch{return {ok:false,reason:'GEMINI_BILLING_'+stage+'_NETWORK'};}
}

export function geminiBillingMessage(reason:string):string{
  const messages:Record<string,string>={
    GEMINI_BILLING_CREDENTIAL_MISSING:'ยังไม่มี GCP service account สำหรับตรวจ Billing บนเซิร์ฟเวอร์',
    GEMINI_BILLING_CREDENTIAL_INVALID:'รูปแบบ GCP service account JSON ไม่ถูกต้อง',
    GEMINI_BILLING_TOKEN_REJECTED:'Google ปฏิเสธ service account กรุณาตรวจคีย์ JSON และสถานะบัญชี',
    GEMINI_BILLING_TOKEN_FAILED:'ขอสิทธิ์จาก Google ไม่สำเร็จ กรุณาตรวจ JSON และการเชื่อมต่อ',
    GEMINI_BILLING_KEY_SERVICE_DISABLED:'กรุณาเปิด API Keys API ใน Google Cloud ของโครงการคีย์',
    GEMINI_BILLING_BILLING_SERVICE_DISABLED:'กรุณาเปิด Cloud Billing API ใน Google Cloud ของโครงการคีย์',
    GEMINI_BILLING_KEY_PERMISSION:'Google ไม่อนุญาตให้ตรวจคีย์ ตรวจสิทธิ์ API Keys Viewer ของ service account ในโครงการคีย์',
    GEMINI_BILLING_BILLING_PERMISSION:'Google ไม่อนุญาตให้อ่าน Billing ตรวจสิทธิ์ resourcemanager.projects.get ของ service account ในโครงการคีย์',
    GEMINI_BILLING_KEY_INVALID:'ไม่พบ API Key ในโครงการที่เข้าถึงได้ กรุณาตรวจคีย์และสิทธิ์',
    GEMINI_BILLING_BILLING_INVALID:'Google ไม่พบข้อมูล Billing ของโครงการ',
    GEMINI_BILLING_ENABLED_OR_UNKNOWN:'โครงการมี Billing เชื่อมอยู่ หรือ Google ไม่ส่งสถานะปิดที่ยืนยันได้',
    GEMINI_BILLING_KEY_NETWORK:'ติดต่อ Google API Keys ไม่สำเร็จ',
    GEMINI_BILLING_BILLING_NETWORK:'ติดต่อ Google Cloud Billing ไม่สำเร็จ'
  };
  return messages[reason]||'ตรวจ Billing ไม่สำเร็จ ('+reason+')';
}
