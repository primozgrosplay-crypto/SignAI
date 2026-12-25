import {createClient} from '@supabase/supabase-js';
const url=process.env.NEXT_PUBLIC_SUPABASE_URL||'';
const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
const email=process.env.SIGNAI_LOCAL_EMAIL;
const password=process.env.SIGNAI_LOCAL_PASSWORD;
if(process.env.SIGNAI_LOCAL_DEV!=='1'||!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url)||!key||!email||!password||password.length<8){
 console.error('Local URL, service key, email and a password of at least 8 characters are required.');
 process.exit(1);
}
const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const {data,error}=await db.auth.admin.createUser({email,password,email_confirm:true});
if(error||!data.user){console.error('Unable to create local user:',error?.message||'unknown error');process.exit(1)}
const result=await db.from('app_staff_roles').insert({user_id:data.user.id,role:'owner',active:true});
if(result.error){console.error('User created but role assignment failed:',result.error.message);process.exit(1)}
console.log('Local owner created.');
