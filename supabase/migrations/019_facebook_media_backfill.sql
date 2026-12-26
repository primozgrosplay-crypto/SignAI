-- Requeue completed Facebook conversations to recover media references.
insert into public.facebook_sync_jobs(page_id,job_type,facebook_conversation_id,psid,local_conversation_id,status)
select distinct on (j.page_id,j.facebook_conversation_id)
 j.page_id,'customer_history',j.facebook_conversation_id,j.psid,j.local_conversation_id,'queued'
from public.facebook_sync_jobs j
where j.job_type='customer_history' and j.status='complete'
 and j.facebook_conversation_id is not null and j.local_conversation_id is not null
 and not exists (
  select 1 from public.facebook_sync_jobs a where a.page_id=j.page_id
  and a.job_type='customer_history' and a.facebook_conversation_id=j.facebook_conversation_id
  and coalesce(a.psid,'')=coalesce(j.psid,'') and a.status in ('queued','running','retry')
 )
order by j.page_id,j.facebook_conversation_id,j.created_at desc;
notify pgrst, 'reload schema';
