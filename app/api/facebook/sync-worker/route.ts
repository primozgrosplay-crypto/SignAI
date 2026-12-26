import {timingSafeEqual} from 'node:crypto';
import {NextRequest,NextResponse} from 'next/server';
import {runFacebookSync} from '../../../../lib/facebook-history-sync';
export const dynamic='force-dynamic';
export const maxDuration=60;
function authorized(req:NextRequest){const expected=process.env.FACEBOOK_SYNC_SECRET||'';const actual=(req.headers.get('authorization')||'').replace(/^Bearer\s+/i,'');if(!expected||!actual)return false;const a=Buffer.from(actual),b=Buffer.from(expected);return a.length===b.length&&timingSafeEqual(a,b)}
export async function POST(req:NextRequest){
 if(!authorized(req))return NextResponse.json({ok:false,error:'unauthorized'},{status:401});
 try{return NextResponse.json({ok:true,...await runFacebookSync()})}
 catch{return NextResponse.json({ok:false,error:'sync_worker_failed'},{status:503})}
}
