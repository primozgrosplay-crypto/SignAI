create table if not exists public.facebook_avatar_checks (
  key text primary key,
  next_attempt timestamptz not null
);
alter table public.facebook_avatar_checks enable row level security;
revoke all on public.facebook_avatar_checks from anon, authenticated;
grant select, insert, update on public.facebook_avatar_checks to service_role;
