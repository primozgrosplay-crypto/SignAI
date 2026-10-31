-- NOVA v1.9.3 Facebook Messenger Connector
create unique index if not exists idx_channels_type_external_unique on channels(type,external_id) where external_id is not null;
create unique index if not exists idx_messages_external_message_id_unique on messages(external_message_id) where external_message_id is not null;
-- Facebook conversations always start safely in Observe unless the channel default is explicitly changed by Admin.
update channels set default_ai_mode='observe' where type='facebook' and (default_ai_mode is null or default_ai_mode not in ('observe','auto_reply','human'));
