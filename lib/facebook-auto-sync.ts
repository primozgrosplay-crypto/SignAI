import {loadFacebookConfig} from './facebook-config';
import {syncDb,runFacebookSync} from './facebook-history-sync';

export async function ensureFullHistory(){
 const cfg=await loadFacebookConfig();
 if(!cfg.pageId||!cfg.pageAccessToken)return false;
 const s=syncDb();
 const {data,error}=await s.from('facebook_sync_jobs').select('id,status').eq('page_id',cfg.pageId).eq('job_type','backfill_latest').eq('full_history',true).order('created_at',{ascending:false}).limit(1).maybeSingle();
 if(error)throw error;
 if(!data){
  const {error:e}=await s.from('facebook_sync_jobs').insert({page_id:cfg.pageId,job_type:'backfill_latest',full_history:true,status:'queued'});
  if(e&&e.code!=='23505')throw e;
  if(e?.code==='23505'){
   // A pre-existing active scan is now processed by the paginated worker.
   const {error:markError}=await s.from('facebook_sync_jobs').update({full_history:true}).eq('page_id',cfg.pageId).eq('job_type','backfill_latest').in('status',['queued','running','retry']);
   if(markError)throw markError;
  }
 }else if(data.status==='failed'){
  const {error:e}=await s.from('facebook_sync_jobs').update({status:'retry',attempts:0,available_at:new Date().toISOString(),last_error:null}).eq('id',data.id);
  if(e&&e.code!=='23505')throw e;
 }
 return true;
}

export async function drainFacebookHistory(budgetMs=40000){
 if(!await ensureFullHistory())return;
 const deadline=Date.now()+budgetMs;
 while(Date.now()<deadline){
  const {processed}=await runFacebookSync(false);
  if(!processed)return;
 }
 // Continue in a fresh invocation when Vercel provides the production host.
 const host=process.env.VERCEL_PROJECT_PRODUCTION_URL;
 const secret=process.env.CRON_SECRET;
 if(host&&secret&&/^[a-z0-9.-]+\.vercel\.app$|^[a-z0-9.-]+\.[a-z]{2,}$/i.test(host)){
  try{await fetch('https://'+host+'/api/cron/facebook-history',{method:'POST',headers:{Authorization:'Bearer '+secret},signal:AbortSignal.timeout(10000),cache:'no-store'})}catch{}
 }
}
export async function safelyDrainFacebookHistory(){
 try{await drainFacebookHistory()}catch{console.error('facebook_history_background_failed')}
}
