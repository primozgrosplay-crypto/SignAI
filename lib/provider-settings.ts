import fs from 'fs';
import path from 'path';

export type ProviderId='gemini'|'openrouter'|'cloudflare'|'openai';
export type ProviderSetting={id:ProviderId;enabled:boolean;freeOnly:boolean;model:string;apiKey?:string;accountId?:string;apiToken?:string};
export type ProviderConfig={order:ProviderId[];providers:Record<ProviderId,ProviderSetting>;updatedAt:string};
const file=path.join(process.cwd(),'data','provider-settings.json');
const defaults:ProviderConfig={order:['gemini','openrouter','cloudflare','openai'],updatedAt:'',providers:{
 gemini:{id:'gemini',enabled:true,freeOnly:true,model:'gemini-2.5-flash-lite'},
 openrouter:{id:'openrouter',enabled:true,freeOnly:true,model:'openrouter/free'},
 cloudflare:{id:'cloudflare',enabled:true,freeOnly:true,model:'@cf/meta/llama-3.1-8b-instruct'},
 openai:{id:'openai',enabled:false,freeOnly:false,model:'gpt-5.6'},
}};
function envMerged(c:ProviderConfig){const x=structuredClone(c);if(!x.providers.gemini.apiKey)x.providers.gemini.apiKey=process.env.GEMINI_API_KEY;if(!x.providers.openrouter.apiKey)x.providers.openrouter.apiKey=process.env.OPENROUTER_API_KEY;if(!x.providers.cloudflare.accountId)x.providers.cloudflare.accountId=process.env.CLOUDFLARE_ACCOUNT_ID;if(!x.providers.cloudflare.apiToken)x.providers.cloudflare.apiToken=process.env.CLOUDFLARE_API_TOKEN;if(!x.providers.openai.apiKey)x.providers.openai.apiKey=process.env.OPENAI_API_KEY;return x}
export function loadProviderConfig():ProviderConfig{try{const raw=JSON.parse(fs.readFileSync(file,'utf8'));return envMerged({...defaults,...raw,providers:{...defaults.providers,...raw.providers}})}catch{return envMerged(defaults)}}
export function saveProviderConfig(input:ProviderConfig){fs.mkdirSync(path.dirname(file),{recursive:true});const safe=structuredClone(input);safe.updatedAt=new Date().toISOString();fs.writeFileSync(file,JSON.stringify(safe,null,2),'utf8');return safe}
export function publicConfig(c=loadProviderConfig()){const mask=(s?:string)=>s?`••••••${s.slice(-4)}`:'';return {order:c.order,updatedAt:c.updatedAt,providers:Object.values(c.providers).map(p=>({id:p.id,enabled:p.enabled,freeOnly:p.freeOnly,model:p.model,configured:p.id==='cloudflare'?Boolean(p.accountId&&p.apiToken):Boolean(p.apiKey),apiKeyMasked:mask(p.apiKey),accountId:p.accountId||'',apiTokenMasked:mask(p.apiToken)}))}}
