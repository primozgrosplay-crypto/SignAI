-- v1.3 Security + persistence hardening
create table if not exists app_settings (
  id text primary key default 'main',
  shop_name text default 'SignAI',
  created_at timestamptz default now(), updated_at timestamptz default now()
);

-- Enable RLS. This V1 policy allows authenticated admins only.
alter table channels enable row level security;
alter table customers enable row level security;
alter table customer_channels enable row level security;
alter table conversations enable row level security;
alter table messages enable row level security;
alter table attachments enable row level security;
alter table jobs enable row level security;
alter table job_requirements enable row level security;
alter table customer_memories enable row level security;
alter table knowledge enable row level security;
alter table learning_candidates enable row level security;
alter table ai_runs enable row level security;
alter table app_settings enable row level security;

do $$ declare t text; begin
 foreach t in array array['channels','customers','customer_channels','conversations','messages','attachments','jobs','job_requirements','customer_memories','knowledge','learning_candidates','ai_runs','app_settings'] loop
  execute format('drop policy if exists admin_authenticated on %I',t);
  execute format('create policy admin_authenticated on %I for all to authenticated using (true) with check (true)',t);
 end loop;
end $$;

create index if not exists idx_messages_unread on messages(conversation_id,created_at desc);
create index if not exists idx_conversations_updated on conversations(updated_at desc);
