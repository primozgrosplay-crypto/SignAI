import {createServerClient} from '@supabase/ssr';
import {cookies} from 'next/headers';
import {loadSupabaseConfig} from './supabase-config';
export function supabaseConfigured(){const c=loadSupabaseConfig();return Boolean(c.url&&c.anonKey)}
export async function createSupabaseServer(){
 const store=await cookies();const c=loadSupabaseConfig();if(!c.url||!c.anonKey)throw new Error('Supabase ยังไม่ได้ตั้งค่า');
 return createServerClient(c.url,c.anonKey,{cookies:{getAll(){return store.getAll()},setAll(items){try{items.forEach(({name,value,options})=>store.set(name,value,options))}catch{}}}});
}
