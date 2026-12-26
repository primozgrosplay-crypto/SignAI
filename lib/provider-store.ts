import {createCipheriv,createDecipheriv,createHash,randomBytes} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import {loadProviderConfig,saveProviderConfig,type ProviderConfig} from './provider-settings';

function storeClient(){
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!key||process.env.SIGNAI_OFFLINE_PREVIEW==='1')return null;
  return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
}
function encryptionKey(){
  const secret=process.env.SIGNAI_CONFIG_ENCRYPTION_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!secret)throw new Error('CONFIG_ENCRYPTION_UNAVAILABLE');
  return createHash('sha256').update('signai-provider-config-v1\\0').update(secret).digest();
}
function encrypt(config:ProviderConfig){
  const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',encryptionKey(),iv);
  const data=Buffer.concat([cipher.update(JSON.stringify(config),'utf8'),cipher.final()]);
  return ['v1',iv.toString('base64'),cipher.getAuthTag().toString('base64'),data.toString('base64')].join('.');
}
function decrypt(value:string):ProviderConfig{
  const [version,iv,tag,data]=value.split('.');
  if(version!=='v1'||!iv||!tag||!data)throw new Error('INVALID_CONFIG');
  const cipher=createDecipheriv('aes-256-gcm',encryptionKey(),Buffer.from(iv,'base64'));
  cipher.setAuthTag(Buffer.from(tag,'base64'));
  return JSON.parse(Buffer.concat([cipher.update(Buffer.from(data,'base64')),cipher.final()]).toString('utf8'));
}
export async function loadRuntimeProviderConfig(strict=false):Promise<ProviderConfig>{
  const base=loadProviderConfig();
  try{
    const db=storeClient();
    if(!db)return base;
    const {data,error}=await db.from('ai_provider_config').select('encrypted_config').eq('id',1).maybeSingle();
    if(error){if(strict)throw new Error('PROVIDER_STORE_UNAVAILABLE');return base;}
    if(!data?.encrypted_config)return base;
    const saved=decrypt(data.encrypted_config);
    return {...base,...saved,providers:{...base.providers,...saved.providers}};
  }catch(e){if(strict)throw e;return base;}
}
export async function saveRuntimeProviderConfig(config:ProviderConfig){
  const db=storeClient();
  if(!db){
    if(process.env.VERCEL)throw new Error('PROVIDER_STORE_UNAVAILABLE');
    return saveProviderConfig(config);
  }
  const saved={...config,updatedAt:new Date().toISOString()};
  const {error}=await db.from('ai_provider_config').upsert({id:1,encrypted_config:encrypt(saved),updated_at:saved.updatedAt});
  if(error)throw new Error('PROVIDER_STORE_UNAVAILABLE');
  return saved;
}
