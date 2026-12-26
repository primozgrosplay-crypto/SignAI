import {analyzePendingChats} from '../../../../lib/chat-learning';
import {syncDb} from '../../../../lib/facebook-history-sync';
import {after,NextRequest,NextResponse} from 'next/server';
import {timingSafeEqual} from 'node:crypto';
import {safelyDrainFacebookHistory} from '../../../../lib/facebook-auto-sync';
export const dynamic='force-dynamic';
export const maxDuration=120;
function authorized(req:NextRequest){
 const secret=process.env.CRON_SECRET||'';
 const actual=(req.headers.get('authorization')||'').replace(/^Bearer\s+/i,'');
 if(!secret||!actual)return false;
 const a=Buffer.from(actual),b=Buffer.from(secret);
 return a.length===b.length&&timingSafeEqual(a,b);
}
function handle(req:NextRequest){
 if(!authorized(req))return NextResponse.json({error:'unauthorized'},{status:401});
 after(async()=>{await safelyDrainFacebookHistory();try{await analyzePendingChats(syncDb())}catch{console.error("automatic_chat_learning_scan_failed")}});
 return NextResponse.json({accepted:true});
}
export const GET=handle;
export const POST=handle;
