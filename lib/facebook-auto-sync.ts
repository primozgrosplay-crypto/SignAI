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

export async function drainFacebookHistory(budgetMs=25000){
 if(!await ensureFullHistory())return;
 const deadline=Date.now()+budgetMs;
 while(Date.now()<deadline){
  const batch=await Promise.all([runFacebookSync(false),runFacebookSync(false),runFacebookSync(false)]);
  if(!batch.some(x=>x.processed))return;
 }
 const secret=process.env.CRON_SECRET;
 if(!secret){console.error('facebook_history_cron_secret_missing');return}
 try{
  const response=await fetch('https://sign-ai-alpha.vercel.app/api/cron/facebook-history',{
   method:'POST',headers:{Authorization:'Bearer '+secret},redirect:'error',
   signal:AbortSignal.timeout(10000),cache:'no-store'
  });
  if(!response.ok)console.error('facebook_history_continue_status',response.status);
 }catch{console.error('facebook_history_continue_failed')}
}

export async function safelyDrainFacebookHistory(){
 try{await drainFacebookHistory()}catch{console.error('facebook_history_background_failed')}
}
