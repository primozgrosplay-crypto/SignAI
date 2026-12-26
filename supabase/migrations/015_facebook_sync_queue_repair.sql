-- Repair missing Facebook sync queue for existing installations.
set search_path = public;

create table if not exists facebook_sync_jobs (
  id uuid primary key default gen_random_uuid(),
  page_id text not null,
  facebook_conversation_id text,
  psid text,
  local_conversation_id uuid references conversations(id) on delete cascade,
  job_type text not null check(job_type in ('backfill_latest','customer_history')),
  status text not null default 'queued' check(status in ('queued','running','retry','complete','failed')),
  attempts integer not null default 0 check(attempts >= 0),
  available_at timestamptz not null default now(),
  locked_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- A non-partial unique index lets PostgREST infer ON CONFLICT(external_message_id).
-- PostgreSQL still allows multiple NULL values, while real IDs remain unique.
create unique index if not exists idx_messages_external_message_id_unique_full
  on messages(external_message_id);
create index if not exists idx_facebook_sync_jobs_claim on facebook_sync_jobs(status,available_at,created_at);
create unique index if not exists idx_facebook_sync_jobs_dedupe on facebook_sync_jobs(page_id,job_type,coalesce(facebook_conversation_id,''),coalesce(psid,'')) where status in ('queued','running','retry');
alter table facebook_sync_jobs enable row level security;
revoke all on facebook_sync_jobs from public, anon, authenticated;
grant all on facebook_sync_jobs to service_role;

create or replace function public.claim_facebook_sync_jobs(batch_size integer default 5)
returns setof public.facebook_sync_jobs
language sql security definer set search_path=public as $$
  with picked as (
    select id from public.facebook_sync_jobs
    where (status in ('queued','retry') and available_at<=now())
       or (status='running' and locked_at<now()-interval '10 minutes')
    order by created_at for update skip locked limit greatest(1,least(batch_size,20))
  )
  update public.facebook_sync_jobs j set status='running',attempts=j.attempts+1,locked_at=now(),updated_at=now()
  from picked where j.id=picked.id returning j.*;
$$;
revoke all on function public.claim_facebook_sync_jobs(integer) from public,anon,authenticated;
grant execute on function public.claim_facebook_sync_jobs(integer) to service_role;

notify pgrst, 'reload schema';
