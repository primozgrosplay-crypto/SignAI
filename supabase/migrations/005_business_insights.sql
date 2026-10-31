-- NOVA v1.9: finance + business insight foundation
create table if not exists finance_entries (
  id uuid primary key default gen_random_uuid(),
  job_id uuid references jobs(id) on delete set null,
  customer_id uuid references customers(id) on delete set null,
  entry_type text not null check(entry_type in ('sale','payment','expense')),
  amount numeric(12,2) not null check(amount >= 0),
  note text,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists idx_finance_entries_occurred on finance_entries(occurred_at desc);
create index if not exists idx_finance_entries_type on finance_entries(entry_type,occurred_at desc);
create index if not exists idx_finance_entries_job on finance_entries(job_id);

alter table finance_entries enable row level security;
drop policy if exists finance_entries_admin_all on finance_entries;
create policy finance_entries_admin_all on finance_entries for all to authenticated using (true) with check (true);
