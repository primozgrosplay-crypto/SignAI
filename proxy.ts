import {createServerClient} from '@supabase/ssr';
import {NextResponse,type NextRequest} from 'next/server';
function getSupabaseConfig(req:NextRequest){
 const raw=req.cookies.get('signai-supabase-config')?.value;
 if(raw){try{const b64=raw.replace(/-/g,'+').replace(/_/g,'/');const json=decodeURIComponent(Array.prototype.map.call(atob(b64),(c:string)=>'%'+('00'+c.charCodeAt(0).toString(16)).slice(-2)).join(''));return JSON.parse(json)}catch{}}
 return {url:process.env.NEXT_PUBLIC_SUPABASE_URL||'',anonKey:process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||''};
}
export async function proxy(req:NextRequest){
 if(process.env.SIGNAI_OFFLINE_PREVIEW==='1'){
  if(!['localhost','127.0.0.1','[::1]'].includes(req.nextUrl.hostname))return new NextResponse('Local access only',{status:403});
  if(/^\/api\/(facebook|test-fb-history|provider-test|thunder-settings)(\/|$)/.test(req.nextUrl.pathname)||req.nextUrl.pathname==='/api/supabase-setup'&&req.method!=='GET')return NextResponse.json({error:'ปิดบริการภายนอกในโหมดออฟไลน์'},{status:403});
  return NextResponse.next();
 }
 const c=getSupabaseConfig(req);if(!c.url||!c.anonKey)return NextResponse.next();
 let res=NextResponse.next({request:req});
 const supabase=createServerClient(c.url,c.anonKey,{cookies:{getAll:()=>req.cookies.getAll(),setAll(items){items.forEach(({name,value})=>req.cookies.set(name,value));res=NextResponse.next({request:req});items.forEach(({name,value,options})=>res.cookies.set(name,value,options));}}});
 const {data:{user}}=await supabase.auth.getUser();
 const publicPath=req.nextUrl.pathname==='/login'||req.nextUrl.pathname.startsWith('/api/auth')||req.nextUrl.pathname.startsWith('/api/supabase-setup')||req.nextUrl.pathname.startsWith('/api/facebook/webhook')||req.nextUrl.pathname==='/api/cron/facebook-history'||req.nextUrl.pathname.startsWith('/_next');
 if(!user&&!publicPath){const u=req.nextUrl.clone();u.pathname='/login';return NextResponse.redirect(u)}
 if(user&&req.nextUrl.pathname==='/login'){const u=req.nextUrl.clone();u.pathname='/dashboard';return NextResponse.redirect(u)}
 return res;
}
export const config={matcher:['/((?!favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)']};
