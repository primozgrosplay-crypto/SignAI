create extension if not exists pgcrypto;
create table channels (id uuid primary key default gen_random_uuid(), type text not null, name text not null, external_id text, active boolean default true, created_at timestamptz default now());
create table customers (id uuid primary key default gen_random_uuid(), display_name text, notes text, created_at timestamptz default now(), updated_at timestamptz default now());
create table customer_channels (id uuid primary key default gen_random_uuid(), customer_id uuid references customers(id) on delete cascade, channel_id uuid references channels(id) on delete cascade, external_user_id text not null, unique(channel_id,external_user_id));
create table conversations (id uuid primary key default gen_random_uuid(), customer_id uuid references customers(id), channel_id uuid references channels(id), status text default 'open' check(status in ('open','waiting_customer','needs_admin','ready_for_quote','closed')), ai_enabled boolean default true, created_at timestamptz default now(), updated_at timestamptz default now());
create table messages (id uuid primary key default gen_random_uuid(), conversation_id uuid references conversations(id) on delete cascade, sender_type text not null check(sender_type in ('customer','ai','admin','system')), body text, external_message_id text, is_test boolean default false, created_at timestamptz default now());
create table attachments (id uuid primary key default gen_random_uuid(), message_id uuid references messages(id) on delete cascade, kind text, storage_path text, metadata jsonb default '{}'::jsonb, created_at timestamptz default now());
create table jobs (id uuid primary key default gen_random_uuid(), customer_id uuid references customers(id), conversation_id uuid references conversations(id), title text, job_type text, status text default 'collecting' check(status in ('collecting','waiting_customer','admin_review','ready_for_quote','quoted','accepted','production','installation','completed','cancelled')), summary text, created_at timestamptz default now(), updated_at timestamptz default now());
create table job_requirements (id uuid primary key default gen_random_uuid(), job_id uuid references jobs(id) on delete cascade, requirement_key text not null, label text not null, value jsonb, state text default 'missing' check(state in ('missing','known','uncertain','admin_decision','not_applicable')), source_message_id uuid references messages(id), updated_at timestamptz default now(), unique(job_id,requirement_key));
create index idx_messages_conversation_created on messages(conversation_id,created_at);
create index idx_jobs_customer on jobs(customer_id);
create index idx_conversations_customer on conversations(customer_id);

-- Foundation helpers
create or replace function set_updated_at() returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end; $$;
create trigger customers_set_updated_at before update on customers for each row execute function set_updated_at();
create trigger conversations_set_updated_at before update on conversations for each row execute function set_updated_at();
create trigger jobs_set_updated_at before update on jobs for each row execute function set_updated_at();
create index idx_conversations_status on conversations(status,updated_at desc);
create index idx_jobs_status on jobs(status,updated_at desc);
create index idx_customer_channels_external on customer_channels(channel_id,external_user_id);
