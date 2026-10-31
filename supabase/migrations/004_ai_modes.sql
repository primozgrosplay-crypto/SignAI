-- v1.8: separate AI analysis from customer auto-reply.
alter table conversations add column if not exists ai_mode text not null default 'observe';

-- Existing conversations were previously controlled by ai_enabled.
update conversations
set ai_mode = case when ai_enabled = false then 'human' else 'observe' end
where ai_mode is null or ai_mode not in ('observe','auto_reply','human');

alter table conversations drop constraint if exists conversations_ai_mode_check;
alter table conversations add constraint conversations_ai_mode_check
  check (ai_mode in ('observe','auto_reply','human'));

create index if not exists idx_conversations_ai_mode on conversations(ai_mode);
