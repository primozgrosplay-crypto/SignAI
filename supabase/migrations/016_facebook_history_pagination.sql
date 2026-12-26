-- Resume Facebook history imports one Graph page at a time.
alter table public.facebook_sync_jobs add column if not exists page_cursor text;
notify pgrst, 'reload schema';
