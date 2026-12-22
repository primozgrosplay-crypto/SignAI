-- SignAI quotations: internal quote drafts with an explicit VAT pricing mode.
alter table public.customers add column if not exists tax_id text;
alter table public.customers add column if not exists tax_branch text;
alter table public.customers add column if not exists billing_address text;

create table if not exists public.quotes (
  id uuid primary key default gen_random_uuid(),
  quote_no text not null unique,
  job_id uuid not null references public.jobs(id) on delete restrict,
  customer_id uuid not null references public.customers(id) on delete restrict,
  version integer not null check (version > 0),
  status text not null default 'draft' check (status in ('draft','sent','accepted','rejected','expired')),
  price_mode text not null check (price_mode in ('exclusive','inclusive')),
  vat_rate numeric(5,2) not null default 7 check (vat_rate >= 0 and vat_rate <= 20),
  subtotal numeric(12,2) not null check (subtotal >= 0),
  vat_amount numeric(12,2) not null check (vat_amount >= 0),
  total numeric(12,2) not null check (total >= 0),
  valid_until date,
  note text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(job_id,version)
);

create table if not exists public.quote_items (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.quotes(id) on delete cascade,
  position integer not null default 0,
  description text not null check (length(trim(description)) between 1 and 240),
  quantity numeric(10,2) not null check (quantity > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  line_total numeric(12,2) not null check (line_total >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_quotes_job_version on public.quotes(job_id,version desc);
create index if not exists idx_quotes_status_updated on public.quotes(status,updated_at desc);
create index if not exists idx_quote_items_quote_position on public.quote_items(quote_id,position);

alter table public.quotes enable row level security;
alter table public.quote_items enable row level security;
drop policy if exists quotes_role_select on public.quotes;
drop policy if exists quotes_role_insert on public.quotes;
drop policy if exists quotes_role_update on public.quotes;
drop policy if exists quotes_role_delete on public.quotes;
create policy quotes_role_select on public.quotes for select to authenticated using (public.app_has_permission('quotes.read'));
create policy quotes_role_insert on public.quotes for insert to authenticated with check (public.app_has_permission('quotes.write') and (created_by is null or created_by=auth.uid()));
create policy quotes_role_update on public.quotes for update to authenticated using (public.app_has_permission('quotes.write')) with check (public.app_has_permission('quotes.write'));
create policy quotes_role_delete on public.quotes for delete to authenticated using (public.app_has_permission('quotes.write') and status='draft');

drop policy if exists quote_items_role_select on public.quote_items;
drop policy if exists quote_items_role_insert on public.quote_items;
drop policy if exists quote_items_role_update on public.quote_items;
drop policy if exists quote_items_role_delete on public.quote_items;
create policy quote_items_role_select on public.quote_items for select to authenticated using (
  exists(select 1 from public.quotes q where q.id=quote_id and public.app_has_permission('quotes.read'))
);
create policy quote_items_role_insert on public.quote_items for insert to authenticated with check (
  exists(select 1 from public.quotes q where q.id=quote_id and public.app_has_permission('quotes.write'))
);
create policy quote_items_role_update on public.quote_items for update to authenticated using (
  exists(select 1 from public.quotes q where q.id=quote_id and public.app_has_permission('quotes.write'))
) with check (
  exists(select 1 from public.quotes q where q.id=quote_id and public.app_has_permission('quotes.write'))
);
create policy quote_items_role_delete on public.quote_items for delete to authenticated using (
  exists(select 1 from public.quotes q where q.id=quote_id and public.app_has_permission('quotes.write') and q.status='draft')
);

grant select,insert,update,delete on public.quotes,public.quote_items to authenticated;
revoke all on public.quotes,public.quote_items from anon;
