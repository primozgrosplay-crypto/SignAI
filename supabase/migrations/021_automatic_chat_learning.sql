alter table public.learning_candidates add column if not exists source_message_id uuid references public.messages(id) on delete set null;
create unique index if not exists idx_learning_source_message on public.learning_candidates(source_message_id) where source_message_id is not null;
create table if not exists public.chat_learning_state (
 conversation_id uuid primary key references public.conversations(id) on delete cascade,
 analyzed_updated_at timestamptz not null
);
alter table public.chat_learning_state enable row level security;
revoke all on public.chat_learning_state from anon, authenticated;
grant select, insert, update on public.chat_learning_state to service_role;
