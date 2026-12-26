-- Store Facebook media references and requeue accessible history for media recovery.
alter table public.messages add column if not exists facebook_media jsonb;
notify pgrst, 'reload schema';
