-- Store verification results. A bank reference can only be recorded once.
create table if not exists public.slip_verifications (
 id uuid primary key default gen_random_uuid(),
 image_hash text not null unique,
 status text not null check(status in ('verifying','passed','review','failed','duplicate')),
 bank_code text,
 bank_name text,
 sender_name text,
 amount numeric(12,2),
 account_matched boolean,
 expected_amount numeric(12,2),
 transaction_ref text,
 transaction_at timestamptz,
 note text,
 created_by uuid references auth.users(id) on delete set null,
 reviewed_by uuid references auth.users(id) on delete set null,
 reviewed_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create unique index if not exists slip_verifications_bank_ref_unique
 on public.slip_verifications(bank_code,transaction_ref)
 where transaction_ref is not null and bank_code is not null;
alter table public.slip_verifications enable row level security;
drop policy if exists slip_verifications_read on public.slip_verifications;
drop policy if exists slip_verifications_insert on public.slip_verifications;
drop policy if exists slip_verifications_update on public.slip_verifications;
create policy slip_verifications_read on public.slip_verifications for select to authenticated using (public.app_has_permission('finance.read'));
create policy slip_verifications_insert on public.slip_verifications for insert to authenticated with check (public.app_has_permission('finance.write') and created_by=auth.uid());
create policy slip_verifications_update on public.slip_verifications for update to authenticated using (public.app_has_permission('finance.write')) with check (public.app_has_permission('finance.write'));


alter table public.slip_verifications add column if not exists source_message_id uuid references public.messages(id) on delete set null;
alter table public.slip_verifications add column if not exists source_conversation_id uuid references public.conversations(id) on delete set null;

-- URLs are short lived and restricted to the server worker.
create table if not exists public.slip_inbox_jobs (
 id uuid primary key default gen_random_uuid(),
 message_id uuid not null references public.messages(id) on delete cascade,
 conversation_id uuid not null references public.conversations(id) on delete cascade,
 attachment_index integer not null,
 image_url text,
 status text not null default 'queued' check(status in ('queued','running','skipped','duplicate','review','complete')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(message_id,attachment_index)
);
alter table public.slip_inbox_jobs enable row level security;
revoke all on public.slip_inbox_jobs from public,anon,authenticated;
grant all on public.slip_inbox_jobs to service_role;
create index if not exists slip_inbox_jobs_queue on public.slip_inbox_jobs(status,created_at);
create or replace function public.claim_slip_inbox_job()
returns setof public.slip_inbox_jobs language sql security definer set search_path=public as $$
 with picked as (
  select id from public.slip_inbox_jobs where status='queued'
  order by created_at for update skip locked limit 1
 )
 update public.slip_inbox_jobs j set status='running',updated_at=now()
 from picked where j.id=picked.id returning j.*;
$$;
revoke all on function public.claim_slip_inbox_job() from public,anon,authenticated;
grant execute on function public.claim_slip_inbox_job() to service_role;

-- Expose only diagnostic fields to finance staff. Image URLs remain server only.
grant select (id,conversation_id,message_id,status,created_at) on public.slip_inbox_jobs to authenticated;
drop policy if exists slip_inbox_jobs_read on public.slip_inbox_jobs;
create policy slip_inbox_jobs_read on public.slip_inbox_jobs for select to authenticated using (public.app_has_permission('finance.read'));

revoke all on public.slip_verifications from public,anon;
grant select,insert,update on public.slip_verifications to authenticated;
grant all on public.slip_verifications to service_role;
