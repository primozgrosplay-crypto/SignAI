create table if not exists public.slip_provider_settings (
 id boolean primary key default true check (id),
 api_key text,
 enabled boolean not null default false,
 auto_inbox boolean not null default false,
 updated_by uuid,
 updated_at timestamptz not null default now(),
 check (not enabled or nullif(btrim(api_key),'') is not null),
 check (not auto_inbox or enabled)
);
alter table public.slip_provider_settings enable row level security;
revoke all on public.slip_provider_settings from public, anon, authenticated;
grant all on public.slip_provider_settings to service_role;
insert into public.slip_provider_settings (id) values (true) on conflict (id) do nothing;