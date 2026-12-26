-- Atomic shared request counters. No automatic reset or refund on failed calls.
create table if not exists public.ai_cost_guard (
  id integer primary key check (id=1),
  day_key date not null,
  month_key date not null,
  daily_count integer not null default 0,
  monthly_count integer not null default 0,
  daily_limit integer not null default 50 check (daily_limit between 1 and 100000),
  monthly_limit integer not null default 1000 check (monthly_limit between 1 and 1000000)
);
insert into public.ai_cost_guard(id,day_key,month_key)
values (1,(now() at time zone 'Asia/Bangkok')::date,date_trunc('month',now() at time zone 'Asia/Bangkok')::date)
on conflict (id) do nothing;
alter table public.ai_cost_guard enable row level security;
revoke all on public.ai_cost_guard from public, anon, authenticated;
grant select, update on public.ai_cost_guard to service_role;
create or replace function public.reserve_ai_free_request()
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  g public.ai_cost_guard%rowtype;
  d date := (now() at time zone 'Asia/Bangkok')::date;
  m date := date_trunc('month',now() at time zone 'Asia/Bangkok')::date;
begin
  select * into g from public.ai_cost_guard where id=1 for update;
  if not found then return jsonb_build_object('allowed',false,'reason','COST_GUARD_UNAVAILABLE'); end if;
  if g.day_key<>d then g.daily_count:=0; end if;
  if g.month_key<>m then g.monthly_count:=0; end if;
  if g.daily_count>=g.daily_limit or g.monthly_count>=g.monthly_limit then
    return jsonb_build_object('allowed',false,'reason','REQUEST_LIMIT_REACHED');
  end if;
  update public.ai_cost_guard set day_key=d,month_key=m,daily_count=g.daily_count+1,monthly_count=g.monthly_count+1 where id=1;
  return jsonb_build_object('allowed',true);
end $$;
revoke all on function public.reserve_ai_free_request() from public,anon,authenticated;
grant execute on function public.reserve_ai_free_request() to service_role;
