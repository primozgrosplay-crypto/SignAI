-- SignAI v2.0: role-based authorization. Until a staff row is explicitly
-- assigned, authenticated users receive no business-data access.
create table if not exists app_staff_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','admin','secretary','graphic','accounting','production','installer','system_creator')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists app_role_permissions (
  role text not null check (role in ('owner','admin','secretary','graphic','accounting','production','installer','system_creator')),
  permission text not null check (permission in ('users.manage','settings.manage','customers.read','customers.write','jobs.read','jobs.write','quotes.read','quotes.write','finance.read','finance.write','design.read','design.write','production.read','production.write','chat.read','chat.write','knowledge.read','knowledge.write')),
  enabled boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (role, permission)
);

insert into app_role_permissions(role,permission,enabled) values
('owner','users.manage',true),('owner','settings.manage',true),('owner','customers.read',true),('owner','customers.write',true),('owner','jobs.read',true),('owner','jobs.write',true),('owner','quotes.read',true),('owner','quotes.write',true),('owner','finance.read',true),('owner','finance.write',true),('owner','design.read',true),('owner','design.write',true),('owner','production.read',true),('owner','production.write',true),('owner','chat.read',true),('owner','chat.write',true),('owner','knowledge.read',true),('owner','knowledge.write',true),
('admin','customers.read',true),('admin','customers.write',true),('admin','jobs.read',true),('admin','jobs.write',true),('admin','quotes.read',true),('admin','chat.read',true),('admin','chat.write',true),('admin','design.read',true),('admin','production.read',true),
('secretary','users.manage',true),('secretary','customers.read',true),('secretary','customers.write',true),('secretary','jobs.read',true),('secretary','jobs.write',true),('secretary','quotes.read',true),('secretary','quotes.write',true),('secretary','design.read',true),('secretary','production.read',true),('secretary','production.write',true),('secretary','chat.read',true),('secretary','chat.write',true),
('graphic','jobs.read',true),('graphic','design.read',true),('graphic','design.write',true),('graphic','production.read',true),
('accounting','customers.read',true),('accounting','jobs.read',true),('accounting','quotes.read',true),('accounting','finance.read',true),('accounting','finance.write',true),
('production','jobs.read',true),('production','production.read',true),('production','production.write',true),
('installer','jobs.read',true),('installer','production.read',true),('production','chat.read',true),
('system_creator','users.manage',true),('system_creator','settings.manage',true),('system_creator','customers.read',true),('system_creator','customers.write',true),('system_creator','jobs.read',true),('system_creator','jobs.write',true),('system_creator','quotes.read',true),('system_creator','quotes.write',true),('system_creator','finance.read',true),('system_creator','finance.write',true),('system_creator','design.read',true),('system_creator','design.write',true),('system_creator','production.read',true),('system_creator','production.write',true),('system_creator','chat.read',true),('system_creator','chat.write',true),('system_creator','knowledge.read',true),('system_creator','knowledge.write',true)
on conflict(role,permission) do nothing;

create or replace function public.app_has_permission(required_permission text)
returns boolean language sql stable security definer set search_path = public, auth as $$
  select exists (
    select 1 from public.app_staff_roles sr
    join public.app_role_permissions rp on rp.role=sr.role
    where sr.user_id=auth.uid() and sr.active and rp.permission=required_permission and rp.enabled
  );
$$;

create or replace function public.app_is_active_staff()
returns boolean language sql stable security definer set search_path = public, auth as $$
  select exists(select 1 from public.app_staff_roles sr where sr.user_id=auth.uid() and sr.active);
$$;

revoke all on function public.app_has_permission(text) from public;
revoke all on function public.app_is_active_staff() from public;
grant execute on function public.app_has_permission(text) to authenticated;
grant execute on function public.app_is_active_staff() to authenticated;
revoke all on app_staff_roles,app_role_permissions from anon,authenticated;
grant select,insert,update,delete on app_staff_roles to authenticated;
grant select,insert,update,delete on app_role_permissions to authenticated;

alter table app_staff_roles enable row level security;
alter table app_role_permissions enable row level security;
drop policy if exists app_staff_read on app_staff_roles;
create policy app_staff_read on app_staff_roles for select to authenticated
  using (user_id=auth.uid() or public.app_has_permission('users.manage'));
drop policy if exists app_staff_manage on app_staff_roles;
create policy app_staff_manage on app_staff_roles for all to authenticated
  using (public.app_has_permission('settings.manage')) with check (public.app_has_permission('settings.manage'));
drop policy if exists app_permissions_read on app_role_permissions;
create policy app_permissions_read on app_role_permissions for select to authenticated using (public.app_is_active_staff());
drop policy if exists app_permissions_manage on app_role_permissions;
create policy app_permissions_manage on app_role_permissions for all to authenticated
  using (public.app_has_permission('users.manage')) with check (public.app_has_permission('users.manage'));

create or replace function public.protect_last_active_owner()
returns trigger language plpgsql security definer set search_path=public as $$
declare remaining integer;
begin
  if auth.role()='service_role' then
    if tg_op='DELETE' then return old; else return new; end if;
  end if;
  if old.role='owner' and old.active and (tg_op='DELETE' or new.role<>'owner' or not new.active) then
    select count(*) into remaining from public.app_staff_roles where role='owner' and active and user_id<>old.user_id;
    if remaining=0 then raise exception 'cannot_remove_last_active_owner'; end if;
  end if;
  if tg_op='DELETE' then return old; else return new; end if;
end;
$$;
drop trigger if exists protect_last_active_owner on app_staff_roles;
create trigger protect_last_active_owner before update or delete on app_staff_roles
for each row execute function public.protect_last_active_owner();

do $$ declare item record; begin
  for item in select * from (values
    ('channels','chat.read','settings.manage'),
    ('customers','customers.read','customers.write'),
    ('customer_channels','customers.read','customers.write'),
    ('conversations','chat.read','chat.write'),
    ('messages','chat.read','chat.write'),
    ('attachments','chat.read','chat.write'),
    ('jobs','jobs.read','jobs.write'),
    ('job_requirements','jobs.read','jobs.write'),
    ('customer_memories','customers.read','customers.write'),
    ('knowledge','knowledge.read','knowledge.write'),
    ('learning_candidates','knowledge.read','knowledge.write'),
    ('ai_runs','chat.read','chat.write'),
    ('app_settings','settings.manage','settings.manage'),
    ('finance_entries','finance.read','finance.write')
  ) as p(table_name,read_permission,write_permission) loop
    execute format('drop policy if exists admin_authenticated on public.%I',item.table_name);
    execute format('drop policy if exists finance_entries_admin_all on public.%I',item.table_name);
    execute format('drop policy if exists signai_role_access on public.%I',item.table_name);
    execute format('create policy signai_role_select on public.%I for select to authenticated using (public.app_has_permission(%L))',item.table_name,item.read_permission);
    execute format('create policy signai_role_insert on public.%I for insert to authenticated with check (public.app_has_permission(%L))',item.table_name,item.write_permission);
    execute format('create policy signai_role_update on public.%I for update to authenticated using (public.app_has_permission(%L)) with check (public.app_has_permission(%L))',item.table_name,item.write_permission,item.write_permission);
    execute format('create policy signai_role_delete on public.%I for delete to authenticated using (public.app_has_permission(%L))',item.table_name,item.write_permission);
  end loop;
end $$;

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
