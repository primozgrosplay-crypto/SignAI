create table if not exists public.ai_provider_config (
  id integer primary key check (id=1),
  encrypted_config text not null,
  updated_at timestamptz not null default now()
);
alter table public.ai_provider_config enable row level security;
revoke all on public.ai_provider_config from public,anon,authenticated;
grant select,insert,update on public.ai_provider_config to service_role;
