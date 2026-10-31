-- NOVA: store Facebook customer profile picture URL
alter table public.customers
add column if not exists avatar_url text;
