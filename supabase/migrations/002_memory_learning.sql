-- Phase 2.1: long-term customer memory + learning/audit foundation
create table if not exists customer_memories (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references customers(id) on delete cascade,
  memory_key text not null,
  summary text,
  value jsonb default '{}'::jsonb,
  source text default 'conversation' check(source in ('conversation','admin','job','system')),
  confidence numeric(4,3) default 1.0 check(confidence >= 0 and confidence <= 1),
  approved boolean default false,
  created_at timestamptz default now(), updated_at timestamptz default now(),
  unique(customer_id,memory_key)
);
create table if not exists knowledge (
  id uuid primary key default gen_random_uuid(), title text not null, content text not null,
  category text default 'general', status text default 'draft' check(status in ('draft','approved','archived')),
  created_at timestamptz default now(), updated_at timestamptz default now()
);
create table if not exists learning_candidates (
  id uuid primary key default gen_random_uuid(), conversation_id uuid references conversations(id) on delete set null,
  customer_id uuid references customers(id) on delete set null, topic text, question text, ai_answer text, admin_answer text,
  occurrence_count int default 1, status text default 'pending' check(status in ('pending','approved','rejected','merged')),
  created_at timestamptz default now(), updated_at timestamptz default now()
);
create table if not exists ai_runs (
  id uuid primary key default gen_random_uuid(), conversation_id uuid references conversations(id) on delete cascade,
  message_id uuid references messages(id) on delete set null, decision text, confidence numeric(4,3),
  knowledge_ids jsonb default '[]'::jsonb, guard_results jsonb default '{}'::jsonb,
  created_at timestamptz default now()
);
create index if not exists idx_customer_memories_customer on customer_memories(customer_id,updated_at desc);
create index if not exists idx_learning_status on learning_candidates(status,occurrence_count desc);
