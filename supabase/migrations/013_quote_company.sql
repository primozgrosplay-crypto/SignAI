create table if not exists public.quote_company (
 id boolean primary key default true check (id),
 name text not null default 'SignAI',
 address text not null default '',
 tax_id text not null default '',
 phone text not null default '',
 logo_url text not null default '',
 signer text not null default '',
 updated_at timestamptz not null default now()
);
alter table public.quote_company enable row level security;
drop policy if exists quote_company_read on public.quote_company;
create policy quote_company_read on public.quote_company for select to authenticated
 using (public.app_has_permission('quotes.read') or public.app_has_permission('settings.manage'));
drop policy if exists quote_company_write on public.quote_company;
create policy quote_company_write on public.quote_company for all to authenticated
 using (public.app_has_permission('settings.manage')) with check (public.app_has_permission('settings.manage'));
grant select,insert,update on public.quote_company to authenticated;
revoke all on public.quote_company from anon;
insert into public.quote_company(id) values(true) on conflict(id) do nothing;