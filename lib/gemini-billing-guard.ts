import {createSign} from 'node:crypto';
import {billingIsDisabled} from './cost-guard.mjs';

let cached: {token:string; expires:number}|undefined;
function b64(value:unknown){return Buffer.from(JSON.stringify(value)).toString('base64url');}

// Server-only credentials with read-only IAM permissions. Never log keys or tokens.
async function accessToken():Promise<string|undefined>{
  if(cached && cached.expires>Date.now()+60000)return cached.token;
  const raw=process.env.GCP_BILLING_CHECK_SERVICE_ACCOUNT_JSON;
  if(!raw)return;
  try{
    const sa=JSON.parse(raw);
    if(typeof sa.client_email!=='string'||typeof sa.private_key!=='string')return;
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
    if(!response.ok)return;
    const result=await response.json();
    if(typeof result.access_token!=='string')return;
    cached={token:result.access_token,expires:Date.now()+Math.min(Number(result.expires_in)||0,3600)*1000};
    return cached.token;
  }catch{return;}
}

export async function verifyGeminiUnbilled(apiKey:string):Promise<{ok:boolean;reason:string}>{
  const token=await accessToken();
  if(!token)return {ok:false,reason:'GEMINI_BILLING_CHECK_NOT_CONFIGURED'};
  try{
    const headers={Authorization:'Bearer '+token};
    const lookup=new URL('https://apikeys.googleapis.com/v2/keys:lookupKey');
    lookup.searchParams.set('keyString',apiKey);
    const keyResponse=await fetch(lookup,{headers,cache:'no-store',signal:AbortSignal.timeout(10000)});
    if(!keyResponse.ok)return {ok:false,reason:'GEMINI_BILLING_CHECK_FAILED'};
    const key=await keyResponse.json();
    const match=typeof key.name==='string' && /^projects\/(\d+)\/locations\/global\/keys\/[^/]+$/.exec(key.name);
    if(!match)return {ok:false,reason:'GEMINI_BILLING_CHECK_FAILED'};
    const billing=await fetch('https://cloudbilling.googleapis.com/v1/projects/'+match[1]+'/billingInfo',{
      headers,cache:'no-store',signal:AbortSignal.timeout(10000)
    });
    if(!billing.ok)return {ok:false,reason:'GEMINI_BILLING_CHECK_FAILED'};
    const info=await billing.json();
    if(!billingIsDisabled(info)) return {ok:false,reason:'GEMINI_BILLING_ENABLED_OR_UNKNOWN'};
    return {ok:true,reason:'OK'};
  }catch{return {ok:false,reason:'GEMINI_BILLING_CHECK_FAILED'};}
}
