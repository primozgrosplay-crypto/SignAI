-- NOVA v1.9.2: Inbox AI Control + safe Observe defaults
alter table channels add column if not exists default_ai_mode text not null default 'observe';
alter table channels drop constraint if exists channels_default_ai_mode_check;
alter table channels add constraint channels_default_ai_mode_check check (default_ai_mode in ('observe','auto_reply','human'));
update channels set default_ai_mode='observe' where default_ai_mode is null;
create index if not exists idx_channels_default_ai_mode on channels(default_ai_mode);
