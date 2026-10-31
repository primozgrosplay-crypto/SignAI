import {NextResponse} from 'next/server';
import {createSupabaseServer,supabaseConfigured} from '../../../../lib/supabase-server';
export const dynamic='force-dynamic';
export async function GET(){
 if(!supabaseConfigured())return NextResponse.json({configured:false,authenticated:false,user:null});
 try{const s=await createSupabaseServer();const {data:{user}}=await s.auth.getUser();return NextResponse.json({configured:true,authenticated:Boolean(user),user:user?{id:user.id,email:user.email||''}:null})}catch{return NextResponse.json({configured:true,authenticated:false,user:null})}
}
