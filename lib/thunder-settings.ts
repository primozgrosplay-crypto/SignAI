import {createClient} from '@supabase/supabase-js';
import {loadSupabaseConfig} from './supabase-config';

export function thunderSettingsDb(){
 const url=loadSupabaseConfig().url;
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)throw new Error('SERVICE_CONFIG');
 return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
}

export async function readThunderSettings(){
 if(process.env.SIGNAI_OFFLINE_PREVIEW==='1')return {apiKey:'',enabled:false,inboxEnabled:false};
 try{
  const {data,error}=await thunderSettingsDb().from('slip_provider_settings').select('api_key,enabled,auto_inbox').eq('id',true).single();
  if(error||!data)return {apiKey:'',enabled:false,inboxEnabled:false};
  const apiKey=String(data.api_key||'').trim();
  const enabled=Boolean(data.enabled&&apiKey);
  return {apiKey,enabled,inboxEnabled:enabled&&Boolean(data.auto_inbox)};
 }catch{return {apiKey:'',enabled:false,inboxEnabled:false}}
}